-- Fase 1: fundação. Escrita só pelo Worker (service_role) via funções; clientes só leem, filtrados por RLS.

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 30),
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(user_id),
  name text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique,
  code_expires_at timestamptz not null default now() + interval '24 hours',
  status text not null default 'lobby' check (status in ('lobby','active','closed')),
  max_players int not null default 4 check (max_players between 2 and 4),
  created_at timestamptz not null default now()
);
create index rooms_owner_created on public.rooms (owner_id, created_at desc);

create table public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id),
  role text not null check (role in ('owner','player')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  mode text not null check (mode in ('simple','advanced')),
  state_version bigint not null default 0,
  created_at timestamptz not null default now()
);
create unique index campaigns_one_per_room on public.campaigns (room_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  seq bigint not null,
  type text not null,
  actor_ref text,
  payload jsonb not null default '{}',
  visibility text not null default 'public' check (visibility in ('public','player','gm_only')),
  visible_to uuid[] not null default '{}',
  idempotency_key text,
  created_at timestamptz not null default now(),
  unique (campaign_id, seq)
);
create unique index events_idem on public.events (campaign_id, idempotency_key) where idempotency_key is not null;

-- Perfil automático para cada novo usuário (nome = parte local do e-mail).
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, left(coalesce(nullif(split_part(new.email, '@', 1), ''), 'jogador'), 30))
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- RLS ----------
create function public.is_member(p_room uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members where room_id = p_room and user_id = auth.uid())
$$;

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.campaigns enable row level security;
alter table public.events enable row level security;

create policy profiles_read on public.profiles for select using (
  user_id = auth.uid()
  or exists (select 1 from room_members a join room_members b on a.room_id = b.room_id
             where a.user_id = auth.uid() and b.user_id = profiles.user_id)
);
create policy rooms_read on public.rooms for select using (public.is_member(id));
create policy members_read on public.room_members for select using (public.is_member(room_id));
create policy campaigns_read on public.campaigns for select using (public.is_member(room_id));
create policy events_read on public.events for select using (
  exists (select 1 from campaigns c where c.id = events.campaign_id and public.is_member(c.room_id))
  and (visibility = 'public' or auth.uid() = any(visible_to))
);

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.rooms, public.room_members, public.campaigns, public.events to authenticated;

-- ---------- Funções (só service_role executa; o Worker passa o id já autenticado) ----------
create function public.err(code text) returns void language plpgsql as $$
begin raise exception '%', code using errcode = 'P0001'; end $$;

create function public.append_event(
  p_campaign uuid, p_type text, p_actor text, p_payload jsonb,
  p_visibility text default 'public', p_visible_to uuid[] default '{}',
  p_idem text default null, p_expected bigint default null
) returns public.events language plpgsql security definer set search_path = public as $$
declare c public.campaigns; e public.events;
begin
  select * into c from campaigns where id = p_campaign for update;
  if not found then perform err('not_found'); end if;
  if p_idem is not null then
    select * into e from events where campaign_id = p_campaign and idempotency_key = p_idem;
    if found then return e; end if;
  end if;
  if p_expected is not null and p_expected <> c.state_version then perform err('version_conflict'); end if;
  insert into events (campaign_id, seq, type, actor_ref, payload, visibility, visible_to, idempotency_key)
  values (p_campaign, c.state_version + 1, p_type, p_actor, p_payload, p_visibility, p_visible_to, p_idem)
  returning * into e;
  update campaigns set state_version = c.state_version + 1 where id = p_campaign;
  return e;
end $$;

create function public.create_room(p_user uuid, p_name text, p_max int default 4) returns json
language plpgsql security definer set search_path = public as $$
declare r public.rooms; code text; i int := 0;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if char_length(trim(p_name)) not between 1 and 60 or p_max not between 2 and 4 then perform err('invalid_input'); end if;
  if (select count(*) from rooms where owner_id = p_user and created_at > now() - interval '1 hour') >= 5 then perform err('rate_limited'); end if;
  loop
    code := (select string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    begin
      insert into rooms (owner_id, name, invite_code, max_players) values (p_user, trim(p_name), code, p_max) returning * into r;
      exit;
    exception when unique_violation then
      i := i + 1; if i > 10 then perform err('internal'); end if;
    end;
  end loop;
  insert into room_members (room_id, user_id, role) values (r.id, p_user, 'owner');
  return json_build_object('room_id', r.id, 'invite_code', r.invite_code);
end $$;

create function public.join_room(p_user uuid, p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare r public.rooms;
begin
  select * into r from rooms where invite_code = upper(trim(p_code)) and status = 'lobby' and code_expires_at > now() for update;
  if not found then perform err('not_found'); end if;
  if exists (select 1 from room_members where room_id = r.id and user_id = p_user) then perform err('duplicate'); end if;
  if (select count(*) from room_members where room_id = r.id) >= r.max_players then perform err('room_full'); end if;
  insert into room_members (room_id, user_id, role) values (r.id, p_user, 'player');
  return json_build_object('room_id', r.id, 'role', 'player');
end $$;

create function public.create_campaign(p_user uuid, p_room uuid, p_title text, p_mode text, p_idem text default null) returns json
language plpgsql security definer set search_path = public as $$
declare r public.rooms; c public.campaigns;
begin
  select * into r from rooms where id = p_room for update;
  if not found or not exists (select 1 from room_members where room_id = p_room and user_id = p_user) then perform err('not_found'); end if;
  if r.owner_id <> p_user then perform err('forbidden'); end if;
  select * into c from campaigns where room_id = p_room;
  if found then
    -- repetição da mesma intenção devolve a campanha existente (idempotência); intenção diferente é duplicata
    if p_idem is not null and exists (select 1 from events where campaign_id = c.id and idempotency_key = p_idem) then
      return json_build_object('campaign_id', c.id, 'state_version', c.state_version);
    end if;
    perform err('duplicate');
  end if;
  if p_mode not in ('simple','advanced') or char_length(trim(p_title)) not between 1 and 80 then perform err('invalid_input'); end if;
  if (select count(*) from room_members where room_id = p_room) < 2 then perform err('rule_violation'); end if;
  insert into campaigns (room_id, title, mode) values (p_room, trim(p_title), p_mode) returning * into c;
  perform append_event(c.id, 'campaign.created', p_user::text, json_build_object('title', c.title, 'mode', c.mode)::jsonb, 'public', '{}', p_idem, null);
  update rooms set status = 'active' where id = p_room;
  select * into c from campaigns where id = c.id;
  return json_build_object('campaign_id', c.id, 'state_version', c.state_version);
end $$;

create function public.get_state(p_user uuid, p_campaign uuid, p_since bigint default 0) returns json
language plpgsql security definer set search_path = public as $$
declare c public.campaigns; ev json;
begin
  select * into c from campaigns where id = p_campaign;
  if not found or not exists (select 1 from room_members where room_id = c.room_id and user_id = p_user) then perform err('not_found'); end if;
  select coalesce(json_agg(x order by x.seq), '[]'::json) into ev from (
    select seq, type, actor_ref, payload, created_at from events
    where campaign_id = p_campaign and seq > p_since and (visibility = 'public' or p_user = any(visible_to))
    order by seq limit 200) x;
  return json_build_object('mode', 'delta', 'version', c.state_version, 'events', ev);
end $$;

revoke all on function public.append_event, public.create_room, public.join_room, public.create_campaign, public.get_state, public.err from public, anon, authenticated;
grant execute on function public.append_event, public.create_room, public.join_room, public.create_campaign, public.get_state, public.err to service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.room_members, public.rooms, public.campaigns;
  end if;
end $$;
