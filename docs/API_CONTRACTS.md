# API_CONTRACTS

Base: `https://api.<dominio>/v1` (Worker). Auth: `Authorization: Bearer <jwt Supabase>`. Corpo e resposta JSON, UTF-8.
Versionamento: prefixo `/v1`; mudanças incompatíveis → `/v2`; eventos realtime carregam `schema_version`.

## Convenções
- **Idempotência:** `POST` de ações exige header `Idempotency-Key` (uuid); repetição devolve a resposta original.
- **Concorrência:** comandos de jogo enviam `expected_version` (versão da campanha que o cliente viu). Divergência → `409 version_conflict` com o delta.
- **Erro padrão:** `{ "error": { "code": "string", "message": "pt-BR", "details": {} } }`
- **Códigos:** `400 invalid_input`, `401 unauthenticated`, `403 forbidden`, `404 not_found`, `409 version_conflict|duplicate`, `422 rule_violation`, `429 rate_limited`, `503 ai_unavailable` (jogo continua), `500 internal`.
- **Limites (rate limit):** 60 req/min por usuário; 10 ações/min por personagem; 5 criações de sala/hora.

## Endpoints
| # | Método e rota | Auth | Permissão | Resumo |
|---|---------------|------|-----------|--------|
| 1 | `POST /rooms` | sim | qualquer | Criar sala |
| 2 | `POST /rooms/join` | sim | qualquer | Entrar por código |
| 3 | `POST /campaigns` | sim | dono da sala | Criar campanha |
| 4 | `POST /characters` | sim | membro | Criar personagem |
| 5 | `PATCH /characters/{id}` | sim | dono | Atualizar campos permitidos |
| 6 | `POST /moves` | sim | dono do personagem | Movimentar |
| 7 | `POST /interactions` | sim | dono | Interagir com objeto |
| 8 | `POST /actions` | sim | dono | Enviar ação livre (IA interpreta) |
| 9 | `POST /rolls` | sim | dono | Rolar dados pedidos pelo jogo |
| 10 | `POST /combats` | sim | dono da sala ou sistema | Iniciar combate |
| 11 | `POST /combats/{id}/turn` | sim | quem está no turno | Executar turno |
| 12 | `POST /quests/{id}/transition` | sistema/dono | servidor | Atualizar missão |
| 13 | `GET /campaigns/{id}/memory?q=` | sim | membro (filtrado) | Recuperar memória visível |
| 14 | `GET /campaigns/{id}/state?since=` | sim | membro | Estado/delta para reconexão |
| 15 | `GET /narrations/{id}` | sim | membro | Texto para reproduzir de novo |

## Payloads de exemplo

**1. Criar sala** `POST /rooms`
```json
{ "name": "Mesa de sexta", "max_players": 4 }
```
`201`
```json
{ "room_id": "7b1c…", "invite_code": "K7QX4M", "qr_url": "https://app/j/K7QX4M" }
```

**2. Entrar** `POST /rooms/join` → `{ "invite_code": "K7QX4M" }` → `200 { "room_id": "7b1c…", "role": "player" }`. Erros: `404 not_found`, `409 duplicate` (já na sala), `422 rule_violation` (sala cheia).

**4. Criar personagem** `POST /characters`
```json
{ "campaign_id": "c1…", "name": "Aria", "species": "silvano", "class": "lamina",
  "attrs": { "for": 10, "des": 15, "vig": 12, "int": 10, "per": 13, "car": 8 },
  "appearance": { "body": "b2", "hair": "h4", "hair_color": "#3b2a1a", "outfit": "o1", "weapon": "w3" },
  "backstory": "…" }
```
`201` `{ "character": { "id": "ch1", "hp": 10, "hp_max": 10, "attrs": {…}, "derived": { "defense": 12 } } }`. `422 rule_violation` se a soma de pontos excede o permitido.

**6. Mover** `POST /moves`
```json
{ "character_id": "ch1", "path_target": { "x": 12, "y": 8 }, "expected_version": 431 }
```
`200`
```json
{ "event_id": "e9…", "seq": 432, "path": [[10,8],[11,8],[12,8]], "state_version": 432 }
```
`422 rule_violation` (`blocked`, `too_far`), `409 version_conflict`.

**8. Ação livre** `POST /actions`
```json
{ "character_id": "ch1", "text": "tento convencer o guarda a me deixar passar", "expected_version": 432 }
```
`202` (processamento) → resultados chegam por evento realtime; ou `200`:
```json
{ "intent": { "verb": "persuade", "target": "npc_guard" },
  "needs_roll": { "roll_id": "r5", "spec": "d20+car", "skill": "persuasao", "dc": 14 } }
```
`503 ai_unavailable` → `{ "fallback": { "menu": ["persuadir","intimidar","subornar"] } }`.

**9. Rolar** `POST /rolls` → `{ "roll_id": "r5" }` → `200`
```json
{ "roll": { "dice": [15], "modifier": 2, "total": 17, "dc": 14, "success": true },
  "event_id": "e10", "seq": 433 }
```

**10. Iniciar combate** `POST /combats` → `{ "mode": "simple", "enemies": ["en_wolf_1","en_wolf_2"] }` → `201 { "combat_id": "cb1", "order": [{"ref":"ch1","init":18},…] }`

**11. Executar turno** `POST /combats/cb1/turn`
```json
{ "actor": "ch1", "action": { "type": "attack", "target": "en_wolf_1", "weapon": "w3" }, "expected_version": 440 }
```
`200` `{ "result": { "roll": 17, "defense": 14, "hit": true, "damage": 6 }, "target_hp": 4, "event_id": "e14" }`

**13. Memória** `GET /campaigns/c1/memory?q=guarda` → `200 { "items": [ { "id": "m1", "kind": "world_fact", "text": "…", "visibility": "public" } ] }` (itens de outra visibilidade nunca aparecem).

**14. Estado/delta** `GET /campaigns/c1/state?since=431` → `200 { "mode": "delta", "events": [ … ], "version": 440 }` ou `{ "mode": "snapshot", "state": {…}, "version": 440 }` se o delta for grande.

## Eventos realtime
Canais: `room:{room_id}` (público da sala) e `user:{user_id}` (privado). Envelope:
```json
{ "schema_version": 1, "type": "move.applied", "seq": 432, "campaign_id": "c1", "payload": { … } }
```
| Tipo | Canal | Conteúdo |
|------|-------|----------|
| `move.applied` | room | personagem, caminho, versão |
| `roll.resolved` | room ou user | rolagem pública ou privada |
| `state.patch` | room/user | alteração de vida, inventário (só ao dono) |
| `narration.created` | room | id, categoria, texto |
| `combat.updated` | room | ordem, turno atual |
| `quest.updated` | room/user | estado visível |
| `presence.changed` | room | quem está online |
| `ai.degraded` | room | "mestre em modo simples" |
Regra: evento realtime **informa**; o cliente confirma o estado pelo `seq`. Evento fora de ordem → busca o delta (`/state?since=`).


---

# Implementado (Fases 1–6): contratos reais

Auth: `Authorization: Bearer <JWT Supabase>`. Erros: `{ "error": { "code", "message", "details" } }` com `400 invalid_input`, `401 unauthenticated`, `403 forbidden`, `404 not_found`, `409 duplicate|version_conflict`, `422 rule_violation|room_full`, `429 rate_limited`, `502 invalid_ai_output`, `503 ai_unavailable`. Limites por usuário e rota (por instância do Worker): 60/min geral, 90/min comandos, 10/min ações livres.

| Método e rota | Quem | O que faz |
|---|---|---|
| `GET /v1/adventures` | logado | Aventuras prontas e se há IA configurada |
| `POST /v1/rooms` `{name,max_players}` | logado | Cria sala → `{room_id, invite_code, join_url}` |
| `POST /v1/rooms/join` `{invite_code}` | logado | Entra na sala |
| `POST /v1/campaigns` `{room_id, mode, adventure, description?, base?}` + `Idempotency-Key` | dono | Inicia campanha. `adventure`: `barca`, `ruinas`, `festival`, `ai`, `custom` |
| `GET /v1/campaigns/{id}/view?since=N` | membro | `{version, view, events}`; `view` já filtrada para quem pede |
| `POST /v1/campaigns/{id}/commands` `{cmd}` + `Idempotency-Key` | membro | Executa um comando do motor |
| `POST /v1/campaigns/{id}/actions` `{character_id, text}` | dono do personagem | Ação em texto livre interpretada pela IA; `503 ai_unavailable` com `details.fallback=true` se não houver IA |
| `POST /v1/campaigns/{id}/summarize` | dono | Resumo da sessão → crônica |
| `GET /v1/campaigns/{id}/memory?q=` | membro | Busca só no que o jogador pode saber |
| `GET /v1/campaigns/{id}/export[?full=1]` | membro / dono | Visão filtrada; `full=1` só dono |

**Comandos (`cmd.t`):** `createChar`, `begin`, `move`, `interact`, `search`, `ask`, `attack`, `power`, `item`, `equip`, `dodge`, `help`, `endTurn`, `skip`, `rest`, `settings`, `share`, `end`. Exemplos:
```json
{ "cmd": { "t": "move", "char": "c_…", "to": { "x": 12, "y": 8 } } }
{ "cmd": { "t": "attack", "char": "c_…", "target": "capanga1" } }
{ "cmd": { "t": "ask", "char": "c_…", "npc": "bento", "topic": "barca" } }
```
Em combate simplificado, `move.to.x` é a **faixa de distância** desejada (0 corpo a corpo, 1 perto, 2 longe).
Erros de regra: `422` com `details.reason` (`not_yours`, `not_your_turn`, `blocked`, `too_far`, `out_of_range`, `action_used`, `no_resource`, …).
**Tempo real:** o cliente assina `UPDATE` em `campaigns` (Supabase Realtime, filtrado por RLS) e chama `view?since=` ao receber; não há envelope de eventos no canal.
