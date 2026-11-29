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
