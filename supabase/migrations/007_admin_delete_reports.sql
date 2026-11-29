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
