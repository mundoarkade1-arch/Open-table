# MEMORY_SYSTEM

## 1. Princípio
O **log de eventos** (`events`) é a verdade histórica. Estado atual é derivado dele (com snapshots). Resumos e memória de NPC são **derivados** e podem ser reconstruídos.

## 2. Camadas
| # | Camada | Conteúdo | Onde | Ciclo de vida |
|---|--------|----------|------|---------------|
| 1 | Estado atual | personagens, posições, inventário, combate, versão | tabelas de estado | atualizado por transação |
| 2 | Eventos recentes | últimos N eventos (padrão 30) | `events` | consultado direto |
| 3 | Resumo da sessão | 5 a 10 linhas | `session_summaries` | gerado ao encerrar sessão |
| 4 | Histórico da campanha | capítulos (resumo cumulativo) | `campaign_chronicle` | resume sessões antigas a cada 5 sessões |
| 5 | Memória de NPC | fatos que o NPC sabe, atitude, lembranças | `npc_memories` | atualizada quando o NPC participa de evento |
| 6 | Relações | grafo pessoa→pessoa com valor e rótulo | `relations` | alterada por eventos com efeito de relação |
| 7 | Missões | estado e objetivos | `quests`, `objectives` | transições validadas |
| 8 | Segredos | fatos ocultos com condição de revelação | `secrets` | revelados por evento |
| 9 | Fatos do mundo | locais, facções, regras do cenário | `world_facts` | editados por campanha/diretor |
| 10 | Consequências | marcos que mudam o futuro | `consequences` | criadas por eventos marcados "importante" |

## 3. Visibilidade
Todo registro de memória tem `visibility`: `public`, `player:<id>`, `gm_only`, `npc:<id>` (conhecimento exclusivo de NPC) e `unknown` (fato existe mas ninguém sabe). A recuperação filtra **no servidor**, por papel (ver §6).

## 4. Ciclo de vida
- **Criar:** só o backend grava, a partir de propostas validadas (`MemoryWriteProposal`) ou de eventos.
- **Atualizar:** versão incremental; nunca sobrescreve evento; correções viram novo evento "retcon" com motivo.
- **Resumir:** ao fim da sessão, o resumidor recebe os eventos da sessão + resumo anterior e devolve resumo estruturado (fatos novos, decisões, mudanças de relação, ganchos abertos). Resumo acima do limite de tamanho é recusado.
- **Arquivar:** eventos com mais de N sessões ficam compactados (agrupados por cena); os brutos vão para `events_archive` ou são exportados, respeitando o limite de 500 MB do plano gratuito.
- **Validar:** checagem automática de consistência (ver §7).

## 5. Recuperação para a IA (RAG simples)
1. Monta contexto por **papel** com orçamento de tokens.
2. Sempre incluídos: estado resumido da cena, últimos eventos, missões ativas, resumo da sessão atual.
3. Sob demanda: busca por palavras-chave e por entidades citadas (NPC, local, item) em `npc_memories`, `world_facts`, `consequences`; ordenação por relevância e recência.
4. Embeddings vetoriais ficam como **P2** (custo e complexidade); busca textual do Postgres (`tsvector`) basta no MVP.

## 6. Contexto por papel
| Papel | Pode receber |
|-------|--------------|
| Narrador | Eventos da cena marcados `public` + o que o personagem em foco percebeu |
| Gerenciador de NPC | Ficha do NPC, memória do NPC, `public`, `npc:<esse npc>` |
| Diretor | `public`, `gm_only`, `unknown`, consequências |
| Intérprete | Estado mínimo da cena + ficha do ator |
| Resumidor | Eventos da sessão com visibilidade preservada; gera um resumo por nível |

## 7. Evitar contradições
- Fatos "duros" (morto, local, dono do item) vêm do estado, não da memória textual.
- Antes de gravar um fato novo, consulta fatos conflitantes por entidade; conflito vira **alerta** para o Diretor resolver (evento retcon).
- Resumos são regenerados a partir dos eventos se falharem na validação.

## 8. Falha e reinicialização
- Estado = último snapshot + replay de eventos posteriores (idempotente por `event_id`).
- Snapshot a cada 50 eventos e ao fechar a sessão.
- Cliente reconectado envia `last_seen_version`; servidor devolve o delta ou o snapshot completo.
- Teste de aceitação: derrubar o Worker no meio de um turno e verificar que o estado recomposto bate com o esperado.
