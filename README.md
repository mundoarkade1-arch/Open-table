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
npm test          # motor, banco/RLS, API ponta a ponta e telas (74 testes, sem conta nenhuma)
npm run measure   # CPU do handler e do motor
```

## Colocar no ar (uma vez)
Precisa de contas gratuitas no Supabase e na Cloudflare. Nenhum comando de terminal é necessário.

1. **Supabase:** crie um projeto e execute **na ordem**, no *SQL Editor*, os arquivos de `supabase/migrations/` (`0001`, `0002`, `0003`). Em *Authentication → Providers → Email*, desative **Confirm email** para testar sem depender de e-mail (reative depois).
2. **Supabase → Project Settings → API:** anote a *Project URL*, a chave **anon** (pública) e a chave **service_role** (secreta, vai só para o Worker).
3. **Worker (API) na Cloudflare:** *Workers & Pages → Create → Import a repository* → escolha este repositório. Nome `open-table-api`, *Root directory* `apps/api`, comando de deploy `npx wrangler deploy`. Depois, em *Settings → Variables and Secrets*, crie como **Secret**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY` e `ALLOWED_ORIGIN` (preencha este último no passo 5).
4. **Site na Cloudflare:** *Create → Import a repository* → mesmo repositório. Nome `open-table-web`, *Root directory* vazio (raiz). *Build command:* `npm ci && npm run build`. Em *Build variables* defina `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_API_URL` (endereço do Worker, sem barra no fim). Para publicar a pasta `apps/web/dist`, o `apps/web/wrangler.toml` já indica a pasta e o modo de página única (`/j/CODIGO` abre o app); use como comando de deploy `cd apps/web && npx wrangler deploy`.
5. Copie o endereço do site e salve em `ALLOWED_ORIGIN` do Worker (passo 3). Em **Supabase → Authentication → URL Configuration**, ponha o mesmo endereço em *Site URL*.
6. Abra o site no PC, crie a sala e entre pelo celular com o QR.

(Os nomes exatos dos menus da Cloudflare mudam com frequência; confira na tela. Estes passos **não foram executados** por quem escreveu o código.)

## Segurança em uma linha
A chave `service_role` só existe no Worker. O site usa a chave `anon` e só **lê**, filtrado por RLS. Toda escrita passa pelo Worker. O CI falha se o bundle tiver uma chave de serviço.

## IA (opcional)
O jogo funciona sem IA. Para ligar o mestre de IA, no Worker:
```bash
# apps/api/wrangler.toml → [vars]:  AI_PROVIDERS = "gemini"   (ou "gemini,openai"; ordem = prioridade)
npx wrangler secret put GEMINI_API_KEY        # Gemini
# ou compatível com OpenAI/Ollama: OPENAI_BASE_URL = "https://.../v1", e secret OPENAI_API_KEY
# AI_DAILY_CALLS = "60" limita as chamadas por campanha por dia
```
Os formatos das requisições de IA **não foram testados com chave real** (`docs/GAPS_REPORT.md`).

## Jogar
Dono da sala no PC: **Mesa (tela grande)**. Jogadores no celular: **Minha ficha**, aba **Ações** (mapa pequeno, botões e, com IA, texto livre). Toque no mapa para andar.

Próximos passos e checklist de teste: `docs/NEXT_STEPS.md`.
