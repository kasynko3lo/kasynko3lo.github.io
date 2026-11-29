-- ASTRA BATTLE: jedno aktywne zgłoszenie na użytkownika i usuwanie własnych zgłoszeń.
create unique index if not exists reports_one_open_per_user
  on public.reports (user_id)
  where status in ('new', 'in_progress');

drop policy if exists reports_delete_own on public.reports;
create policy reports_delete_own on public.reports
  for delete to authenticated
  using (user_id = auth.uid());

grant delete on public.reports to authenticated;
