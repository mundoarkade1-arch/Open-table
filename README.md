# Open Table

RPG de mesa digital multiplayer com mestre de IA. Um site (PWA): o **computador** mostra a mesa; cada **celular** abre o mesmo site e vira a ficha do jogador. Especificação completa em [`docs/`](docs/). Estado atual: [`docs/CURRENT_STATUS.md`](docs/CURRENT_STATUS.md).

## Estrutura
```
apps/web              site (React + Vite, PWA)
apps/api              Worker (Cloudflare): valida o login e chama o banco
packages/rules-engine motor de regras (RNG com seed) — cresce na Fase 2
supabase/migrations   banco, RLS e funções
supabase/tests        testes de RLS (Postgres em memória, sem conta nenhuma)
docs/                 especificação, decisões, prompts de cada fase
```

## Rodar os testes (não precisa de conta de nada)
```bash
npm ci
npm run typecheck
npm test          # RNG, API (fetch simulado) e RLS/funções SQL
```

## Colocar no ar (uma vez)
Precisa de contas gratuitas no Supabase e na Cloudflare. **Estes passos não foram executados por quem escreveu o código** (sem acesso às contas): confira cada um.

1. **Supabase:** crie um projeto. Em *SQL Editor*, cole e execute `supabase/migrations/0001_foundation.sql`.
2. **Supabase → Authentication → URL Configuration:** coloque a URL do site em *Site URL* e em *Redirect URLs*. Decida se quer confirmação por e-mail (Authentication → Providers → Email).
3. **Supabase → Project Settings → API:** copie *Project URL*, a chave **anon** (pública) e a chave **service_role** (secreta — só vai para o Worker).
4. **Worker:**
   ```bash
   cd apps/api
   # edite wrangler.toml: SUPABASE_URL e ALLOWED_ORIGIN (a URL do site)
   npx wrangler secret put SUPABASE_ANON_KEY
   npx wrangler secret put SUPABASE_SERVICE_KEY
   npx wrangler deploy
   ```
5. **Site:** crie `apps/web/.env.local` com `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_API_URL` (URL do Worker, sem barra no fim) e rode:
   ```bash
   npm run build && cd apps/web && npx wrangler deploy
   ```
   O `wrangler.toml` do site usa `not_found_handling = "single-page-application"` para o link `/j/CODIGO` abrir o app. (Sintaxe de assets conferida na documentação em 2026-12; reconfirme se o deploy reclamar.)
6. Abra o site no PC, crie a sala, e entre pelo celular com o QR.

## Segurança em uma linha
A chave `service_role` só existe no Worker. O site usa a chave `anon` e só **lê**, filtrado por RLS. Toda escrita passa pelo Worker. O CI falha se o bundle tiver uma chave de serviço.
