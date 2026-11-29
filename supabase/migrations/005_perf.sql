-- Optymalizacja: dodatkowe indeksy dla częstych zapytań.
create index if not exists profiles_vip_idx on public.profiles (vip) where vip = true;
create index if not exists games_finished_idx on public.games (status, finished_at desc) where status = 'finished';
create index if not exists casino_rounds_created_idx on public.casino_rounds (created_at desc);
create index if not exists reports_created_idx on public.reports (created_at desc);