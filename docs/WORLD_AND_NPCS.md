# WORLD_AND_NPCS

## Ficha de NPC (`npcs.identity` e campos)
```json
{
  "id": "npc_guard_01",
  "identity": { "name": "Doran", "age": 41, "role": "guarda do portão", "species": "humano" },
  "appearance": { "sprite": "guard_a", "notes": "cicatriz no queixo" },
  "personality": { "traits": ["desconfiado","leal"], "voice": "frases curtas", "values": ["ordem"] },
  "goals": [ { "text": "impedir contrabando", "priority": 1 } ],
  "knowledge": [ { "fact_id": "f12", "text": "o armazém 3 recebe carga à noite", "reveal": "se persuadido (CD 14) ou subornado" } ],
  "relations": [ { "target": "npc_captain", "value": 40, "label": "superior" } ],
  "history": ["serviu 10 anos na guarda"],
  "location": { "map": "porto", "x": 12, "y": 4, "schedule": "dia: portão; noite: taverna" },
  "state": { "mood": "alerta", "alive": true },
  "quests": ["q_contrabando"],
  "public_info": ["guarda do portão do porto"],
  "secrets": ["aceita suborno em prata"],
  "reactions": { "to_threat": "chama reforços", "to_kindness": "afrouxa" }
}
```
- **Conhecimento limitado:** o contexto do NPC só inclui `knowledge`, `public_info` e `memories` dele. Fatos fora disso não entram no prompt.
- **Memória:** cada interação relevante cria linha em `npc_memories` (fato, peso, evento de origem). Atitude em relação a cada jogador é um número em `relations` atualizado por eventos (ajuda +, ameaça −).
- **Rotina:** `schedule` move o NPC conforme o tempo do jogo (avançado por eventos de descanso/viagem).

## Mundo
`world_facts`: locais, facções, regras do cenário, cada um com visibilidade. A estrutura de mundo da campanha fica em `campaigns.blueprint` (ver `CAMPAIGN_SYSTEM.md`). A IA pode **improvisar detalhes**, mas toda adição relevante vira `MemoryWriteProposal` validada pelo servidor, evitando contradições.

## Facções
`factions(id, name, goals, attitude_to_party)` + `relations` com valor e rótulo. Eventos de missão alteram a atitude.
