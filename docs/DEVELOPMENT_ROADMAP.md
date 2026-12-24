# DEVELOPMENT_ROADMAP

> **Atualização 2026-12-19:** as Fases 1 a 7 foram implementadas de uma vez e testadas em simulação (ver `CURRENT_STATUS.md` e `TEST_PLAN.md`, seção "Situação dos testes"). Os `PHASE<N>_PROMPT.md` foram removidos por não serem mais necessários. Este arquivo fica como plano original.

Regra: **não avançar de fase enquanto os critérios de conclusão da atual não forem atendidos.** Cada fase entrega um zip e atualiza `CURRENT_STATUS.md`.

## Mudança recomendada em relação à divisão de referência
Adiantar para a **Fase 1** o *contrato de eventos* (`events`, `seq`, `expected_version`, `Idempotency-Key`) e um **esqueleto do motor de regras** (RNG com seed + 1 teste). Motivo: autenticação, salas e sincronização dependem do formato dos eventos; descobrir isso só na Fase 3 custa retrabalho. Também mover **medição de CPU do Worker** (10 ms) para a Fase 1, porque define se o plano gratuito basta.

## Visão geral
| Fase | Objetivo | Depende de |
|------|----------|-----------|
| 0 | Especificação | — |
| 1 | Fundação, autenticação, salas, contrato de eventos, esqueleto do motor | 0 |
| 2 | Personagens e motor de regras completo | 1 |
| 3 | Mapa 2D, movimento e sincronização | 1, 2 |
| 4 | IA, narrativa e modo sem IA | 2, 3 |
| 5 | Memória, campanhas e NPCs | 4 |
| 6 | Áudio e experiência de uso | 4 |
| 7 | Integração, testes e auditoria | 1–6 |

## Fase 1: fundação
- **Escopo:** monorepo (`apps/web`, `apps/api`, `packages/rules-engine`, `supabase/`), CI, PWA base, Supabase Auth, tabelas de `profiles/rooms/room_members/campaigns/events`, RLS e testes de RLS, criar/entrar na sala com código e QR, tela de sala de espera, contrato de eventos, RNG com seed, medição de CPU.
- **Arquivos:** ver `PHASE1_PROMPT.md`.
- **Conclusão:** T-02 (parcial), T-13 passando; RLS testada; nenhuma chave no bundle; CPU p95 do endpoint de sala medida e registrada.
- **Riscos:** R-02, R-03, R-13.

## Fase 2: personagens e motor
- **Escopo:** dados de regra em JSON, criação visual em camadas (com assets provisórios), validação no servidor, rolagens, testes, dano, vida, inventário, condições, modos simplificado/avançado, ficha no celular.
- **Conclusão:** T-01, T-05, T-06, T-07; cobertura ≥ 90% do motor.
- **Riscos:** R-08, R-11.

## Fase 3: mapa e sincronização
- **Escopo:** Phaser, mapas Tiled, câmera, colisão, rotas, fog of war, controle compartilhado, reconexão, combate simplificado e tático.
- **Conclusão:** T-03, T-04, T-10, T-14; metas de `PERFORMANCE.md` medidas.
- **Riscos:** R-07, R-12, R-14.

## Fase 4: IA e narrativa
- **Escopo:** `AIProvider`, roteador, 7 papéis (contratos), fluxo de 12 passos, categorias de resposta, templates sem IA, proteção contra injection.
- **Conclusão:** T-12, T-15, T-16, T-17.
- **Riscos:** R-01, R-05, R-06.

## Fase 5: memória, campanhas, NPCs
- **Escopo:** camadas de memória, resumos, snapshots, blueprint, 3 aventuras, missões, NPCs, exportação.
- **Conclusão:** T-08, T-09, T-18, T-19.
- **Riscos:** R-04, R-06.

## Fase 6: áudio e UX
- **Escopo:** Web Speech, reproduzir narração, polimento visual, acessibilidade, onboarding.
- **Conclusão:** T-11; auditoria de acessibilidade básica.

## Fase 7: integração e auditoria
- **Escopo:** E2E completo, carga, segurança, revisão de custos e limites, documentação final, preparação de implantação.
- **Conclusão:** T-01 a T-20 verdes; zero P0 aberto; `RISKS.md` atualizado.

## Prompt de execução de cada fase seguinte
Cada fase termina com o arquivo `docs/PHASE<N+1>_PROMPT.md`, no mesmo formato de `PHASE1_PROMPT.md` (autocontido).
