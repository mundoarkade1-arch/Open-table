# CAMPAIGN_SYSTEM

## 1. Estrutura (`campaigns.blueprint`, JSON versionado)
```json
{
  "schema_version": 1,
  "premise": "…", "tone": "mistério", "world": { "regions": [], "factions": [] },
  "main_story": { "acts": [ { "id": "a1", "goal": "…", "locations": [], "events": [] } ] },
  "locations": [], "npcs": [], "enemies": [], "mysteries": [ { "id": "m1", "truth": "…", "clues": [ { "id": "c1", "where": "…", "reveals": "…" } ] } ],
  "quests": [ { "id": "q1", "title": "…", "state": "available", "objectives": [], "unlocks": [], "fail_conditions": [] } ],
  "events": [ { "id": "ev1", "trigger": { "type": "enter_area", "area": "…" }, "effects": [] } ],
  "consequences": [], "endings": [ { "id": "end1", "condition": "…" } ]
}
```
A IA **improvisa dentro da estrutura**: pode criar cenas e falas, mas não remove atos, não revela `truth` fora das pistas, não cria itens com valor mecânico (itens vêm do catálogo).

## 2. Três origens
| Origem | Como funciona |
|--------|---------------|
| Pronta | JSON em `content/campaigns/*.json`, revisado por humanos |
| Criada pela IA | A IA gera um `blueprint` a partir de tom e tema; o servidor **valida contra o schema**, completa lacunas com padrões e mostra um resumo para o dono aprovar antes de começar |
| Personalizada | O usuário descreve a campanha; o fluxo é o mesmo da IA, mas o texto do usuário tem prioridade sobre o gerador (dentro dos limites de conteúdo) |

## 3. Aventuras prontas do MVP (apenas estrutura; texto completo na Fase 5)
1. **A Última Barca** — mistério em um porto: desaparecimentos, facções rivais, deduções.
2. **Ruínas de Vale Cinzento** — exploração de masmorra com fog of war, armadilhas e chefe.
3. **O Festival das Máscaras** — intriga social em cidade; NPCs com segredos; poucos combates.
Propostas diferentes em ritmo (investigação, exploração, social), para cobrir todas as partes do sistema.

## 4. Missões
Estados: `available → accepted → in_progress → completed | failed`, e `blocked` (pré-requisito não cumprido). Transições são **funções do servidor**, nunca da IA.
| De | Para | Condição |
|----|------|----------|
| available | accepted | jogador aceita ou NPC entrega |
| accepted | in_progress | primeiro objetivo iniciado |
| in_progress | completed | todos os objetivos obrigatórios `done` |
| in_progress | failed | condição de falha do blueprint |
| blocked | available | pré-requisitos satisfeitos |
**Como ações alteram missões:** cada evento passa por um avaliador que testa gatilhos do blueprint (`enter_area`, `talk_to`, `item_acquired`, `npc_dead`, `check_passed`) e cria o evento `quest.updated`. A IA pode **propor** atualizações (`QuestUpdateProposal`) para ações fora dos gatilhos; o servidor só aceita se casar com um gatilho ou com regra aprovada.

## 5. Encerramento
Final escolhido por condições do blueprint (`endings`), registrado como evento; campanha vai para `archived` e pode ser exportada.
