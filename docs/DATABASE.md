# DATABASE

Postgres (Supabase). Convenções: `id uuid pk default gen_random_uuid()`, `created_at timestamptz default now()`, nomes em snake_case, RLS ativo em **todas** as tabelas. Tipos: `jsonb` para dados de regra flexíveis; enums para estados fechados.

## Classificação
- **Persistentes (fonte da verdade):** `events`, `characters`, `inventory_items`, `campaigns`, `quests`, `secrets` etc.
- **Derivados (reconstruíveis):** `session_summaries`, `campaign_chronicle`, snapshots, índices de busca.
- **Temporários:** presença online, cursores, rascunhos (ficam no canal Realtime ou em memória, **não** no banco).

## Entidades
| Tabela | Objetivo | Campos principais | Relações | Restrições / índices |
|--------|----------|-------------------|----------|----------------------|
| `profiles` | Perfil do usuário | `user_id` (fk auth.users, pk), `display_name`, `avatar` | — | `display_name` 2–30 chars |
| `rooms` | Sala/mesa | `id`, `owner_id`, `invite_code`, `status` (lobby/active/closed), `ai_config` jsonb, `max_players` ≤ 4 | `owner_id→profiles` | `invite_code` único; idx `(status)` |
| `room_members` | Participantes | `room_id`, `user_id`, `role` (owner/player), `joined_at`, `last_seen_at` | rooms, profiles | pk `(room_id,user_id)` |
| `campaigns` | Campanha | `id`, `room_id`, `title`, `origin` (prebuilt/ai/custom), `mode` (simple/advanced), `tone`, `premise`, `blueprint` jsonb, `state_version` int, `world_seed` | rooms | 1 campanha ativa por sala |
| `sessions` | Sessões de jogo | `id`, `campaign_id`, `started_at`, `ended_at`, `number` | campaigns | unique `(campaign_id,number)` |
| `species`, `classes` | Dados de regra | `id`, `name`, `data` jsonb, `version` | — | somente leitura para clientes |
| `abilities` | Habilidades/poderes | `id`, `class_id?`, `name`, `cost`, `data` jsonb | classes | — |
| `items` | Catálogo de itens | `id`, `name`, `kind`, `data` jsonb, `value_cp` | — | leitura pública |
| `characters` | Ficha | `id`, `campaign_id`, `owner_id`, `name`, `species_id`, `class_id`, `level`, `xp`, `attrs` jsonb, `hp`, `hp_max`, `resource`, `appearance` jsonb, `backstory`, `status` | campaigns, profiles | unique `(campaign_id,owner_id)`; CHECK `0≤hp≤hp_max`; idx `(campaign_id)` |
| `character_abilities` | Habilidades conhecidas | `character_id`, `ability_id` | — | pk composta |
| `inventory_items` | Inventário | `id`, `character_id`, `item_id`, `qty`, `equipped`, `slot` | characters, items | CHECK `qty>=0` |
| `currency` | Dinheiro | `character_id`, `copper` bigint | characters | CHECK `copper>=0` |
| `maps` | Mapa | `id`, `campaign_id`, `name`, `width`, `height`, `tileset`, `layers` jsonb | campaigns | — |
| `map_objects` | Elementos do mapa | `id`, `map_id`, `kind`, `x`, `y`, `props` jsonb, `visibility` | maps | idx `(map_id,x,y)` |
| `entities` | Posição de personagens/NPCs/inimigos | `id`, `map_id`, `ref_type`, `ref_id`, `x`, `y`, `facing`, `controlled_by` | maps | unique `(ref_type,ref_id)` |
| `fog_discovered` | Fog of war | `map_id`, `owner_scope` (`party` ou `character:<id>`), `bitmap` bytea | maps | pk composta |
| `npcs` | Ficha de NPC | `id`, `campaign_id`, `name`, `identity` jsonb, `personality`, `goals`, `public_info`, `status`, `location` | campaigns | — |
| `enemies` | Inimigos (modelos e instâncias) | `id`, `campaign_id`, `template`, `hp`, `stats` jsonb | campaigns | — |
| `factions`, `relations` | Facções e relações | `from_type`,`from_id`,`to_type`,`to_id`,`value`,`label` | — | idx por `from` |
| `quests` | Missões | `id`, `campaign_id`, `title`, `state` enum, `public_text`, `gm_text` | campaigns | CHECK transições válidas via função |
| `objectives` | Objetivos | `id`, `quest_id`, `text`, `done`, `visible` | quests | — |
| `secrets` | Segredos | `id`, `campaign_id`, `text`, `visibility`, `known_by` uuid[], `reveal_condition` jsonb | campaigns | **sem** política de leitura para clientes além de `known_by` |
| `events` | **Log de eventos** | `id`, `campaign_id`, `seq` bigint, `type`, `actor_ref`, `payload` jsonb, `visibility`, `visible_to` uuid[], `idempotency_key` | campaigns | unique `(campaign_id,seq)`; unique `(campaign_id,idempotency_key)`; idx `(campaign_id,seq desc)` |
| `rolls` | Rolagens | `id`, `event_id`, `spec`, `seed`, `counter`, `dice` int[], `total` | events | — |
| `combats` / `turns` | Combate | `combats(id,campaign_id,mode,round,active)`, `turns(combat_id,order,ref,done)` | campaigns | — |
| `narrations` | Narrações | `id`, `event_id`, `category`, `text`, `provider`, `tokens` | events | idx `(event_id)` |
| `npc_memories` | Memória de NPC | `npc_id`, `fact`, `source_event_id`, `weight` | npcs | busca textual |
| `world_facts` | Fatos do mundo | `id`, `campaign_id`, `subject`, `text`, `visibility` | campaigns | gin tsvector |
| `session_summaries` / `campaign_chronicle` | Resumos | `session_id`/`campaign_id`, `text`, `level` | — | derivados |
| `snapshots` | Snapshots de estado | `campaign_id`, `seq`, `state` jsonb | campaigns | idx `(campaign_id,seq desc)` |
| `ai_usage` | Consumo de IA | `room_id`, `day`, `provider`, `calls`, `tokens` | rooms | unique `(room_id,day,provider)` |
| `settings` | Configurações | `scope`, `scope_id`, `data` jsonb | — | — |
| `audit_log` | Segurança | `user_id`, `action`, `meta` | — | somente escrita pelo servidor |

## Diagrama ER (Mermaid)
```mermaid
erDiagram
  PROFILES ||--o{ ROOM_MEMBERS : participa
  ROOMS ||--o{ ROOM_MEMBERS : tem
  ROOMS ||--o| CAMPAIGNS : executa
  CAMPAIGNS ||--o{ SESSIONS : divide
  CAMPAIGNS ||--o{ CHARACTERS : contem
  PROFILES ||--o{ CHARACTERS : possui
  CHARACTERS ||--o{ INVENTORY_ITEMS : carrega
  ITEMS ||--o{ INVENTORY_ITEMS : define
  CHARACTERS ||--|| CURRENCY : tem
  CLASSES ||--o{ CHARACTERS : classifica
  SPECIES ||--o{ CHARACTERS : classifica
  CAMPAIGNS ||--o{ MAPS : possui
  MAPS ||--o{ MAP_OBJECTS : contem
  MAPS ||--o{ ENTITIES : posiciona
  MAPS ||--o{ FOG_DISCOVERED : revela
  CAMPAIGNS ||--o{ NPCS : possui
  NPCS ||--o{ NPC_MEMORIES : lembra
  CAMPAIGNS ||--o{ QUESTS : tem
  QUESTS ||--o{ OBJECTIVES : tem
  CAMPAIGNS ||--o{ SECRETS : guarda
  CAMPAIGNS ||--o{ EVENTS : registra
  EVENTS ||--o{ ROLLS : gera
  EVENTS ||--o{ NARRATIONS : narra
  CAMPAIGNS ||--o{ COMBATS : tem
  COMBATS ||--o{ TURNS : ordena
  CAMPAIGNS ||--o{ SNAPSHOTS : salva
  CAMPAIGNS ||--o{ SESSION_SUMMARIES : resume
  ROOMS ||--o{ AI_USAGE : consome
```

## Regras de acesso (RLS, resumo; detalhe em `SECURITY.md`)
- Leitura: só membro da sala da campanha. Cliente **nunca escreve** diretamente em `characters.hp`, `inventory_items`, `events`, `rolls`: escrita via Workers com chave de serviço.
- `events`: política exige `visibility='public'` **ou** `auth.uid() = any(visible_to)`. `gm_only` nunca é legível por cliente.
- `secrets`, `npc_memories`, `world_facts` com `gm_only`/`npc`: sem política de leitura para clientes.
- `characters`: o dono lê tudo; os outros veem uma **view** `characters_public` (nome, aparência, nível, estado), sem inventário nem ficha privada.
- Isolamento entre campanhas: toda política inclui `campaign_id in (campanhas das salas do usuário)`.

## Dimensionamento (limite de 500 MB, TECH_STACK)
Evento médio ≈ 0,5 KB; 100 mil eventos ≈ 50 MB; narrações ≈ 0,5 KB cada. Estratégia: arquivar eventos antigos e exportar campanhas encerradas.


---

# Implementado (migrações `0001_foundation.sql` e `0002_game.sql`)
Tabelas: `profiles`, `rooms`, `room_members`, `campaigns`, `events`, `game_state`, `ai_usage`. Funções (só `service_role`): `create_room`, `join_room`, `start_campaign`, `append_event`, `commit_game`, `load_game`, `events_for`, `get_state`, `room_roster`, `ai_take`, `export_game`. RLS: clientes **só leem** `profiles`, `rooms`, `room_members`, `campaigns` e `events` (filtrado por visibilidade); `game_state` e `ai_usage` não têm política (invisíveis). **Desvio:** personagens, inventário, mapa, NPCs, missões e segredos vivem dentro de `game_state` (ver `DECISIONS.md`, R13), não em tabelas próprias. Não existem `snapshots`/`session_summaries` separados: o estado é o próprio snapshot e a crônica fica em `game_state`.
