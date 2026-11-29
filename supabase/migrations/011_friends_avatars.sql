-- 011: system znajomych (zaproszenia, blokowanie, zaproszenia do pokoju) oraz avatary-zdjęcia/GIF dla VIP.
-- Uruchom po 010. Skrypt można uruchomić wielokrotnie.

-- ───────────── Avatary VIP ─────────────
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url is null or (char_length(avatar_url) <= 400 and avatar_url ~ '^https://'));
-- avatar_url NIE ma grantu UPDATE dla klienta: zmienia się tylko przez set_avatar_url (wymaga VIP).

create or replace function public.is_vip() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select vip from public.profiles where id = auth.uid() and not banned), false) $$;

create or replace function public.set_avatar_url(p_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if p_url is null or p_url = '' then
    update public.profiles set avatar_url = null where id = auth.uid(); return;
  end if;
  if not public.is_vip() then raise exception 'vip_required'; end if;
  if p_url !~ ('^https://[^/]+/storage/v1/object/public/avatars/' || auth.uid()::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'bad_avatar'; end if;
  update public.profiles set avatar_url = p_url where id = auth.uid();
end $$;

-- Zwraca {nick: url} tylko dla aktualnych VIP-ów i niezbanowanych (po odebraniu VIP zdjęcie przestaje być widoczne).
create or replace function public.avatar_urls(p_names text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(username, avatar_url), '{}'::jsonb)
  from public.profiles
  where username = any (p_names[1:60]) and vip and not banned and avatar_url is not null $$;

-- Bucket + polityki Storage. Tylko VIP może wgrywać, tylko do własnego folderu, max 2 MB, tylko obrazy.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_vip());
drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_vip());
drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_select on storage.objects;
create policy avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────── Znajomi ─────────────
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee)
);
create unique index if not exists friendships_pair_uq
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee, status);
create index if not exists friendships_requester_idx on public.friendships (requester, status);

create table if not exists public.friend_blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table if not exists public.friend_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  room_code text not null,
  created_at timestamptz not null default now()
);
create index if not exists friend_invites_to_idx on public.friend_invites (to_user, created_at desc);

alter table public.friendships enable row level security;
alter table public.friend_blocks enable row level security;
alter table public.friend_invites enable row level security;
-- Klient nie zapisuje w tych tabelach: wszystko przez funkcje poniżej. Odczyt: tylko własne wiersze (dla Realtime).
drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships for select to authenticated
  using (requester = auth.uid() or addressee = auth.uid());
drop policy if exists friend_invites_select on public.friend_invites;
create policy friend_invites_select on public.friend_invites for select to authenticated using (to_user = auth.uid());
drop policy if exists friend_blocks_select on public.friend_blocks;
create policy friend_blocks_select on public.friend_blocks for select to authenticated using (blocker = auth.uid());
revoke all on public.friendships, public.friend_blocks, public.friend_invites from anon, authenticated;
grant select on public.friendships, public.friend_blocks, public.friend_invites to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.friendships; exception when others then null; end;
  begin alter publication supabase_realtime add table public.friend_invites; exception when others then null; end;
end $$;

create or replace function public._is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friend_blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)) $$;

-- Wyszukiwarka graczy po początku nicku (max 8 wyników, bez siebie, zablokowanych i banów).
create or replace function public.search_users(p_q text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q text := lower(regexp_replace(coalesce(p_q, ''), '[^A-Za-z0-9_]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'username', username, 'avatar', avatar, 'vip', vip) order by username)
    from (select id, username, avatar, vip from public.profiles
          where lower(username) like q || '%' and id <> auth.uid() and not banned
            and not public._is_blocked(auth.uid(), id)
          order by username limit 8) s), '[]'::jsonb);
end $$;

create or replace function public.friend_request(p_username text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t uuid; f public.friendships%rowtype;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  select id into t from public.profiles where lower(username) = lower(trim(coalesce(p_username, ''))) and not banned;
  if t is null then raise exception 'user_not_found'; end if;
  if t = auth.uid() then raise exception 'cannot_friend_self'; end if;
  if public._is_blocked(auth.uid(), t) then raise exception 'user_not_found'; end if;
  select * into f from public.friendships
    where least(requester, addressee) = least(auth.uid(), t) and greatest(requester, addressee) = greatest(auth.uid(), t) for update;
  if found then
    if f.status = 'accepted' then raise exception 'already_friends'; end if;
    if f.requester = auth.uid() then raise exception 'request_exists'; end if;
    -- druga strona już zaprosiła: akceptuj automatycznie
    update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;
    return jsonb_build_object('status', 'accepted');
  end if;
  if (select count(*) from public.friendships where requester = auth.uid() and status = 'pending') >= 30 then
    raise exception 'too_many_requests'; end if;
  if (select count(*) from public.friendships where status = 'accepted' and auth.uid() in (requester, addressee)) >= 100 then
    raise exception 'friend_limit'; end if;
  insert into public.friendships (requester, addressee) values (auth.uid(), t);
  return jsonb_build_object('status', 'pending');
end $$;

create or replace function public.friend_respond(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare f public.friendships%rowtype;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  select * into f from public.friendships where id = p_id and addressee = auth.uid() and status = 'pending' for update;
  if not found then raise exception 'request_not_found'; end if;
  if coalesce(p_accept, false) then
    if (select count(*) from public.friendships where status = 'accepted' and auth.uid() in (requester, addressee)) >= 100 then
      raise exception 'friend_limit'; end if;
    update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;
  else
    delete from public.friendships where id = f.id;
  end if;
end $$;

-- Usuwa znajomego albo anuluje wysłane / odrzuca przychodzące zaproszenie.
create or replace function public.friend_remove(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  delete from public.friendships
   where least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user);
end $$;

create or replace function public.friend_block(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if p_user is null or p_user = auth.uid() then raise exception 'cannot_friend_self'; end if;
  if (select count(*) from public.friend_blocks where blocker = auth.uid()) >= 100 then raise exception 'friend_limit'; end if;
  delete from public.friendships
   where least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user);
  delete from public.friend_invites where (from_user = p_user and to_user = auth.uid());
  insert into public.friend_blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
end $$;

create or replace function public.friend_unblock(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  delete from public.friend_blocks where blocker = auth.uid() and blocked = p_user;
end $$;

-- Wszystko, czego potrzebuje zakładka „Znajomi”, jednym zapytaniem.
create or replace function public.friends_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_allowed'; end if;
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar, 'vip', p.vip,
        'balance', p.balance, 'wins', p.wins, 'losses', p.losses, 'games', p.games_played, 'since', f.accepted_at) order by p.username)
      from public.friendships f
      join public.profiles p on p.id = case when f.requester = me then f.addressee else f.requester end
      where f.status = 'accepted' and me in (f.requester, f.addressee) and not p.banned), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'user_id', p.id, 'username', p.username, 'avatar', p.avatar, 'vip', p.vip, 'at', f.created_at) order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.requester
      where f.addressee = me and f.status = 'pending' and not p.banned), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'user_id', p.id, 'username', p.username, 'avatar', p.avatar, 'vip', p.vip, 'at', f.created_at) order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.addressee
      where f.requester = me and f.status = 'pending' and not p.banned), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar', p.avatar) order by p.username)
      from public.friend_blocks b join public.profiles p on p.id = b.blocked where b.blocker = me), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'code', i.room_code, 'from', p.username, 'avatar', p.avatar, 'at', i.created_at) order by i.created_at desc)
      from public.friend_invites i join public.profiles p on p.id = i.from_user
      where i.to_user = me and i.created_at > now() - interval '10 minutes'
        and exists (select 1 from public.games g where g.room_code = i.room_code and g.status = 'waiting')), '[]'::jsonb)
  );
end $$;

-- Zaproszenie znajomego do swojego otwartego pokoju. Tylko między znajomymi, max 1 zaproszenie / minutę do tej samej osoby.
create or replace function public.friend_invite(p_user uuid, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games%rowtype;
begin
  if auth.uid() is null or not public.can_play() then raise exception 'not_allowed'; end if;
  if not exists (select 1 from public.friendships where status = 'accepted'
      and least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user)) then
    raise exception 'not_friends'; end if;
  if public._is_blocked(auth.uid(), p_user) then raise exception 'not_friends'; end if;
  select * into g from public.games where room_code = upper(trim(coalesce(p_code, ''))) and status = 'waiting';
  if not found then raise exception 'room_not_found'; end if;
  if not exists (select 1 from public.game_players where game_id = g.id and user_id = auth.uid() and not left_room) then raise exception 'not_player'; end if;
  if exists (select 1 from public.game_players where game_id = g.id and user_id = p_user) then raise exception 'already_in_room'; end if;
  if exists (select 1 from public.friend_invites where from_user = auth.uid() and to_user = p_user and created_at > now() - interval '1 minute') then
    raise exception 'invite_cooldown'; end if;
  delete from public.friend_invites where created_at < now() - interval '1 hour';
  insert into public.friend_invites (from_user, to_user, room_code) values (auth.uid(), p_user, g.room_code);
end $$;

create or replace function public.friend_invite_dismiss(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.friend_invites where id = p_id and to_user = auth.uid() $$;

grant execute on function public.is_vip(), public.set_avatar_url(text), public.avatar_urls(text[]),
  public.search_users(text), public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid),
  public.friend_block(uuid), public.friend_unblock(uuid), public.friends_overview(), public.friend_invite(uuid, text),
  public.friend_invite_dismiss(uuid) to authenticated;
revoke execute on function public._is_blocked(uuid, uuid) from public, anon, authenticated;
