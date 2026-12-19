# CURRENT_STATUS

> **Leia só este arquivo para retomar.** Não releia o projeto inteiro.

**Fase:** 0 (especificação) · **Etapa concluída:** 1 de 6 · **Atualizado:** 2026-12-19

## Como retomar numa sessão nova
1. O proprietário envia o zip mais recente (ou só esta pasta `docs/`).
2. A IA lê **apenas** este arquivo e o `DECISIONS.md`.
3. A IA abre outros documentos só quando a etapa seguinte depender deles (coluna "Depende de").
4. Ao parar, a IA atualiza a tabela abaixo e a seção "Ponto de parada" e entrega novo zip.

## Etapas da Fase 0
| # | Entrega | Depende de | Situação |
|---|---------|-----------|----------|
| 1 | `DECISIONS.md`, `PRODUCT_VISION.md` | — | **Concluída** |
| 2 | `TECH_STACK.md` (pesquisa em fontes oficiais) | 1 | Não iniciada |
| 3 | `PRODUCT_REQUIREMENTS`, `GAME_RULES`, `GAME_DESIGN`, `AI_ARCHITECTURE`, `AI_BEHAVIOR` | 1, 2 | Não iniciada |
| 4 | `MEMORY_SYSTEM`, `DATABASE`, `API_CONTRACTS`, `MULTIPLAYER`, `SECURITY` | 3 | Não iniciada |
| 5 | `MAP_SYSTEM`, `WORLD_AND_NPCS`, `CAMPAIGN_SYSTEM`, `UI_UX_SPECIFICATION` | 3 | Não iniciada |
| 6 | `PERFORMANCE`, `TEST_PLAN`, `DEVELOPMENT_ROADMAP`, `RISKS`, `CHANGELOG`, revisão cruzada, prompt da Fase 1 | 2–5 | Não iniciada |

## Ponto de parada
Etapa 1 pronta. Próximo passo: Etapa 2 (pesquisar limites e preços oficiais de cada tecnologia; o que não for confirmado fica **NÃO VERIFICADO**).

## Estado do repositório
GitHub: `mundoarkade1-arch/Open-table`. Escrita direta pela IA indisponível (403); entrega por zip, o proprietário sobe os arquivos.
