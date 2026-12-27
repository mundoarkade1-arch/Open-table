# CURRENT_STATUS

> **Leia só este arquivo para retomar.** Não releia o projeto inteiro.

**Código das Fases 1–7 escrito e testado em simulação · Atualizado:** 2026-12-19

## Retomar numa sessão nova
Enviar o zip mais recente. Ler este arquivo, `NEXT_STEPS.md`, `DECISIONS.md`. Os testes (`npm ci && npm test`) dizem se o projeto está são.

## O que existe
| Parte | Onde | Estado |
|---|---|---|
| Motor de regras (personagens, testes, combate tático e simplificado, missões, fog, visão filtrada, memória) | `packages/rules-engine` | 34 testes, incluindo 3 aventuras jogadas do início ao fim por bots |
| Banco (salas, campanhas, eventos, estado, RLS, comandos atômicos) | `supabase/migrations/0001,0002` | 13 testes em Postgres em memória |
| Worker (rotas, IA com provedores trocáveis, narração com travas, memória, exportação) | `apps/api` | 22 testes ponta a ponta contra o mesmo SQL |
| Site PWA (login, salas, QR, criação de personagem, mesa para PC, ficha para celular, voz) | `apps/web` | Compila; 4 testes de renderização; **nunca aberto em navegador real** |
| Aventuras prontas | `packages/rules-engine/src/adventures.ts` | A Última Barca, Ruínas de Vale Cinzento, O Festival das Máscaras |
| CI | `.github/workflows/ci.yml` | tipos, testes, auditoria, build, varredura de chaves e de segredos no bundle |

**74 testes verdes · tipos limpos · 0 vulnerabilidades · site ≈128 KB gz · Worker ≈36 KB gz.**

## O que NÃO foi provado (ver `GAPS_REPORT.md`)
Nada rodou em Supabase/Cloudflare/navegador/celular reais; IA nunca chamada com chave real; sem playtest; CPU real do Worker não medida; Realtime e voz não exercitados.

## Próximo passo
Banco no ar (Supabase, projeto `open-table`, testado). Falta publicar na Cloudflare (`README.md`) e fazer o primeiro teste manual (`NEXT_STEPS.md`).

## Pendências do proprietário
P1 nome · P2 provedor de IA · P3 estilo visual.
