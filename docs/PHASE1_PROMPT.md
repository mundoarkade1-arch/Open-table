# PROMPT DA FASE 1 — FUNDAÇÃO (cole inteiro numa nova sessão)

Você é um engenheiro sênior de software. Use a skill **ponytail**: a menor mudança que resolve por completo, sem funcionalidade extra; termine com 1 ou 2 linhas dizendo o que foi pulado e o risco.

## Contexto
Projeto: RPG de mesa digital multiplayer com mestre de IA (PWA). Repositório: `mundoarkade1-arch/Open-table`. Toda a especificação está em `docs/`. O proprietário recebe os arquivos em **zip** e sobe no GitHub; você não tem acesso de escrita ao repositório. Idioma da interface e das respostas: português do Brasil.

## Antes de escrever código, leia só estes arquivos
1. `docs/CURRENT_STATUS.md`
2. `docs/DECISIONS.md`
3. `docs/TECH_STACK.md`
4. `docs/DATABASE.md` (tabelas `profiles`, `rooms`, `room_members`, `campaigns`, `events`)
5. `docs/API_CONTRACTS.md` (rotas 1, 2, 3, 14; envelope de eventos)
6. `docs/MULTIPLAYER.md` e `docs/SECURITY.md`
7. `docs/TEST_PLAN.md` (T-02, T-13)
Não releia o resto.

## Objetivo
Entregar uma fundação executável: login, criar/entrar em sala por código e QR, sala de espera em tempo real, contrato de eventos e esqueleto do motor de regras. **Sem mapa, sem personagens, sem IA.**

## Implementar
1. Monorepo (npm workspaces): `apps/web` (React + TypeScript + Vite, PWA básico), `apps/api` (Cloudflare Worker), `packages/rules-engine` (RNG com seed + 1 função de rolagem + testes), `supabase/migrations`.
2. Supabase Auth (e-mail/senha ou link mágico) no web; Worker valida o JWT em toda rota.
3. Migrações: `profiles`, `rooms`, `room_members`, `campaigns`, `events` (campos de `DATABASE.md`), RLS completa e **testes de RLS**.
4. Rotas: `POST /v1/rooms`, `POST /v1/rooms/join`, `POST /v1/campaigns`, `GET /v1/campaigns/{id}/state?since=`. Erros no formato padrão; `Idempotency-Key`; `expected_version`.
5. Código de convite de 6 caracteres + QR Code; expiração e rate limit básico.
6. Sala de espera: lista de membros em tempo real (Supabase Realtime) e botão "iniciar" só para o dono.
7. Tema visual base de `docs/UI_UX_SPECIFICATION.md` (cores e tipografia), telas: login, início, sala de espera.
8. Medir e registrar em `docs/PERFORMANCE_MEASURES.md` o CPU p95 de `POST /rooms` no Worker local (`wrangler dev`) ou em implantação de teste.
9. CI (GitHub Actions): lint, typecheck, testes, varredura de segredos, relatório de tamanho do bundle.
10. `.env.example` sem valores; `README.md` com passos de execução.

## Não implementar
Personagens, regras além do RNG, mapa/Phaser, IA/provedores, narração, memória, campanhas prontas, voz.

## Arquivos a criar
`package.json`, `apps/web/**`, `apps/api/**`, `packages/rules-engine/**`, `supabase/migrations/*.sql`, `supabase/tests/rls.test.*`, `.github/workflows/ci.yml`, `.env.example`, `README.md` (substituir), `docs/PERFORMANCE_MEASURES.md`. Atualizar `docs/CURRENT_STATUS.md`, `docs/CHANGELOG.md`, `docs/DECISIONS.md` (decisões novas).

## Como testar
- Testes unitários do RNG: mesma seed → mesma sequência; distribuição de d20 plausível.
- Testes de RLS: usuário A não lê/escreve campanha de B; ninguém escreve em `events` pelo cliente.
- Teste E2E (Playwright): 2 contextos entram na mesma sala por código; o 5º usuário é recusado; lista igual nos dois.
- Verificar que o bundle não contém chaves.

## Condições para entregar
- T-13 e a parte de salas do T-02 passando; RLS testada; nenhum segredo no bundle ou no repositório.
- Medição de CPU registrada, com conclusão: o plano gratuito basta? (sim/não e por quê).
- Decisões novas anotadas em `DECISIONS.md`; `CURRENT_STATUS.md` atualizado com onde parou e o próximo passo.
- Entregar **um zip** com a estrutura de pastas exata do repositório e um resumo de 10 linhas: o que foi feito, o que não foi, riscos.

## Regras
Servidor é a autoridade; nenhuma chave no frontend; não invente limites ou preços (marque NÃO VERIFICADO); não altere requisitos aprovados em silêncio; escreva a próxima fase em `docs/PHASE2_PROMPT.md` ao terminar.
