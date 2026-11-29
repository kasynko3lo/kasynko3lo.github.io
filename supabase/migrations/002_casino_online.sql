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
