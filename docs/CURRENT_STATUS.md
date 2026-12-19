# CURRENT_STATUS

> **Leia só este arquivo para retomar.** Não releia o projeto inteiro.

**Fase 1 concluída com ressalvas · Próxima: Fase 2** · Atualizado: 2026-12-19

## Como retomar numa sessão nova
1. O proprietário envia o zip mais recente do repositório.
2. A IA lê **só** este arquivo, `DECISIONS.md` e o `PHASE<N>_PROMPT.md` da fase em curso (ele lista o resto).
3. Ao parar, a IA atualiza este arquivo e entrega zip novo.

## Fases
| Fase | Situação |
|------|----------|
| 0 Especificação | Concluída (revisão estrutural; `PHASE0_FINAL_REPORT.md`) |
| 1 Fundação | **Concluída com ressalvas** (ver abaixo) |
| 2 Personagens e motor | Não iniciada — prompt em `PHASE2_PROMPT.md` |
| 3 a 7 | Não iniciadas |

## O que a Fase 1 entregou (tudo testado localmente)
- Monorepo: `apps/web` (React/Vite, PWA), `apps/api` (Worker), `packages/rules-engine` (RNG com seed + replay), `supabase/migrations/0001_foundation.sql`.
- Banco: perfis, salas, membros, campanhas, **log de eventos** (`seq`, `expected_version`, idempotência), RLS, funções `create_room`, `join_room`, `create_campaign`, `append_event`, `get_state`.
- Web: login, criar sala, entrar por código/link/QR, sala de espera em tempo real, iniciar campanha (só o dono, mínimo 2 jogadores).
- **33 testes verdes:** 6 RNG, 14 Worker (fetch simulado), 13 RLS/funções (Postgres em memória). `tsc` limpo, build do site ≈114 KB gzip, `npm audit` sem vulnerabilidades, verificador de bundle (barra chave de serviço) testado com caso positivo e negativo.

## Ressalvas (o que NÃO foi feito ou provado)
1. **Nada foi executado contra Supabase ou Cloudflare reais** (sem acesso às contas). O RLS foi testado em Postgres em memória com `auth.uid()` simulado; o comportamento do Supabase real (Auth, Realtime com RLS, `postgres_changes`) é **NÃO VERIFICADO** até o proprietário implantar (`README.md`).
2. **Sem teste E2E (Playwright)** com 2 navegadores: precisa do projeto no ar.
3. **CPU do Worker** medida só em Node (p95 0,15 ms); medição no runtime real pendente (`PERFORMANCE_MEASURES.md`).
4. Sem Lighthouse/LCP medido; sem teste do QR lido por um celular de verdade; PWA no iPhone não testado.
5. Atalhos conscientes: validação do login por chamada ao Supabase (`/auth/v1/user`), limite de 60 req/min por isolate (não global), RNG não criptográfico, código de convite com `random()` do Postgres.

## Próximo passo
Proprietário: (a) subir o zip no GitHub; (b) opcional mas recomendado, implantar conforme `README.md` e reportar erros; Fase 2: abrir sessão nova com `PHASE2_PROMPT.md`.

## Pendências do proprietário (não bloqueiam)
P1 nome do produto · P2 provedor de IA padrão · P3 estilo visual.
