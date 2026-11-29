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
