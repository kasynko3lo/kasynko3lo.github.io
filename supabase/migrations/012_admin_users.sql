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
