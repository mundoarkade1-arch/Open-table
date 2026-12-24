# GAPS_REPORT: lacunas e pontos não verificados

## Não verificados (precisam de pesquisa ou teste)
| # | Ponto | Por que importa | Quando resolver |
|---|-------|------------------|-----------------|
| 1 | Limites de mensagens por segundo do Supabase Realtime | Define taxa de movimento | Fase 1 (medir) |
| 2 | Backups e pausa de projeto no Free (a página oficial indica sem backup automático; confirmar comportamento atual) | Perda de dados | Fase 1 |
| 3 | Cloudflare Pages vs Workers com assets | Onde hospedar o front | Fase 1 |
| 4 | Licença e requisitos do Ollama; viabilidade para jogadores comuns | IA local como fallback | Fase 4 |
| 5 | Compatibilidade da Web Speech API (síntese) em iOS/Android com português | Voz | Fase 6 (teste em aparelhos) |
| 6 | Licenças de pacotes de assets e fontes | Distribuição | Fase 2/3 |
| 7 | Provedor de IA padrão e sua cota real | Custo da narração | Antes da Fase 4 |
| 8 | Limite de 2 milhões de mensagens Realtime (fonte secundária) | Capacidade | Fase 1 |
| 9 | Licença MIT do Phaser lida em forks; confirmar no repositório oficial | Licenciamento | Fase 1 |

## Lacunas de especificação conhecidas
- Tabelas de itens, poderes e inimigos completas (apenas exemplos e fórmulas definidos); ficam em `data/*.json` na Fase 2.
- Texto das 3 aventuras prontas (só estrutura).
- Wireframes visuais (há descrição textual e paleta; o desenho vem na Fase 1/6).
- Modelo de moderação de conteúdo além do filtro básico.
- Estratégia de internacionalização além do pt-BR.
- Modelo de implantação (domínios, ambientes dev/stage/prod).

---

# Atualização após a implementação (2026-12-19)

## O que NUNCA foi executado (só simulado em testes)
| # | Ponto | Risco se falhar |
|---|-------|-----------------|
| 1 | Supabase real: Auth, RLS com `auth.uid()` verdadeiro, Realtime `postgres_changes` filtrado por RLS | Login/lista em tempo real não funcionam |
| 2 | Cloudflare real: deploy do Worker e do site (`wrangler`), CPU de 10 ms, rota `/j/CODIGO` com SPA | Configuração a ajustar no primeiro deploy |
| 3 | Provedores de IA: formatos de requisição do Gemini e "compatível com OpenAI/Ollama" escritos de memória | IA não responde até corrigir o adaptador (o jogo segue sem ela) |
| 4 | Interface em **navegador e celular reais**: só foi renderizada no servidor (HTML) e compilada; toque, arrastar, zoom, canvas, PWA e Web Speech nunca foram vistos | Bugs visuais/de uso são prováveis |
| 5 | Leitura do QR por um celular; PWA no iPhone | — |
| 6 | Playtest de balanceamento (regras, XP, dificuldade dos combates) | Lutas fáceis ou difíceis demais |

## Funcionalidades da especificação que NÃO foram implementadas
- Importar campanha; descobertas privadas de fog por personagem; proteção automática de jogador desconectado; sugestão de história por IA na criação de personagem; geração de estruturas novas de campanha pela IA; embeddings; limite de armazenamento/arquivamento de eventos; moderação de conteúdo além de filtros simples; assets artísticos de terceiros (há personagens desenhados por código).
- Armadilhas e condições além de `protegido`, `esquivando`, `ajudado`, `caído` têm dado/regra, mas poucas são aplicadas por inimigos hoje.
- Aventuras: as três têm estrutura e textos completos, mas são curtas (1 mapa cada).
