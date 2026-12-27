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

## Colocar no ar (um único projeto na Cloudflare)
O site e a API rodam juntos num só Worker (`wrangler.toml` da raiz). Os valores públicos do Supabase já estão no código; falta só **uma chave secreta**.

1. **Supabase** (projeto `open-table`, já criado): em *Authentication → Providers → Email*, desative **Confirm email** para testar sem e-mail (reative depois). As migrações `0001` a `0003` já foram aplicadas; para um projeto novo, rode-as em ordem no *SQL Editor*.
2. **Cloudflare:** *Workers & Pages → Create → Import a repository* → escolha este repositório. Nome do Worker: **`open-table`** (igual ao `name` do `wrangler.toml`). *Root directory*: vazio. **Build command:** `npm ci && npm run build`. **Deploy command:** `npx wrangler deploy`.
3. Depois do primeiro deploy: Worker `open-table` → *Settings → Variables and Secrets* → **Add** → tipo **Secret** → nome `SUPABASE_SERVICE_KEY` → valor: a chave **service_role** (Supabase → Project Settings → API). Salve e faça um novo deploy (ou *Retry*).
4. Abra o endereço `https://open-table.SEU-NOME.workers.dev` no PC, crie conta, crie a sala e entre pelo celular com o QR.

(Os nomes dos menus da Cloudflare mudam com frequência; confira na tela. **Não foi executado** por quem escreveu o código.)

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
