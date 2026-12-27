# NEXT_STEPS — o que falta depois do código pronto

Código das Fases 1–7 está escrito e testado em simulação (`CURRENT_STATUS.md`). O que resta depende de contas, aparelhos e decisões suas.

## 1. Implantar (README.md, seção "Colocar no ar")
Banco já está no ar (projeto `open-table`, migrações 0001–0003). Falta um único projeto na Cloudflare (site + API) e o segredo `SUPABASE_SERVICE_KEY`. Cerca de 10 minutos.

## 2. Primeiro teste manual (30 min, 1 PC + 2 celulares)
1. PC: criar conta, criar sala, escolher "A Última Barca", modo simplificado.
2. Celulares: abrir o QR, criar conta, entrar, criar personagem.
3. Dono: "Começar aventura". Mover personagens, falar com Bento, achar a chave, entrar no armazém, lutar.
4. Conferir: o que o celular de um jogador mostra de privado; recarregar a página no meio; desligar o Wi-Fi do celular por 1 minuto e voltar.
Anote tudo que travar ou parecer estranho; cada item vira correção.

## 3. IA (opcional)
Em `apps/api/wrangler.toml` e `wrangler secret put`: `AI_PROVIDERS`, `GEMINI_API_KEY` (ou `OPENAI_BASE_URL`/`OPENAI_API_KEY`). Se a IA responder estranho, o jogo continua com narração por modelos; ajustar `ai.ts`.

## 4. Decisões suas (ver DECISIONS.md)
P1 nome do produto · P2 provedor de IA padrão · P3 estilo visual (hoje: personagens simples desenhados por código; arte final é trabalho à parte).

## 5. Melhorias de maior valor depois do primeiro teste
Importar campanha, assets de arte, mais mapas/aventuras, descobertas privadas no fog, proteção de jogador desconectado, playtest de balanceamento, medir CPU real no Cloudflare.
