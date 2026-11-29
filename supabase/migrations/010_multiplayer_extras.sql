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
