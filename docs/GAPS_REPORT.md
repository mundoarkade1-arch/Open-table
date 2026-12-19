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
