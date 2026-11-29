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

