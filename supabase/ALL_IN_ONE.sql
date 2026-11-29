-- ASTRA Casino: INSTALACJA OD ZERA. Wklej CAŁY plik w Supabase -> SQL Editor -> Run. Uruchom TYLKO RAZ na pustym projekcie.

-- ===== 001_init =====
-- ASTRA DUEL: schemat bazy, RLS i logika (Supabase / PostgreSQL)
-- Uruchom raz w Supabase: SQL Editor -> New query -> wklej całość -> Run.
-- Wszystkie żetony są WIRTUALNE. Saldo zmienia się wyłącznie przez funkcje SECURITY DEFINER.

create extension if not exists pgcrypto;

-- Konfiguracja: saldo początkowe nowego konta (zmień liczbę i uruchom tę funkcję ponownie)
create or replace function public.starting_balance() returns bigint
language sql immutable as $$ select 1000::bigint $$;

-- ===== TABELE =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  avatar text not null default '🦊' check (char_length(avatar) <= 8),
  role text not null default 'user' check (role in ('user','admin')),
  balance bigint not null default 0 check (balance >= 0),
  games_played int not null default 0 check (games_played >= 0),
  wins int not null default 0 check (wins >= 0),
  losses int not null default 0 check (losses >= 0),
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));
create index profiles_balance_idx on public.profiles (balance desc);
create index profiles_wins_idx on public.profiles (wins desc);
create index profiles_played_idx on public.profiles (games_played desc);

-- Pokój i gra to jedna tabela (room_code + status), bez duplikowania danych.
create table public.games (
  id uuid primary key default gen_random_uuid(),
  game_type text not null check (game_type in ('dice_duel')),
  room_code text not null,
  status text not null default 'waiting' check (status in ('waiting','active','finished','cancelled')),
  stake bigint not null default 0 check (stake >= 0 and stake <= 100000),
  state jsonb not null default '{}'::jsonb,
  creator_id uuid not null references public.profiles(id),
  winner_id uuid references public.profiles(id),
  loser_id uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create unique index games_open_code_key on public.games (room_code) where status in ('waiting','active');
create index games_creator_idx on public.games (creator_id);
create index games_status_idx on public.games (status, created_at desc);

create table public.game_players (
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  seat smallint not null check (seat in (1,2)),
  result text check (result in ('win','loss')),
  primary key (game_id, user_id),
  unique (game_id, seat)
);
create index game_players_user_idx on public.game_players (user_id);

-- Tajne dane gry (rzuty do czasu rozstrzygnięcia). Brak polityk = klient nie ma dostępu.
create table public.game_secrets (
  game_id uuid primary key references public.games(id) on delete cascade,
  data jsonb not null default '{}'::jsonb
);

create table public.wallet_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null,
  balance_before bigint not null,
  balance_after bigint not null check (balance_after >= 0),
  reason text not null check (reason in ('signup_bonus','stake','win','refund','bonus','admin_adjustment')),
  game_id uuid references public.games(id),
  created_at timestamptz not null default now()
);
create index wallet_tx_user_idx on public.wallet_transactions (user_id, created_at desc);

create table public.reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 5 and 4000),
  category text not null check (category in ('game','balance','account','opp')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  game_id uuid references public.games(id),
  status text not null default 'new' check (status in ('new','in_progress','resolved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reports_user_idx on public.reports (user_id, created_at desc);
create index reports_status_idx on public.reports (status, created_at desc);

create table public.report_messages (
  id bigint generated always as identity primary key,
  report_id bigint not null references public.reports(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  is_admin boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index report_messages_report_idx on public.report_messages (report_id, created_at);

create table public.admin_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_logs_created_idx on public.admin_logs (created_at desc);

-- ===== FUNKCJE POMOCNICZE (uprawnienia sprawdzane po stronie bazy) =====
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' and not banned from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_verified() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select email_confirmed_at is not null from auth.users where id = auth.uid()), false)
$$;

create or replace function public.can_play() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_verified() and not coalesce((select banned from public.profiles where id = auth.uid()), true)
$$;

create or replace function public.username_available(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_name ~ '^[A-Za-z0-9_]{3,16}$' and not exists (select 1 from public.profiles where lower(username) = lower(p_name))
$$;

-- ===== PROFIL TWORZONY AUTOMATYCZNIE PO REJESTRACJI =====
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text := coalesce(new.raw_user_meta_data->>'username', ''); base text; n int := 0;
begin
  if u !~ '^[A-Za-z0-9_]{3,16}$' then u := 'gracz' || substr(replace(new.id::text, '-', ''), 1, 6); end if;
  base := u;
  while exists (select 1 from public.profiles where lower(username) = lower(u)) and n < 20 loop
    n := n + 1; u := left(base, 12) || (floor(random() * 9000) + 1000)::int;
  end loop;
  insert into public.profiles (id, username, balance) values (new.id, u, public.starting_balance());
  insert into public.wallet_transactions (user_id, amount, balance_before, balance_after, reason)
    values (new.id, public.starting_balance(), 0, public.starting_balance(), 'signup_bonus');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Obrona w głąb: klient nigdy nie zmieni chronionych kolumn (nawet gdyby polityka zawiodła).
create or replace function public.protect_profile() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and
     (new.id, new.role, new.balance, new.games_played, new.wins, new.losses, new.banned, new.created_at)
     is distinct from
     (old.id, old.role, old.balance, old.games_played, old.wins, old.losses, old.banned, old.created_at)
  then raise exception 'protected_columns'; end if;
  return new;
end $$;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- ===== PORTFEL: jedyne miejsce zmiany salda (atomowe, blokada wiersza) =====
create or replace function public.wallet_apply(p_user uuid, p_amount bigint, p_reason text, p_game uuid default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare b bigint; a bigint;
begin
  select balance into b from public.profiles where id = p_user for update;
  if not found then raise exception 'no_user'; end if;
  a := b + p_amount;
  if a < 0 then raise exception 'insufficient_funds'; end if;
  update public.profiles set balance = a where id = p_user;
  insert into public.wallet_transactions (user_id, amount, balance_before, balance_after, reason, game_id)
    values (p_user, p_amount, b, a, p_reason, p_game);
  return a;
end $$;

create or replace function public.admin_log(p_action text, p_type text, p_target text, p_details jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_logs (admin_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_type, p_target, coalesce(p_details, '{}'::jsonb))
$$;

create or replace function public.gen_room_code() returns text language plpgsql as $$
declare c text; i int; al text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  loop
    c := '';
    for i in 1..5 loop c := c || substr(al, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.games where room_code = c and status in ('waiting','active'));
  end loop;
  return c;
end $$;

-- ===== GRA 1v1: KOŚCI (cała logika i losowanie po stronie serwera) =====
create or replace function public.create_game(p_type text, p_stake bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g uuid; c text;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_type <> 'dice_duel' then raise exception 'bad_type'; end if;
  if p_stake is null or p_stake < 0 or p_stake > 100000 then raise exception 'bad_stake'; end if;
  if (select count(*) from public.games where creator_id = auth.uid() and status = 'waiting') >= 3 then
    raise exception 'too_many_rooms'; end if;
  c := public.gen_room_code();
  insert into public.games (game_type, room_code, stake, creator_id, state)
    values (p_type, c, p_stake, auth.uid(), '{}'::jsonb) returning id into g;
  insert into public.game_players (game_id, user_id, seat) values (g, auth.uid(), 1);
  insert into public.game_secrets (game_id) values (g);
  if p_stake > 0 then perform public.wallet_apply(auth.uid(), -p_stake, 'stake', g); end if;
  return jsonb_build_object('game_id', g, 'room_code', c);
end $$;

create or replace function public.join_game(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where room_code = upper(trim(p_code)) and status = 'waiting' for update;
  if not found then raise exception 'room_not_found'; end if;
  if g.creator_id = auth.uid() then raise exception 'own_room'; end if;
  if g.stake > 0 then perform public.wallet_apply(auth.uid(), -g.stake, 'stake', g.id); end if;
  insert into public.game_players (game_id, user_id, seat) values (g.id, auth.uid(), 2);
  update public.games set status = 'active', started_at = now(),
    state = jsonb_build_object('round', 1, 'rolled', '{}'::jsonb) where id = g.id;
  return jsonb_build_object('game_id', g.id);
end $$;

create or replace function public.cancel_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.creator_id <> auth.uid() or g.status <> 'waiting' then raise exception 'cannot_cancel'; end if;
  if g.stake > 0 then perform public.wallet_apply(g.creator_id, g.stake, 'refund', g.id); end if;
  update public.games set status = 'cancelled', finished_at = now() where id = g.id;
end $$;

create or replace function public.game_roll(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); opp uuid; sec jsonb; sa int; sb int; w uuid; l uuid;
begin
  if me is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' then raise exception 'not_active'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = me) then raise exception 'not_player'; end if;
  select data into sec from public.game_secrets where game_id = g.id for update;
  if (sec ->> me::text) is not null then raise exception 'already_rolled'; end if;
  sec := sec || jsonb_build_object(me::text, jsonb_build_array(1 + floor(random() * 6)::int, 1 + floor(random() * 6)::int));
  select user_id into opp from public.game_players where game_id = g.id and user_id <> me;
  if (sec ->> opp::text) is not null then
    sa := (sec -> me::text ->> 0)::int + (sec -> me::text ->> 1)::int;
    sb := (sec -> opp::text ->> 0)::int + (sec -> opp::text ->> 1)::int;
    if sa = sb then  -- remis: nowa runda, stawki zostają w puli
      update public.game_secrets set data = '{}'::jsonb where game_id = g.id;
      update public.games set state = jsonb_build_object('round', (g.state ->> 'round')::int + 1,
        'rolled', '{}'::jsonb, 'last_tie', jsonb_build_object('sum', sa)) where id = g.id;
    else
      if sa > sb then w := me; l := opp; else w := opp; l := me; end if;
      if g.stake > 0 then perform public.wallet_apply(w, g.stake * 2, 'win', g.id); end if;
      update public.game_players set result = case when user_id = w then 'win' else 'loss' end where game_id = g.id;
      update public.profiles set games_played = games_played + 1,
        wins = wins + (id = w)::int, losses = losses + (id = l)::int where id in (w, l);
      update public.games set status = 'finished', winner_id = w, loser_id = l, finished_at = now(),
        state = jsonb_build_object('round', (g.state ->> 'round')::int, 'rolls', sec) where id = g.id;
      update public.game_secrets set data = sec where game_id = g.id;
    end if;
  else
    update public.game_secrets set data = sec where game_id = g.id;
    update public.games set state = jsonb_set(g.state, '{rolled}',
      coalesce(g.state -> 'rolled', '{}'::jsonb) || jsonb_build_object(me::text, true)) where id = g.id;
  end if;
end $$;

create or replace function public.forfeit_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); w uuid;
begin
  if me is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' then raise exception 'not_active'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = me) then raise exception 'not_player'; end if;
  select user_id into w from public.game_players where game_id = g.id and user_id <> me;
  if g.stake > 0 then perform public.wallet_apply(w, g.stake * 2, 'win', g.id); end if;
  update public.game_players set result = case when user_id = w then 'win' else 'loss' end where game_id = g.id;
  update public.profiles set games_played = games_played + 1,
    wins = wins + (id = w)::int, losses = losses + (id = me)::int where id in (w, me);
  update public.games set status = 'finished', winner_id = w, loser_id = me, finished_at = now(),
    state = jsonb_build_object('forfeit', true, 'round', (g.state ->> 'round')::int) where id = g.id;
end $$;

-- Widok gry dla uczestnika (nicki obu graczy; rzuty tylko po zakończeniu)
create or replace function public.game_view(p_game uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  select * into g from public.games where id = p_game;
  if not found or not (exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid()) or public.is_admin())
    then raise exception 'forbidden'; end if;
  return jsonb_build_object('id', g.id, 'type', g.game_type, 'code', g.room_code, 'status', g.status,
    'stake', g.stake, 'state', g.state, 'winner', g.winner_id, 'me', auth.uid(),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar, 'seat', gp.seat) order by gp.seat), '[]'::jsonb)
                from public.game_players gp join public.profiles p on p.id = gp.user_id where gp.game_id = g.id));
end $$;

-- ===== OPERACJE ADMINISTRATORA (rola sprawdzana w bazie, każda akcja logowana) =====
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'games', (select count(*) from public.games where status = 'finished'),
    'active_users_24h', (select count(distinct gp.user_id) from public.game_players gp join public.games g on g.id = gp.game_id where g.created_at > now() - interval '24 hours'),
    'open_reports', (select count(*) from public.reports where status in ('new','in_progress')),
    'by_type', coalesce((select jsonb_object_agg(game_type, c) from (select game_type, count(*) c from public.games where status = 'finished' group by 1) t), '{}'::jsonb));
end $$;

create or replace function public.admin_set_banned(p_user uuid, p_banned boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_ban_self'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then raise exception 'cannot_ban_admin'; end if;
  update public.profiles set banned = p_banned where id = p_user;
  if not found then raise exception 'no_user'; end if;
  perform public.admin_log(case when p_banned then 'ban_user' else 'unban_user' end, 'user', p_user::text, '{}'::jsonb);
end $$;

create or replace function public.admin_adjust_balance(p_user uuid, p_amount bigint, p_reason text) returns bigint
language plpgsql security definer set search_path = public as $$
declare r bigint;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_amount = 0 or abs(p_amount) > 1000000 then raise exception 'bad_amount'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  r := public.wallet_apply(p_user, p_amount, 'admin_adjustment', null);
  perform public.admin_log('adjust_balance', 'user', p_user::text, jsonb_build_object('amount', p_amount, 'reason', p_reason));
  return r;
end $$;

create or replace function public.admin_set_report(p_id bigint, p_status text, p_reply text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('new','in_progress','resolved','rejected') then raise exception 'bad_status'; end if;
  update public.reports set status = p_status, updated_at = now() where id = p_id;
  if not found then raise exception 'not_found'; end if;
  if p_reply is not null and char_length(trim(p_reply)) > 0 then
    insert into public.report_messages (report_id, author_id, is_admin, body) values (p_id, auth.uid(), true, left(p_reply, 2000));
  end if;
  perform public.admin_log('report_update', 'report', p_id::text, jsonb_build_object('status', p_status, 'replied', p_reply is not null));
end $$;

-- ===== WIDOKI (bez e-maili i danych prywatnych) =====
create view public.leaderboard as
  select username, avatar, balance, wins, losses, games_played from public.profiles where not banned;

create view public.my_history as
  select g.id as game_id, g.game_type, g.stake, g.finished_at, gp.result, op.username as opponent,
         case when gp.result = 'win' then g.stake else -g.stake end as chips
  from public.game_players gp
  join public.games g on g.id = gp.game_id
  left join public.game_players gp2 on gp2.game_id = g.id and gp2.user_id <> gp.user_id
  left join public.profiles op on op.id = gp2.user_id
  where gp.user_id = auth.uid() and g.status = 'finished';

-- ===== RLS =====
alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;
alter table public.game_secrets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.reports enable row level security;
alter table public.report_messages enable row level security;
alter table public.admin_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and public.is_verified());
create policy games_select on public.games for select to authenticated
  using (exists (select 1 from public.game_players gp where gp.game_id = games.id and gp.user_id = auth.uid()) or public.is_admin());
create policy game_players_select on public.game_players for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy wallet_select on public.wallet_transactions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy reports_select on public.reports for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy reports_insert on public.reports for insert to authenticated
  with check (user_id = auth.uid() and status = 'new' and public.can_play()
    and (game_id is null or exists (select 1 from public.game_players gp where gp.game_id = reports.game_id and gp.user_id = auth.uid())));
create policy rmsg_select on public.report_messages for select to authenticated
  using (exists (select 1 from public.reports r where r.id = report_id and (r.user_id = auth.uid() or public.is_admin())));
create policy rmsg_insert on public.report_messages for insert to authenticated
  with check (author_id = auth.uid() and is_admin = false and public.can_play()
    and exists (select 1 from public.reports r where r.id = report_id and r.user_id = auth.uid()));
create policy admin_logs_select on public.admin_logs for select to authenticated using (public.is_admin());
-- game_secrets: celowo bez polityk (dostęp tylko przez funkcje SECURITY DEFINER)

-- ===== UPRAWNIENIA: domyślnie nic, potem wąskie wyjątki =====
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on public.profiles, public.games, public.game_players, public.wallet_transactions,
  public.reports, public.report_messages, public.admin_logs, public.leaderboard, public.my_history to authenticated;
grant update (username, avatar) on public.profiles to authenticated;
grant insert (user_id, title, description, category, priority, game_id) on public.reports to authenticated;
grant insert (report_id, author_id, body) on public.report_messages to authenticated;

grant execute on function public.is_admin(), public.is_verified(), public.can_play(),
  public.create_game(text, bigint), public.join_game(text), public.cancel_game(uuid),
  public.game_roll(uuid), public.forfeit_game(uuid), public.game_view(uuid),
  public.admin_stats(), public.admin_set_banned(uuid, boolean),
  public.admin_adjust_balance(uuid, bigint, text), public.admin_set_report(bigint, text, text) to authenticated;
grant execute on function public.username_available(text) to anon, authenticated;

-- ===== REALTIME (synchronizacja stanu gry między urządzeniami) =====
do $$ begin alter publication supabase_realtime add table public.games; exception when others then null; end $$;

-- ===== PIERWSZY ADMINISTRATOR (uruchom RĘCZNIE po rejestracji swojego konta) =====
-- update public.profiles set role = 'admin' where username = 'TWOJ_NICK';


-- ===== 002_casino_online =====
-- ASTRA CASINO ONLINE: wspólny portfel dla zwykłych gier
-- Nowa instalacja: uruchom po 001_init.sql. Istniejąca instalacja: uruchom tylko ten plik.

-- Dodatkowe statystyki kasyna. Balance/wins/games_played są wspólne z trybem bitew.
alter table public.profiles add column if not exists casino_games_played bigint not null default 0;
alter table public.profiles add column if not exists casino_wins bigint not null default 0;
alter table public.profiles add column if not exists casino_profit bigint not null default 0;

create table if not exists public.casino_rounds (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_type text not null,
  won boolean not null default false,
  profit bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists casino_rounds_user_idx on public.casino_rounds(user_id, created_at desc);
alter table public.casino_rounds enable row level security;
drop policy if exists casino_rounds_select on public.casino_rounds;
create policy casino_rounds_select on public.casino_rounds for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.casino_rounds from anon, authenticated;

-- Zmiana wspólnego salda po ruchu w grze kasyna.
-- Żetony są wyłącznie wirtualne. Ten interfejs jest demonstracyjny; wynik gry
-- wyliczany w przeglądarce nie daje zabezpieczenia przed manipulacją klienta.
create or replace function public.casino_wallet_change(p_delta bigint) returns bigint
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_delta is null or abs(p_delta) > 1000000 then raise exception 'bad_amount'; end if;
  return public.wallet_apply(auth.uid(), p_delta, 'bonus', null);
end $$;

create or replace function public.casino_record_round(p_game_type text, p_won boolean, p_profit bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_game_type is null or p_game_type !~ '^[a-z0-9_]{2,24}$' or p_profit is null or abs(p_profit) > 1000000 then
    raise exception 'bad_round';
  end if;
  insert into public.casino_rounds(user_id, game_type, won, profit)
    values(auth.uid(), p_game_type, coalesce(p_won,false), p_profit);
  update public.profiles set
    casino_games_played = casino_games_played + 1,
    casino_wins = casino_wins + case when coalesce(p_won,false) then 1 else 0 end,
    casino_profit = casino_profit + p_profit,
    games_played = games_played + 1,
    wins = wins + case when coalesce(p_won,false) then 1 else 0 end,
    losses = losses + case when coalesce(p_won,false) then 0 else 1 end
  where id = auth.uid();
end $$;

-- Rozszerzenie publicznego rankingu o statystyki zwykłych gier.
drop view if exists public.leaderboard;
create view public.leaderboard as
  select username, avatar, balance, wins, losses, games_played,
         casino_games_played, casino_wins, casino_profit
  from public.profiles where not banned;

grant select on public.casino_rounds to authenticated;
grant execute on function public.casino_wallet_change(bigint),
  public.casino_record_round(text, boolean, bigint) to authenticated;

-- Dostęp do rankingu po ponownym utworzeniu widoku.
grant select on public.leaderboard to authenticated;

-- ===== 004_vip_and_balance_reset =====
-- ASTRA Casino: reset salda oraz ranga VIP
-- Uruchom w Supabase -> SQL Editor -> New query.

alter table public.profiles add column if not exists vip boolean not null default false;

-- Kolumna VIP jest zarządzana wyłącznie przez funkcję administratora.
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and
     (new.id, new.role, new.balance, new.games_played, new.wins, new.losses, new.banned, new.vip, new.created_at)
     is distinct from
     (old.id, old.role, old.balance, old.games_played, old.wins, old.losses, old.banned, old.vip, old.created_at)
  then raise exception 'protected_columns'; end if;
  return new;
end $$;

-- Gracz może w dowolnym momencie ustawić swoje wirtualne saldo na dokładnie 1000 PLN.
-- Operacja jest atomowa i zostawia wpis w historii portfela.
create or replace function public.casino_reset_balance() returns bigint
language plpgsql security definer set search_path = public as $$
declare current_balance bigint; delta bigint;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select balance into current_balance from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_user'; end if;
  delta := 1000 - current_balance;
  if delta = 0 then return 1000; end if;
  return public.wallet_apply(auth.uid(), delta, 'bonus', null);
end $$;

-- Dzienny bonus VIP: +250 wirtualnych PLN, maksymalnie raz na dzień.
create table if not exists public.casino_vip_daily_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  claim_day date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (user_id, claim_day)
);
alter table public.casino_vip_daily_claims enable row level security;
revoke all on public.casino_vip_daily_claims from anon, authenticated;

create or replace function public.casino_vip_daily_bonus() returns bigint
language plpgsql security definer set search_path = public as $$
declare result_balance bigint;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if not coalesce((select vip from public.profiles where id = auth.uid()), false) then
    raise exception 'vip_required';
  end if;
  insert into public.casino_vip_daily_claims(user_id, claim_day)
    values(auth.uid(), current_date)
    on conflict do nothing;
  if not found then raise exception 'vip_bonus_claimed'; end if;
  result_balance := public.wallet_apply(auth.uid(), 250, 'bonus', null);
  return result_balance;
end $$;

-- Tylko administrator może nadawać i odbierać rangę VIP.
create or replace function public.admin_set_vip(p_user uuid, p_vip boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_user is null or p_vip is null then raise exception 'bad_request'; end if;
  update public.profiles set vip = p_vip where id = p_user;
  if not found then raise exception 'no_user'; end if;
  perform public.admin_log('set_vip', 'profile', p_user::text, jsonb_build_object('vip', p_vip));
end $$;

grant execute on function public.casino_reset_balance(), public.casino_vip_daily_bonus(),
  public.admin_set_vip(uuid, boolean) to authenticated;

-- ===== 005_perf =====
-- Optymalizacja: dodatkowe indeksy dla częstych zapytań.
create index if not exists profiles_vip_idx on public.profiles (vip) where vip = true;
create index if not exists games_finished_idx on public.games (status, finished_at desc) where status = 'finished';
create index if not exists casino_rounds_created_idx on public.casino_rounds (created_at desc);
create index if not exists reports_created_idx on public.reports (created_at desc);
-- ===== realtime salda =====
do $$ begin alter publication supabase_realtime add table public.profiles; exception when others then null; end $$;


-- ===== 006_reports_limits_delete =====
-- ASTRA BATTLE: jedno aktywne zgłoszenie na użytkownika i usuwanie własnych zgłoszeń.
create unique index if not exists reports_one_open_per_user
  on public.reports (user_id)
  where status in ('new', 'in_progress');

drop policy if exists reports_delete_own on public.reports;
create policy reports_delete_own on public.reports
  for delete to authenticated
  using (user_id = auth.uid());

grant delete on public.reports to authenticated;


-- ===== 007_admin_delete_reports =====
-- ASTRA BATTLE: administrator może usuwać dowolne zgłoszenia.
-- Funkcja SECURITY DEFINER sprawdza rolę po stronie bazy (nie w interfejsie).
create or replace function public.admin_delete_report(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  delete from public.reports where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform public.admin_log('report_delete', 'report', p_id::text, '{}'::jsonb);
end $$;

revoke all on function public.admin_delete_report(bigint) from public, anon, authenticated;
grant execute on function public.admin_delete_report(bigint) to authenticated;


-- 009: pokoje 2-4 graczy, wybór trybu (głosowanie / draft), opuszczanie pokoju, tryby PvP.
-- Bezpieczne do uruchomienia po 001-007 (również gdy wcześniej uruchomiłeś wersję 008).

alter table public.games add column if not exists max_players smallint not null default 2;
alter table public.games drop constraint if exists games_max_players_check;
alter table public.games add constraint games_max_players_check check (max_players between 2 and 4);
alter table public.games drop constraint if exists games_game_type_check;
alter table public.games add constraint games_game_type_check check (game_type in
  ('lobby','dice_duel','cards_duel','rps_duel','coin_duel','aim_duel','archery_duel','bowling_duel','mines_duel','bj_duel'));
alter table public.game_players drop constraint if exists game_players_seat_check;
alter table public.game_players add constraint game_players_seat_check check (seat between 1 and 4);
alter table public.game_players add column if not exists left_room boolean not null default false;

drop function if exists public.create_game(text, bigint);
drop function if exists public.create_game(text, bigint, int);
drop function if exists public.forfeit_game(uuid);
drop function if exists public.abort_select(uuid);

-- Pula trybów zależy od liczby graczy (PKN i moneta mają sens tylko 1v1).
create or replace function public.pool_for(n int) returns text[] language sql immutable as $$
  select case when n = 2 then array['dice_duel','cards_duel','rps_duel','coin_duel','aim_duel','archery_duel','bowling_duel','mines_duel','bj_duel']
              else array['dice_duel','cards_duel','aim_duel','archery_duel','bowling_duel','mines_duel','bj_duel'] end $$;

create or replace function public.pot_of(p_game uuid) returns bigint language sql stable as $$
  select g.stake * (select count(*) from public.game_players where game_id = g.id) from public.games g where g.id = p_game $$;

-- Wspólne zakończenie gry: pula dzielona po równo między zwycięzców.
create or replace function public.finish_room(p_game uuid, p_winners uuid[], p_final jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; w uuid;
begin
  select * into g from public.games where id = p_game for update;
  if g.stake > 0 then
    foreach w in array p_winners loop
      perform public.wallet_apply(w, (public.pot_of(g.id) / array_length(p_winners, 1)), 'win', g.id);
    end loop;
  end if;
  update public.game_players set result = case when user_id = any(p_winners) then 'win' else 'loss' end where game_id = g.id;
  update public.profiles set games_played = games_played + 1,
    wins = wins + (id = any(p_winners))::int, losses = losses + (not (id = any(p_winners)))::int
    where id in (select user_id from public.game_players where game_id = g.id and not left_room);
  update public.games set status = 'finished', winner_id = p_winners[1], finished_at = now(),
    state = g.state || jsonb_build_object('final', coalesce(p_final, '{}'::jsonb)) where id = g.id;
end $$;

create or replace function public.room_begin(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; n int;
begin
  select * into g from public.games where id = p_game for update;
  select count(*) into n from public.game_players where game_id = g.id and not left_room;
  update public.games set status = 'active', started_at = now(), state = jsonb_build_object(
    'phase','select','method', g.state ->> 'method','picks','{}'::jsonb,'bans','{}'::jsonb,
    'remaining', to_jsonb(public.pool_for(n)),'turn', g.creator_id,'round',1,'rolled','{}'::jsonb) where id = g.id;
end $$;

create or replace function public.create_game(p_method text, p_stake bigint, p_max int default 2) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g uuid; c text;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_method not in ('vote','draft') then raise exception 'bad_method'; end if;
  if p_max is null or p_max < 2 or p_max > 4 then raise exception 'bad_max'; end if;
  if p_stake is null or p_stake < 0 or p_stake > 100000 then raise exception 'bad_stake'; end if;
  if (select count(*) from public.games where creator_id = auth.uid() and status = 'waiting') >= 3 then
    raise exception 'too_many_rooms'; end if;
  c := public.gen_room_code();
  insert into public.games (game_type, room_code, stake, creator_id, max_players, state)
    values ('lobby', c, p_stake, auth.uid(), p_max, jsonb_build_object('method', p_method, 'joined', 1)) returning id into g;
  insert into public.game_players (game_id, user_id, seat) values (g, auth.uid(), 1);
  insert into public.game_secrets (game_id) values (g);
  if p_stake > 0 then perform public.wallet_apply(auth.uid(), -p_stake, 'stake', g); end if;
  return jsonb_build_object('game_id', g, 'room_code', c);
end $$;

create or replace function public.join_game(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; n int; seat_no int;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where room_code = upper(trim(p_code)) and status = 'waiting' for update;
  if not found then raise exception 'room_not_found'; end if;
  if exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid()) then raise exception 'own_room'; end if;
  select count(*) into n from public.game_players where game_id = g.id;
  if n >= g.max_players then raise exception 'room_full'; end if;
  select min(s) into seat_no from generate_series(1, 4) s where s not in (select seat from public.game_players where game_id = g.id);
  if g.stake > 0 then perform public.wallet_apply(auth.uid(), -g.stake, 'stake', g.id); end if;
  insert into public.game_players (game_id, user_id, seat) values (g.id, auth.uid(), seat_no);
  update public.games set state = jsonb_set(state, '{joined}', to_jsonb(n + 1)) where id = g.id;
  if n + 1 >= g.max_players then perform public.room_begin(g.id); end if;
  return jsonb_build_object('game_id', g.id);
end $$;

-- Host rozpoczyna, gdy jest co najmniej 2 graczy (przy pełnym pokoju start jest automatyczny).
create or replace function public.start_room(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.creator_id <> auth.uid() or g.status <> 'waiting' then raise exception 'cannot_start'; end if;
  if (select count(*) from public.game_players where game_id = g.id) < 2 then raise exception 'need_players'; end if;
  perform public.room_begin(g.id);
end $$;

-- Opuszczenie pokoju: przed startem i w wyborze trybu stawka wraca; w trakcie gry stawka przepada (pula zostaje).
create or replace function public.leave_room(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); n int; p record; nh uuid;
begin
  if me is null then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status not in ('waiting','active') then raise exception 'cannot_cancel'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = me and not left_room) then raise exception 'not_player'; end if;

  if g.status = 'waiting' or coalesce(g.state ->> 'phase', '') = 'select' then
    if g.stake > 0 then perform public.wallet_apply(me, g.stake, 'refund', g.id); end if;
    delete from public.game_players where game_id = g.id and user_id = me;
    select count(*) into n from public.game_players where game_id = g.id;
    if n = 0 or (g.status = 'active' and n < 2) then
      if g.stake > 0 then
        for p in select user_id from public.game_players where game_id = g.id loop
          perform public.wallet_apply(p.user_id, g.stake, 'refund', g.id);
        end loop;
      end if;
      update public.games set status = 'cancelled', finished_at = now() where id = g.id;
      return;
    end if;
    nh := g.creator_id;
    if g.creator_id = me then select user_id into nh from public.game_players where game_id = g.id order by seat limit 1; end if;
    if g.status = 'waiting' then
      update public.games set creator_id = nh, state = jsonb_set(state, '{joined}', to_jsonb(n)) where id = g.id;
    else
      update public.games set creator_id = nh where id = g.id;
      perform public.room_begin(g.id);  -- ktoś wyszedł: wybór trybu startuje od nowa
    end if;
    return;
  end if;

  -- gra trwa: wyjście = przegrana, stawka zostaje w puli
  update public.game_players set left_room = true, result = 'loss' where game_id = g.id and user_id = me;
  update public.profiles set games_played = games_played + 1, losses = losses + 1 where id = me;
  perform public.room_check(g.id);
end $$;

-- Sprawdza, czy wszyscy aktywni gracze oddali wynik; wyłania zwycięzców (kości/karty: remis = powtórka).
create or replace function public.room_check(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; sec jsonb; act uuid[]; done int; r record; best numeric; win uuid[]; v numeric;
begin
  select * into g from public.games where id = p_game for update;
  if g.status <> 'active' then return; end if;
  select data into sec from public.game_secrets where game_id = g.id;
  select array_agg(user_id) into act from public.game_players where game_id = g.id and not left_room;
  if act is null or array_length(act, 1) <= 1 then
    perform public.finish_room(g.id, coalesce(act, array[g.creator_id]), sec); return; end if;
  select count(*) into done from unnest(act) u where sec ? u::text;
  if done < array_length(act, 1) then return; end if;
  for r in select u as uid from unnest(act) u loop
    if g.game_type in ('dice_duel','cards_duel') then
      select sum(x::int) into v from jsonb_array_elements_text(sec -> r.uid::text) x;
    else v := (sec ->> r.uid::text)::numeric; end if;
    if best is null or v > best then best := v; win := array[r.uid];
    elsif v = best then win := win || r.uid; end if;
  end loop;
  if array_length(win, 1) > 1 and g.game_type in ('dice_duel','cards_duel') then
    update public.game_secrets set data = '{}'::jsonb where game_id = g.id;
    update public.games set state = jsonb_build_object('phase','play','method', g.state ->> 'method',
      'round', (g.state ->> 'round')::int + 1, 'rolled', '{}'::jsonb, 'last_tie', jsonb_build_object('sum', best)) where id = g.id;
  else
    perform public.finish_room(g.id, win, sec);
    update public.game_secrets set data = sec where game_id = g.id;
  end if;
end $$;

create or replace function public.room_select(p_game uuid, p_mode text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); st jsonb; picks jsonb; rem jsonb; chosen text; arr uuid[]; i int; n int; pool text[];
begin
  if me is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' or coalesce(g.state ->> 'phase', '') <> 'select' then raise exception 'not_active'; end if;
  select array_agg(user_id order by seat) into arr from public.game_players where game_id = g.id and not left_room;
  if not (me = any(arr)) then raise exception 'not_player'; end if;
  pool := public.pool_for(array_length(arr, 1));
  if not (p_mode = any(pool)) then raise exception 'bad_mode'; end if;
  st := g.state;
  if st ->> 'method' = 'vote' then
    picks := coalesce(st -> 'picks', '{}'::jsonb) || jsonb_build_object(me::text, p_mode);
    select count(*) into n from unnest(arr) u where picks ->> u::text = p_mode;
    if n = array_length(arr, 1) then chosen := p_mode; else st := jsonb_set(st, '{picks}', picks); end if;
  else
    if (st ->> 'turn')::uuid <> me then raise exception 'not_your_turn'; end if;
    if not (st -> 'remaining') ? p_mode then raise exception 'bad_mode'; end if;
    select coalesce(jsonb_agg(x), '[]'::jsonb) into rem from jsonb_array_elements_text(st -> 'remaining') x where x <> p_mode;
    st := jsonb_set(st, '{bans}', coalesce(st -> 'bans', '{}'::jsonb) || jsonb_build_object(p_mode, me::text));
    if jsonb_array_length(rem) = 1 then chosen := rem ->> 0;
    else
      i := array_position(arr, me);
      st := jsonb_set(jsonb_set(st, '{remaining}', rem), '{turn}', to_jsonb(arr[(i % array_length(arr, 1)) + 1]::text));
    end if;
  end if;
  if chosen is not null then
    update public.games set game_type = chosen, state = jsonb_build_object('phase','play','round',1,
      'rolled','{}'::jsonb,'score','{}'::jsonb,'method', g.state ->> 'method') where id = g.id;
  else update public.games set state = st where id = g.id; end if;
end $$;

create or replace function public.game_roll(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); sec jsonb;
begin
  if me is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' or coalesce(g.state ->> 'phase', 'play') <> 'play' then raise exception 'not_active'; end if;
  if g.game_type not in ('dice_duel','cards_duel') then raise exception 'bad_type'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = me and not left_room) then raise exception 'not_player'; end if;
  select data into sec from public.game_secrets where game_id = g.id for update;
  if (sec ->> me::text) is not null then raise exception 'already_rolled'; end if;
  if g.game_type = 'dice_duel' then
    sec := sec || jsonb_build_object(me::text, jsonb_build_array(1 + floor(random() * 6)::int, 1 + floor(random() * 6)::int));
  else sec := sec || jsonb_build_object(me::text, jsonb_build_array(2 + floor(random() * 13)::int)); end if;
  update public.game_secrets set data = sec where game_id = g.id;
  update public.games set state = jsonb_set(g.state, '{rolled}', coalesce(g.state -> 'rolled', '{}'::jsonb) || jsonb_build_object(me::text, true)) where id = g.id;
  perform public.room_check(g.id);
end $$;

-- Gry zręcznościowe rozgrywane w przeglądarce: gracz oddaje wynik (całkowity), serwer porównuje.
-- UWAGA: wynik liczy klient, więc serwer tylko pilnuje zakresu. Do gry ze znajomymi wystarcza.
create or replace function public.game_submit(p_game uuid, p_score int) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); sec jsonb; mx int;
begin
  if me is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' or coalesce(g.state ->> 'phase', 'play') <> 'play' then raise exception 'not_active'; end if;
  mx := case g.game_type when 'aim_duel' then 50 when 'archery_duel' then 50 when 'bowling_duel' then 30
             when 'mines_duel' then 20 when 'bj_duel' then 21 else null end;
  if mx is null then raise exception 'bad_type'; end if;
  if p_score is null or p_score < 0 or p_score > mx then raise exception 'bad_score'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = me and not left_room) then raise exception 'not_player'; end if;
  select data into sec from public.game_secrets where game_id = g.id for update;
  if (sec ->> me::text) is not null then raise exception 'already_rolled'; end if;
  update public.game_secrets set data = sec || jsonb_build_object(me::text, p_score) where game_id = g.id;
  update public.games set state = jsonb_set(g.state, '{rolled}', coalesce(g.state -> 'rolled', '{}'::jsonb) || jsonb_build_object(me::text, true)) where id = g.id;
  perform public.room_check(g.id);
end $$;

-- Papier-kamień-nożyce (do 3 pkt) i orzeł/reszka (do 2 pkt): tylko 1v1, rundę rozstrzyga serwer.
create or replace function public.game_move(p_game uuid, p_move text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); opp uuid; sec jsonb; mm text; om text; c text;
  res int; need int; sc jsonb; last jsonb;
begin
  if me is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' or coalesce(g.state ->> 'phase', 'play') <> 'play' then raise exception 'not_active'; end if;
  if g.game_type not in ('rps_duel','coin_duel') then raise exception 'bad_type'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = me and not left_room) then raise exception 'not_player'; end if;
  if g.game_type = 'rps_duel' and p_move not in ('r','p','s') then raise exception 'bad_move'; end if;
  if g.game_type = 'coin_duel' and p_move not in ('h','t') then raise exception 'bad_move'; end if;
  select data into sec from public.game_secrets where game_id = g.id for update;
  if (sec ->> me::text) is not null then raise exception 'already_rolled'; end if;
  sec := sec || jsonb_build_object(me::text, p_move);
  select user_id into opp from public.game_players where game_id = g.id and user_id <> me and not left_room;
  if opp is null then raise exception 'not_active'; end if;
  if (sec ->> opp::text) is null then
    update public.game_secrets set data = sec where game_id = g.id;
    update public.games set state = jsonb_set(g.state, '{rolled}', coalesce(g.state -> 'rolled', '{}'::jsonb) || jsonb_build_object(me::text, true)) where id = g.id;
    return;
  end if;
  mm := p_move; om := sec ->> opp::text; last := jsonb_build_object('moves', sec);
  if g.game_type = 'rps_duel' then
    need := 3;
    res := case when mm = om then 0 when (mm = 'r' and om = 's') or (mm = 'p' and om = 'r') or (mm = 's' and om = 'p') then 1 else -1 end;
  else
    need := 2; c := case when random() < 0.5 then 'h' else 't' end;
    last := last || jsonb_build_object('coin', c);
    res := case when (mm = c) = (om = c) then 0 when mm = c then 1 else -1 end;
  end if;
  sc := coalesce(g.state -> 'score', '{}'::jsonb);
  if res = 1 then sc := sc || jsonb_build_object(me::text, coalesce((sc ->> me::text)::int, 0) + 1);
  elsif res = -1 then sc := sc || jsonb_build_object(opp::text, coalesce((sc ->> opp::text)::int, 0) + 1); end if;
  update public.game_secrets set data = '{}'::jsonb where game_id = g.id;
  update public.games set state = jsonb_build_object('phase','play','method', g.state ->> 'method',
    'round', (g.state ->> 'round')::int + 1, 'rolled', '{}'::jsonb, 'score', sc, 'last', last) where id = g.id;
  if coalesce((sc ->> me::text)::int, 0) >= need then perform public.finish_room(g.id, array[me], '{}'::jsonb);
  elsif coalesce((sc ->> opp::text)::int, 0) >= need then perform public.finish_room(g.id, array[opp], '{}'::jsonb); end if;
end $$;

create or replace function public.game_view(p_game uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  select * into g from public.games where id = p_game;
  if not found or not (exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid()) or public.is_admin())
    then raise exception 'forbidden'; end if;
  return jsonb_build_object('id', g.id, 'type', g.game_type, 'code', g.room_code, 'status', g.status,
    'stake', g.stake, 'pot', public.pot_of(g.id), 'max', g.max_players, 'host', g.creator_id,
    'state', g.state, 'winner', g.winner_id, 'me', auth.uid(),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar,
                  'seat', gp.seat, 'left', gp.left_room, 'result', gp.result) order by gp.seat), '[]'::jsonb)
                from public.game_players gp join public.profiles p on p.id = gp.user_id where gp.game_id = g.id));
end $$;

-- Historia: jeden wpis na grę (przy 3-4 graczach pokazuje jednego z przeciwników).
drop view if exists public.my_history;
create view public.my_history as
  select g.id as game_id, g.game_type, g.stake, g.finished_at, gp.result,
         (select string_agg(op.username::text, ', ') from public.game_players gp2 join public.profiles op on op.id = gp2.user_id
           where gp2.game_id = g.id and gp2.user_id <> gp.user_id) as opponent,
         case when gp.result = 'win' then g.stake * ((select count(*) from public.game_players x where x.game_id = g.id) - 1) / greatest(1, (select count(*) from public.game_players x where x.game_id = g.id and x.result = 'win'))
              else -g.stake end as chips
  from public.game_players gp join public.games g on g.id = gp.game_id
  where gp.user_id = auth.uid() and g.status = 'finished';

revoke all on function public.create_game(text, bigint, int), public.start_room(uuid), public.leave_room(uuid), public.room_select(uuid, text),
  public.game_roll(uuid), public.game_submit(uuid, int), public.game_move(uuid, text), public.join_game(text), public.game_view(uuid) from public, anon;
revoke all on function public.finish_room(uuid, uuid[], jsonb), public.room_begin(uuid), public.room_check(uuid) from public, anon, authenticated;
grant execute on function public.create_game(text, bigint, int), public.start_room(uuid), public.leave_room(uuid), public.room_select(uuid, text),
  public.game_roll(uuid), public.game_submit(uuid, int), public.game_move(uuid, text), public.join_game(text), public.game_view(uuid) to authenticated;
grant select on public.my_history to authenticated;
-- 010: publiczne pokoje, rewanż, wyrzucanie nieaktywnych graczy. Uruchom po 009.

alter table public.games add column if not exists is_public boolean not null default false;
alter table public.games add column if not exists touched_at timestamptz not null default now();

create or replace function public.touch_game() returns trigger language plpgsql as $$
begin
  if new.state is distinct from old.state or new.status <> old.status then new.touched_at := now(); end if;
  return new;
end $$;
drop trigger if exists games_touch on public.games;
create trigger games_touch before update on public.games for each row execute function public.touch_game();

drop function if exists public.create_game(text, bigint, int);
create or replace function public.create_game(p_method text, p_stake bigint, p_max int default 2, p_public boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g uuid; c text;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_method not in ('vote','draft') then raise exception 'bad_method'; end if;
  if p_max is null or p_max < 2 or p_max > 4 then raise exception 'bad_max'; end if;
  if p_stake is null or p_stake < 0 or p_stake > 100000 then raise exception 'bad_stake'; end if;
  if (select count(*) from public.games where creator_id = auth.uid() and status = 'waiting') >= 3 then
    raise exception 'too_many_rooms'; end if;
  c := public.gen_room_code();
  insert into public.games (game_type, room_code, stake, creator_id, max_players, is_public, state)
    values ('lobby', c, p_stake, auth.uid(), p_max, coalesce(p_public, false), jsonb_build_object('method', p_method, 'joined', 1)) returning id into g;
  insert into public.game_players (game_id, user_id, seat) values (g, auth.uid(), 1);
  insert into public.game_secrets (game_id) values (g);
  if p_stake > 0 then perform public.wallet_apply(auth.uid(), -p_stake, 'stake', g); end if;
  return jsonb_build_object('game_id', g, 'room_code', c);
end $$;

-- Lista publicznych, jeszcze nie rozpoczętych pokoi (bez moich własnych).
create or replace function public.open_rooms() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', g.room_code, 'stake', g.stake, 'max', g.max_players,
    'joined', (select count(*) from public.game_players x where x.game_id = g.id),
    'host', p.username, 'avatar', p.avatar, 'method', g.state ->> 'method') order by g.created_at desc), '[]'::jsonb)
  from (select * from public.games where status = 'waiting' and is_public and created_at > now() - interval '2 hours'
          and not exists (select 1 from public.game_players x where x.game_id = games.id and x.user_id = auth.uid())
        order by created_at desc limit 20) g
  join public.profiles p on p.id = g.creator_id $$;

-- Rewanż: pierwszy gracz tworzy nowy pokój z tymi samymi ustawieniami, pozostali do niego dołączają.
create or replace function public.rematch(p_game uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; g2 public.games%rowtype; r jsonb;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'finished' then raise exception 'not_active'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid() and not left_room) then raise exception 'not_player'; end if;
  if g.state ? 'rematch_id' then
    select * into g2 from public.games where id = (g.state ->> 'rematch_id')::uuid and status in ('waiting','active');
    if found then
      if exists (select 1 from public.game_players where game_id = g2.id and user_id = auth.uid()) then
        return jsonb_build_object('game_id', g2.id); end if;
      if g2.status = 'waiting' then return public.join_game(g2.room_code); end if;
    end if;
  end if;
  r := public.create_game(coalesce(g.state ->> 'method', 'vote'), g.stake, g.max_players, false);
  update public.games set state = state || jsonb_build_object('rematch_id', r ->> 'game_id') where id = g.id;
  return r;
end $$;

-- Gdy gra stoi ponad 2 minuty: nieaktywni gracze przegrywają, a gdy nikt nic nie zrobił, pokój jest anulowany ze zwrotem.
create or replace function public.kick_idle(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); p record; r jsonb; acted int;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' then raise exception 'not_active'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = me and not left_room) then raise exception 'not_player'; end if;
  if g.touched_at > now() - interval '120 seconds' then raise exception 'not_idle'; end if;
  r := coalesce(g.state -> 'rolled', '{}'::jsonb);
  select count(*) into acted from public.game_players where game_id = g.id and not left_room and r ? user_id::text;
  if coalesce(g.state ->> 'phase', '') = 'select' or acted = 0 then
    if g.stake > 0 then
      for p in select user_id from public.game_players where game_id = g.id loop
        perform public.wallet_apply(p.user_id, g.stake, 'refund', g.id);
      end loop;
    end if;
    update public.games set status = 'cancelled', finished_at = now() where id = g.id;
    return;
  end if;
  with k as (update public.game_players set left_room = true, result = 'loss'
             where game_id = g.id and not left_room and not (r ? user_id::text) returning user_id)
  update public.profiles set games_played = games_played + 1, losses = losses + 1 where id in (select user_id from k);
  perform public.room_check(g.id);
end $$;

create or replace function public.game_view(p_game uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  select * into g from public.games where id = p_game;
  if not found or not (exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid()) or public.is_admin())
    then raise exception 'forbidden'; end if;
  return jsonb_build_object('id', g.id, 'type', g.game_type, 'code', g.room_code, 'status', g.status,
    'stake', g.stake, 'pot', public.pot_of(g.id), 'max', g.max_players, 'host', g.creator_id, 'public', g.is_public,
    'idle', (g.status = 'active' and g.touched_at < now() - interval '120 seconds'),
    'state', g.state, 'winner', g.winner_id, 'me', auth.uid(),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar,
                  'seat', gp.seat, 'left', gp.left_room, 'result', gp.result) order by gp.seat), '[]'::jsonb)
                from public.game_players gp join public.profiles p on p.id = gp.user_id where gp.game_id = g.id));
end $$;

revoke all on function public.create_game(text, bigint, int, boolean), public.open_rooms(), public.rematch(uuid), public.kick_idle(uuid) from public, anon;
grant execute on function public.create_game(text, bigint, int, boolean), public.open_rooms(), public.rematch(uuid), public.kick_idle(uuid) to authenticated;

-- ============ 011_friends_avatars.sql ============
-- 011: system znajomych (zaproszenia, blokowanie, zaproszenia do pokoju) oraz avatary-zdjęcia/GIF dla VIP.
-- Uruchom po 010. Skrypt można uruchomić wielokrotnie.

-- ───────────── Avatary VIP ─────────────
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url is null or (char_length(avatar_url) <= 400 and avatar_url ~ '^https://'));
-- avatar_url NIE ma grantu UPDATE dla klienta: zmienia się tylko przez set_avatar_url (wymaga VIP).

create or replace function public.is_vip() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select vip from public.profiles where id = auth.uid() and not banned), false) $$;

create or replace function public.set_avatar_url(p_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_url is null or p_url = '' then
    update public.profiles set avatar_url = null where id = auth.uid(); return;
  end if;
  if not public.is_vip() then raise exception 'vip_required'; end if;
  if p_url !~ ('^https://[^/]+/storage/v1/object/public/avatars/' || auth.uid()::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'bad_avatar'; end if;
  update public.profiles set avatar_url = p_url where id = auth.uid();
end $$;

-- Zwraca {nick: url} tylko dla aktualnych VIP-ów i niezbanowanych (po odebraniu VIP zdjęcie przestaje być widoczne).
create or replace function public.avatar_urls(p_names text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(username, avatar_url), '{}'::jsonb)
  from public.profiles
  where username = any (p_names[1:60]) and vip and not banned and avatar_url is not null $$;

-- Bucket + polityki Storage. Tylko VIP może wgrywać, tylko do własnego folderu, max 2 MB, tylko obrazy.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_vip());
drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_vip());
drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_select on storage.objects;
create policy avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────── Znajomi ─────────────
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee)
);
create unique index if not exists friendships_pair_uq
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee, status);
create index if not exists friendships_requester_idx on public.friendships (requester, status);

create table if not exists public.friend_blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table if not exists public.friend_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  room_code text not null,
  created_at timestamptz not null default now()
);
create index if not exists friend_invites_to_idx on public.friend_invites (to_user, created_at desc);

alter table public.friendships enable row level security;
alter table public.friend_blocks enable row level security;
alter table public.friend_invites enable row level security;
-- Klient nie zapisuje w tych tabelach: wszystko przez funkcje poniżej. Odczyt: tylko własne wiersze (dla Realtime).
drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships for select to authenticated
  using (requester = auth.uid() or addressee = auth.uid());
drop policy if exists friend_invites_select on public.friend_invites;
create policy friend_invites_select on public.friend_invites for select to authenticated using (to_user = auth.uid());
drop policy if exists friend_blocks_select on public.friend_blocks;
create policy friend_blocks_select on public.friend_blocks for select to authenticated using (blocker = auth.uid());
revoke all on public.friendships, public.friend_blocks, public.friend_invites from anon, authenticated;
grant select on public.friendships, public.friend_blocks, public.friend_invites to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.friendships; exception when others then null; end;
  begin alter publication supabase_realtime add table public.friend_invites; exception when others then null; end;
end $$;

create or replace function public._is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friend_blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)) $$;

-- Wyszukiwarka graczy po początku nicku (max 8 wyników, bez siebie, zablokowanych i banów).
create or replace function public.search_users(p_q text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q text := lower(regexp_replace(coalesce(p_q, ''), '[^A-Za-z0-9_]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'username', username, 'avatar', avatar, 'vip', vip) order by username)
    from (select id, username, avatar, vip from public.profiles
          where lower(username) like q || '%' and id <> auth.uid() and not banned
            and not public._is_blocked(auth.uid(), id)
          order by username limit 8) s), '[]'::jsonb);
end $$;

create or replace function public.friend_request(p_username text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t uuid; f public.friendships%rowtype;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select id into t from public.profiles where lower(username) = lower(trim(coalesce(p_username, ''))) and not banned;
  if t is null then raise exception 'user_not_found'; end if;
  if t = auth.uid() then raise exception 'cannot_friend_self'; end if;
  if public._is_blocked(auth.uid(), t) then raise exception 'user_not_found'; end if;
  select * into f from public.friendships
    where least(requester, addressee) = least(auth.uid(), t) and greatest(requester, addressee) = greatest(auth.uid(), t) for update;
  if found then
    if f.status = 'accepted' then raise exception 'already_friends'; end if;
    if f.requester = auth.uid() then raise exception 'request_exists'; end if;
    -- druga strona już zaprosiła: akceptuj automatycznie
    update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;
    return jsonb_build_object('status', 'accepted');
  end if;
  if (select count(*) from public.friendships where requester = auth.uid() and status = 'pending') >= 30 then
    raise exception 'too_many_requests'; end if;
  if (select count(*) from public.friendships where status = 'accepted' and auth.uid() in (requester, addressee)) >= 100 then
    raise exception 'friend_limit'; end if;
  insert into public.friendships (requester, addressee) values (auth.uid(), t);
  return jsonb_build_object('status', 'pending');
end $$;

create or replace function public.friend_respond(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare f public.friendships%rowtype;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  select * into f from public.friendships where id = p_id and addressee = auth.uid() and status = 'pending' for update;
  if not found then raise exception 'request_not_found'; end if;
  if coalesce(p_accept, false) then
    if (select count(*) from public.friendships where status = 'accepted' and auth.uid() in (requester, addressee)) >= 100 then
      raise exception 'friend_limit'; end if;
    update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;
  else
    delete from public.friendships where id = f.id;
  end if;
end $$;

-- Usuwa znajomego albo anuluje wysłane / odrzuca przychodzące zaproszenie.
create or replace function public.friend_remove(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  delete from public.friendships
   where least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user);
end $$;

create or replace function public.friend_block(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if p_user is null or p_user = auth.uid() then raise exception 'cannot_friend_self'; end if;
  if (select count(*) from public.friend_blocks where blocker = auth.uid()) >= 100 then raise exception 'friend_limit'; end if;
  delete from public.friendships
   where least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user);
  delete from public.friend_invites where (from_user = p_user and to_user = auth.uid());
  insert into public.friend_blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
end $$;

create or replace function public.friend_unblock(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  delete from public.friend_blocks where blocker = auth.uid() and blocked = p_user;
end $$;

-- Wszystko, czego potrzebuje zakładka „Znajomi”, jednym zapytaniem.
create or replace function public.friends_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_allowed'; end if;
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar, 'vip', p.vip,
        'balance', p.balance, 'wins', p.wins, 'losses', p.losses, 'games', p.games_played, 'since', f.accepted_at) order by p.username)
      from public.friendships f
      join public.profiles p on p.id = case when f.requester = me then f.addressee else f.requester end
      where f.status = 'accepted' and me in (f.requester, f.addressee) and not p.banned), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'user_id', p.id, 'username', p.username, 'avatar', p.avatar, 'vip', p.vip, 'at', f.created_at) order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.requester
      where f.addressee = me and f.status = 'pending' and not p.banned), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'user_id', p.id, 'username', p.username, 'avatar', p.avatar, 'vip', p.vip, 'at', f.created_at) order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.addressee
      where f.requester = me and f.status = 'pending' and not p.banned), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar) order by p.username)
      from public.friend_blocks b join public.profiles p on p.id = b.blocked where b.blocker = me), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'code', i.room_code, 'from', p.username, 'avatar', p.avatar, 'at', i.created_at) order by i.created_at desc)
      from public.friend_invites i join public.profiles p on p.id = i.from_user
      where i.to_user = me and i.created_at > now() - interval '10 minutes'
        and exists (select 1 from public.games g where g.room_code = i.room_code and g.status = 'waiting')), '[]'::jsonb)
  );
end $$;

-- Zaproszenie znajomego do swojego otwartego pokoju. Tylko między znajomymi, max 1 zaproszenie / minutę do tej samej osoby.
create or replace function public.friend_invite(p_user uuid, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if not exists (select 1 from public.friendships where status = 'accepted'
      and least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user)) then
    raise exception 'not_friends'; end if;
  if public._is_blocked(auth.uid(), p_user) then raise exception 'not_friends'; end if;
  select * into g from public.games where room_code = upper(trim(coalesce(p_code, ''))) and status = 'waiting';
  if not found then raise exception 'room_not_found'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid() and not left_room) then raise exception 'not_player'; end if;
  if exists (select 1 from public.game_players where game_id = g.id and user_id = p_user) then raise exception 'already_in_room'; end if;
  if exists (select 1 from public.friend_invites where from_user = auth.uid() and to_user = p_user and created_at > now() - interval '1 minute') then
    raise exception 'invite_cooldown'; end if;
  delete from public.friend_invites where created_at < now() - interval '1 hour';
  insert into public.friend_invites (from_user, to_user, room_code) values (auth.uid(), p_user, g.room_code);
end $$;

create or replace function public.friend_invite_dismiss(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.friend_invites where id = p_id and to_user = auth.uid() $$;

grant execute on function public.is_vip(), public.set_avatar_url(text), public.avatar_urls(text[]),
  public.search_users(text), public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid),
  public.friend_block(uuid), public.friend_unblock(uuid), public.friends_overview(), public.friend_invite(uuid, text),
  public.friend_invite_dismiss(uuid) to authenticated;
revoke execute on function public._is_blocked(uuid, uuid) from public, anon, authenticated;

-- ===== 012_admin_users.sql =====
-- ASTRA CASINO: rozszerzone zarządzanie użytkownikami w panelu administratora
-- Uruchom w Supabase -> SQL Editor -> New query -> Run (po migracjach 001-011).
-- Skrypt można uruchamiać wielokrotnie. Każda akcja sprawdza rolę admina w bazie i trafia do dziennika.

-- Powód blokady (widoczny dla admina, zapisany w profilu)
alter table public.profiles add column if not exists ban_reason text;
alter table public.profiles add column if not exists banned_at timestamptz;

-- ===== LISTA UŻYTKOWNIKÓW (z e-mailem i ostatnim logowaniem) =====
-- Szuka po nicku, e-mailu albo ID. Zwraca jsonb, więc działa bez znajomości dokładnych kolumn profilu.
create or replace function public.admin_find_users(p_query text default '', p_limit int default 200)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare q text := lower(trim(coalesce(p_query, '')));
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((
    select jsonb_agg(
      (to_jsonb(p) - 'avatar_url') || jsonb_build_object(
        'email', u.email,
        'email_confirmed', u.email_confirmed_at is not null,
        'last_sign_in_at', u.last_sign_in_at)
      order by p.created_at desc)
    from (
      select * from public.profiles
      where q = '' or strpos(lower(username), q) > 0 or id::text = q
         or exists (select 1 from auth.users x where x.id = profiles.id and strpos(lower(coalesce(x.email, '')), q) > 0)
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 200), 500))
    ) p
    join auth.users u on u.id = p.id
  ), '[]'::jsonb);
end $$;

-- ===== SZCZEGÓŁY JEDNEGO UŻYTKOWNIKA =====
create or replace function public.admin_user_details(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select (to_jsonb(p) - 'avatar_url') || jsonb_build_object(
           'email', u.email,
           'email_confirmed', u.email_confirmed_at is not null,
           'last_sign_in_at', u.last_sign_in_at)
    into r
  from public.profiles p join auth.users u on u.id = p.id
  where p.id = p_user;
  if r is null then raise exception 'no_user'; end if;
  return r || jsonb_build_object(
    'wallet', coalesce((select jsonb_agg(t order by t.created_at desc) from (
        select amount, balance_before, balance_after, reason, created_at
        from public.wallet_transactions where user_id = p_user order by created_at desc limit 15) t), '[]'::jsonb),
    'rounds', coalesce((select jsonb_agg(t order by t.created_at desc) from (
        select game_type, won, profit, created_at
        from public.casino_rounds where user_id = p_user order by created_at desc limit 10) t), '[]'::jsonb));
end $$;

-- ===== SALDO: ustawienie dokładnej wartości =====
create or replace function public.admin_set_balance(p_user uuid, p_balance bigint, p_reason text)
returns bigint language plpgsql security definer set search_path = public as $$
declare cur bigint;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_balance is null or p_balance < 0 or p_balance > 100000000 then raise exception 'bad_amount'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  select balance into cur from public.profiles where id = p_user for update;
  if not found then raise exception 'no_user'; end if;
  if p_balance = cur then return cur; end if;
  perform public.wallet_apply(p_user, p_balance - cur, 'admin_adjustment', null);
  perform public.admin_log('set_balance', 'user', p_user::text,
    jsonb_build_object('from', cur, 'to', p_balance, 'reason', p_reason));
  return p_balance;
end $$;

-- ===== BLOKADA Z POWODEM =====
create or replace function public.admin_ban_user(p_user uuid, p_banned boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_ban_self'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then raise exception 'cannot_ban_admin'; end if;
  update public.profiles set
    banned = p_banned,
    ban_reason = case when p_banned then nullif(left(trim(coalesce(p_reason, '')), 300), '') else null end,
    banned_at = case when p_banned then now() else null end
  where id = p_user;
  if not found then raise exception 'no_user'; end if;
  perform public.admin_log(case when p_banned then 'ban_user' else 'unban_user' end, 'user', p_user::text,
    jsonb_build_object('reason', left(coalesce(p_reason, ''), 300)));
end $$;

-- ===== ZMIANA NICKU =====
create or replace function public.admin_set_username(p_user uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare old text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_name is null or p_name !~ '^[A-Za-z0-9_]{3,16}$' then raise exception 'bad_name'; end if;
  select username into old from public.profiles where id = p_user;
  if not found then raise exception 'no_user'; end if;
  if exists (select 1 from public.profiles where lower(username) = lower(p_name) and id <> p_user) then
    raise exception 'name_taken';
  end if;
  update public.profiles set username = p_name where id = p_user;
  perform public.admin_log('set_username', 'user', p_user::text, jsonb_build_object('from', old, 'to', p_name));
end $$;

-- ===== ROLA (user / admin) =====
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_role not in ('user', 'admin') then raise exception 'bad_role'; end if;
  if p_user = auth.uid() then raise exception 'cannot_change_self'; end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'no_user'; end if;
  perform public.admin_log('set_role', 'user', p_user::text, jsonb_build_object('role', p_role));
end $$;

-- ===== RESET STATYSTYK (saldo zostaje bez zmian) =====
create or replace function public.admin_reset_stats(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.profiles set
    games_played = 0, wins = 0, losses = 0,
    casino_games_played = 0, casino_wins = 0, casino_profit = 0
  where id = p_user;
  if not found then raise exception 'no_user'; end if;
  perform public.admin_log('reset_stats', 'user', p_user::text, '{}'::jsonb);
end $$;

-- ===== BONUS DLA WSZYSTKICH AKTYWNYCH (niezablokowanych) =====
create or replace function public.admin_bonus_all(p_amount bigint, p_reason text)
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 100000 then raise exception 'bad_amount'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  for r in select id from public.profiles where not banned loop
    perform public.wallet_apply(r.id, p_amount, 'admin_adjustment', null);
    n := n + 1;
  end loop;
  perform public.admin_log('bonus_all', 'system', 'all', jsonb_build_object('amount', p_amount, 'users', n, 'reason', p_reason));
  return n;
end $$;

-- ===== UPRAWNIENIA =====
revoke execute on function public.admin_find_users(text, int), public.admin_user_details(uuid),
  public.admin_set_balance(uuid, bigint, text), public.admin_ban_user(uuid, boolean, text),
  public.admin_set_username(uuid, text), public.admin_set_role(uuid, text),
  public.admin_reset_stats(uuid), public.admin_bonus_all(bigint, text) from public, anon;
grant execute on function public.admin_find_users(text, int), public.admin_user_details(uuid),
  public.admin_set_balance(uuid, bigint, text), public.admin_ban_user(uuid, boolean, text),
  public.admin_set_username(uuid, text), public.admin_set_role(uuid, text),
  public.admin_reset_stats(uuid), public.admin_bonus_all(bigint, text) to authenticated;

-- Upewnij się, że poprzednie funkcje admina też mają uprawnienia (to właśnie ich brak wyłącza przyciski).
grant execute on function public.admin_adjust_balance(uuid, bigint, text),
  public.admin_set_banned(uuid, boolean), public.admin_set_vip(uuid, boolean) to authenticated;
