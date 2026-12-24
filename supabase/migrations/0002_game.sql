-- Fase 2–5: estado do jogo, comandos atômicos, orçamento de IA e exportação.
-- O estado dinâmico fica em um documento versionado (game_state); a história, em events. Nenhum cliente lê game_state:
-- o Worker filtra por jogador (viewFor) antes de responder.

create table public.game_state (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.game_state enable row level security;   -- sem políticas: invisível ao cliente
revoke all on public.game_state from anon, authenticated;

create table public.ai_usage (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  day date not null default current_date,
  calls int not null default 0,
  primary key (campaign_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

drop function if exists public.create_campaign(uuid, uuid, text, text, text);

create function public.room_roster(p_user uuid, p_room uuid) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from room_members where room_id = p_room and user_id = p_user and role = 'owner') then perform err('forbidden'); end if;
  return (select coalesce(json_agg(json_build_object('user_id', m.user_id, 'name', p.display_name, 'role', m.role) order by m.joined_at), '[]'::json)
          from room_members m join profiles p on p.user_id = m.user_id where m.room_id = p_room);
end $$;

create function public.start_campaign(p_user uuid, p_room uuid, p_title text, p_mode text, p_idem text, p_state jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare r public.rooms; c public.campaigns;
begin
  select * into r from rooms where id = p_room for update;
  if not found or not exists (select 1 from room_members where room_id = p_room and user_id = p_user) then perform err('not_found'); end if;
  if r.owner_id <> p_user then perform err('forbidden'); end if;
  select * into c from campaigns where room_id = p_room;
  if found then
    if p_idem is not null and exists (select 1 from events where campaign_id = c.id and idempotency_key = p_idem) then
      return json_build_object('campaign_id', c.id, 'state_version', c.state_version);
    end if;
    perform err('duplicate');
  end if;
  if p_mode not in ('simple','advanced') or char_length(trim(p_title)) not between 1 and 80 then perform err('invalid_input'); end if;
  if (select count(*) from room_members where room_id = p_room) < 2 then perform err('rule_violation'); end if;
  insert into campaigns (room_id, title, mode) values (p_room, trim(p_title), p_mode) returning * into c;
  insert into game_state (campaign_id, state) values (c.id, p_state);
  perform append_event(c.id, 'campaign.created', p_user::text, json_build_object('title', c.title, 'mode', c.mode)::jsonb, 'public', '{}', p_idem, null);
  update rooms set status = 'active' where id = p_room;
  select * into c from campaigns where id = c.id;
  return json_build_object('campaign_id', c.id, 'state_version', c.state_version);
end $$;

create function public.load_game(p_user uuid, p_campaign uuid) returns json
language plpgsql security definer set search_path = public as $$
declare c public.campaigns; g public.game_state;
begin
  select * into c from campaigns where id = p_campaign;
  if not found or not exists (select 1 from room_members where room_id = c.room_id and user_id = p_user) then perform err('not_found'); end if;
  select * into g from game_state where campaign_id = p_campaign;
  return json_build_object('version', c.state_version, 'state', g.state);
end $$;

-- Grava o novo estado e os eventos de uma vez. Só vale se ninguém mudou a campanha desde a leitura.
create function public.commit_game(p_user uuid, p_campaign uuid, p_expected bigint, p_state jsonb, p_events jsonb, p_idem text default null) returns json
language plpgsql security definer set search_path = public as $$
declare c public.campaigns; e jsonb; v bigint; first boolean := true;
begin
  select * into c from campaigns where id = p_campaign for update;
  if not found or not exists (select 1 from room_members where room_id = c.room_id and user_id = p_user) then perform err('not_found'); end if;
  if p_idem is not null and exists (select 1 from events where campaign_id = p_campaign and idempotency_key = p_idem) then
    return json_build_object('version', c.state_version, 'duplicate', true);
  end if;
  if c.state_version <> p_expected then perform err('version_conflict'); end if;
  v := c.state_version;
  update game_state set state = p_state, updated_at = now() where campaign_id = p_campaign;
  for e in select * from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) loop
    v := v + 1;
    insert into events (campaign_id, seq, type, actor_ref, payload, visibility, visible_to, idempotency_key)
    values (p_campaign, v, e->>'type', e->>'actor', coalesce(e->'payload', '{}'::jsonb), coalesce(e->>'visibility', 'public'),
            coalesce(array(select jsonb_array_elements_text(coalesce(e->'visible_to', '[]'::jsonb)))::uuid[], '{}'),
            case when first then p_idem else null end);
    first := false;
  end loop;
  -- comando sem eventos (ex.: só estado) ainda precisa avançar a versão
  if v = c.state_version then
    v := v + 1;
    insert into events (campaign_id, seq, type, actor_ref, payload, visibility, idempotency_key) values (p_campaign, v, 'state.touched', p_user::text, '{}', 'gm_only', p_idem);
  end if;
  update campaigns set state_version = v where id = p_campaign;
  return json_build_object('version', v, 'duplicate', false);
end $$;

create function public.events_for(p_user uuid, p_campaign uuid, p_since bigint default 0, p_limit int default 200) returns json
language plpgsql security definer set search_path = public as $$
declare c public.campaigns;
begin
  select * into c from campaigns where id = p_campaign;
  if not found or not exists (select 1 from room_members where room_id = c.room_id and user_id = p_user) then perform err('not_found'); end if;
  return json_build_object('version', c.state_version, 'events', (select coalesce(json_agg(x order by x.seq), '[]'::json) from (
    select seq, type, actor_ref, payload, created_at from events
    where campaign_id = p_campaign and seq > p_since and (visibility = 'public' or p_user = any(visible_to))
    order by seq limit least(p_limit, 500)) x));
end $$;

create function public.ai_take(p_campaign uuid, p_limit int) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into ai_usage (campaign_id, day, calls) values (p_campaign, current_date, 0) on conflict do nothing;
  update ai_usage set calls = calls + 1 where campaign_id = p_campaign and day = current_date and calls < p_limit returning calls into n;
  return n is not null;
end $$;

create function public.export_game(p_user uuid, p_campaign uuid) returns json
language plpgsql security definer set search_path = public as $$
declare c public.campaigns;
begin
  select * into c from campaigns where id = p_campaign;
  if not found or not exists (select 1 from rooms where id = c.room_id and owner_id = p_user) then perform err('not_found'); end if;
  return json_build_object('campaign', row_to_json(c), 'state', (select state from game_state where campaign_id = p_campaign),
    'events', (select coalesce(json_agg(row_to_json(x) order by x.seq), '[]'::json) from (select seq, type, actor_ref, payload, visibility, created_at from events where campaign_id = p_campaign order by seq limit 5000) x));
end $$;

revoke all on function public.room_roster, public.start_campaign, public.load_game, public.commit_game, public.events_for, public.ai_take, public.export_game from public, anon, authenticated;
grant execute on function public.room_roster, public.start_campaign, public.load_game, public.commit_game, public.events_for, public.ai_take, public.export_game to service_role;
