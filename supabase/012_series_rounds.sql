-- 012: seria gier (best of 1/3/5/7) i liczba rund (punkty do wygrania w papier-kamień-nożyce i monecie).
-- Uruchom po 009 i 010 (oraz po późniejszych migracjach, jeśli nie zmieniały funkcji poniżej).
-- Stawka jest pobierana raz, a cała pula trafia do zwycięzcy SERII.

alter table public.games add column if not exists series_games smallint not null default 1;
alter table public.games add column if not exists rounds_cfg   smallint not null default 0;  -- 0 = domyślnie (PKN do 3, moneta do 2)
alter table public.games add column if not exists game_no      smallint not null default 1;
alter table public.games add column if not exists series_wins  jsonb    not null default '{}'::jsonb;
alter table public.games drop constraint if exists games_series_games_check;
alter table public.games add constraint games_series_games_check check (series_games in (1,3,5,7));
alter table public.games drop constraint if exists games_rounds_cfg_check;
alter table public.games add constraint games_rounds_cfg_check check (rounds_cfg between 0 and 10);

-- Nowa sygnatura create_game (stara 4-argumentowa wylatuje, żeby nie było przeciążenia).
drop function if exists public.create_game(text, bigint, int, boolean);
create or replace function public.create_game(p_method text, p_stake bigint, p_max int default 2, p_public boolean default false,
                                              p_games int default 1, p_rounds int default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g uuid; c text;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_method not in ('vote','draft') then raise exception 'bad_method'; end if;
  if p_max is null or p_max < 2 or p_max > 4 then raise exception 'bad_max'; end if;
  if p_stake is null or p_stake < 0 or p_stake > 100000 then raise exception 'bad_stake'; end if;
  if p_games is null or p_games not in (1,3,5,7) then raise exception 'bad_games'; end if;
  if p_rounds is null or p_rounds < 0 or p_rounds > 10 then raise exception 'bad_rounds'; end if;
  if (select count(*) from public.games where creator_id = auth.uid() and status = 'waiting') >= 3 then
    raise exception 'too_many_rooms'; end if;
  c := public.gen_room_code();
  insert into public.games (game_type, room_code, stake, creator_id, max_players, is_public, series_games, rounds_cfg, state)
    values ('lobby', c, p_stake, auth.uid(), p_max, coalesce(p_public, false), p_games, p_rounds,
            jsonb_build_object('method', p_method, 'joined', 1)) returning id into g;
  insert into public.game_players (game_id, user_id, seat) values (g, auth.uid(), 1);
  insert into public.game_secrets (game_id) values (g);
  if p_stake > 0 then perform public.wallet_apply(auth.uid(), -p_stake, 'stake', g); end if;
  return jsonb_build_object('game_id', g, 'room_code', c);
end $$;

-- Start wyboru trybu zawsze zaczyna serię od zera.
create or replace function public.room_begin(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; n int;
begin
  select * into g from public.games where id = p_game for update;
  select count(*) into n from public.game_players where game_id = g.id and not left_room;
  update public.games set status = 'active', started_at = now(), game_no = 1, series_wins = '{}'::jsonb,
    state = jsonb_build_object(
    'phase','select','method', g.state ->> 'method','picks','{}'::jsonb,'bans','{}'::jsonb,
    'remaining', to_jsonb(public.pool_for(n)),'turn', g.creator_id,'round',1,'rolled','{}'::jsonb) where id = g.id;
end $$;

-- Koniec pojedynczej gry: zalicza wygraną w serii; kończy serię albo startuje następną grę (ten sam tryb).
-- Zwraca true, gdy cała seria się zakończyła.
create or replace function public.series_step(p_game uuid, p_winners uuid[], p_final jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; sw jsonb; w uuid; need int; best int := -1; top uuid[]; r record; v int;
begin
  select * into g from public.games where id = p_game for update;
  if g.series_games <= 1 then
    perform public.finish_room(g.id, p_winners, p_final); return true;
  end if;
  sw := coalesce(g.series_wins, '{}'::jsonb);
  foreach w in array p_winners loop
    sw := sw || jsonb_build_object(w::text, coalesce((sw ->> w::text)::int, 0) + 1);
  end loop;
  need := g.series_games / 2 + 1;
  for r in select user_id from public.game_players where game_id = g.id and not left_room loop
    v := coalesce((sw ->> r.user_id::text)::int, 0);
    if v > best then best := v; top := array[r.user_id];
    elsif v = best then top := top || r.user_id; end if;
  end loop;
  if top is null then top := p_winners; end if;
  if best >= need or g.game_no >= g.series_games then
    update public.games set series_wins = sw where id = g.id;
    perform public.finish_room(g.id, top, p_final);
    return true;
  end if;
  update public.game_secrets set data = '{}'::jsonb where game_id = g.id;
  update public.games set series_wins = sw, game_no = g.game_no + 1,
    state = jsonb_build_object('phase','play','method', g.state ->> 'method','round',1,'rolled','{}'::jsonb,'score','{}'::jsonb,
      'last_game', jsonb_build_object('final', coalesce(p_final, '{}'::jsonb), 'winners', to_jsonb(p_winners)))
  where id = g.id;
  return false;
end $$;

-- room_check: jak w 009, tylko koniec gry idzie przez series_step.
create or replace function public.room_check(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; sec jsonb; act uuid[]; done int; r record; best numeric; win uuid[]; v numeric; fin boolean;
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
    fin := public.series_step(g.id, win, sec);
    if fin then update public.game_secrets set data = sec where game_id = g.id; end if;
  end if;
end $$;

-- game_move: liczba punktów do wygrania z ustawień pokoju (rounds_cfg), koniec gry przez series_step.
create or replace function public.game_move(p_game uuid, p_move text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype; me uuid := auth.uid(); opp uuid; sec jsonb; mm text; om text; c text;
  res int; need int; sc jsonb; last jsonb; fin boolean;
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
    need := coalesce(nullif(g.rounds_cfg, 0), 3);
    res := case when mm = om then 0 when (mm = 'r' and om = 's') or (mm = 'p' and om = 'r') or (mm = 's' and om = 'p') then 1 else -1 end;
  else
    need := coalesce(nullif(g.rounds_cfg, 0), 2); c := case when random() < 0.5 then 'h' else 't' end;
    last := last || jsonb_build_object('coin', c);
    res := case when (mm = c) = (om = c) then 0 when mm = c then 1 else -1 end;
  end if;
  sc := coalesce(g.state -> 'score', '{}'::jsonb);
  if res = 1 then sc := sc || jsonb_build_object(me::text, coalesce((sc ->> me::text)::int, 0) + 1);
  elsif res = -1 then sc := sc || jsonb_build_object(opp::text, coalesce((sc ->> opp::text)::int, 0) + 1); end if;
  update public.game_secrets set data = '{}'::jsonb where game_id = g.id;
  update public.games set state = jsonb_build_object('phase','play','method', g.state ->> 'method',
    'round', (g.state ->> 'round')::int + 1, 'rolled', '{}'::jsonb, 'score', sc, 'last', last) where id = g.id;
  if coalesce((sc ->> me::text)::int, 0) >= need then fin := public.series_step(g.id, array[me], '{}'::jsonb);
  elsif coalesce((sc ->> opp::text)::int, 0) >= need then fin := public.series_step(g.id, array[opp], '{}'::jsonb); end if;
end $$;

-- game_view: dokłada games / game_no / rounds oraz state.series (wygrane w serii).
create or replace function public.game_view(p_game uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  select * into g from public.games where id = p_game;
  if not found or not (exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid()) or public.is_admin())
    then raise exception 'forbidden'; end if;
  return jsonb_build_object('id', g.id, 'type', g.game_type, 'code', g.room_code, 'status', g.status,
    'stake', g.stake, 'pot', public.pot_of(g.id), 'max', g.max_players, 'host', g.creator_id, 'public', g.is_public,
    'games', g.series_games, 'game_no', g.game_no, 'rounds', g.rounds_cfg,
    'idle', (g.status = 'active' and g.touched_at < now() - interval '120 seconds'),
    'state', g.state || jsonb_build_object('series', g.series_wins), 'winner', g.winner_id, 'me', auth.uid(),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar,
                  'seat', gp.seat, 'left', gp.left_room, 'result', gp.result) order by gp.seat), '[]'::jsonb)
                from public.game_players gp join public.profiles p on p.id = gp.user_id where gp.game_id = g.id));
end $$;

-- Rewanż przenosi ustawienia serii i rund.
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
  r := public.create_game(coalesce(g.state ->> 'method', 'vote'), g.stake, g.max_players, false, g.series_games::int, g.rounds_cfg::int);
  update public.games set state = state || jsonb_build_object('rematch_id', r ->> 'game_id') where id = g.id;
  return r;
end $$;

revoke all on function public.create_game(text, bigint, int, boolean, int, int), public.game_move(uuid, text), public.game_view(uuid), public.rematch(uuid) from public, anon;
revoke all on function public.series_step(uuid, uuid[], jsonb), public.room_begin(uuid), public.room_check(uuid) from public, anon, authenticated;
grant execute on function public.create_game(text, bigint, int, boolean, int, int), public.game_move(uuid, text), public.game_view(uuid), public.rematch(uuid) to authenticated;
