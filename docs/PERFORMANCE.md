# PERFORMANCE

Metas **propostas** (a validar na Fase 1 com medição real). Nenhuma é promessa sem o método de medição ao lado.

| Área | Meta | Método de medição |
|------|------|-------------------|
| Carregamento inicial (tela de login/ficha) | LCP ≤ 2,5 s em 4G simulado, Android intermediário | Lighthouse CI com throttling, a cada PR |
| Peso inicial | ≤ 200 KB de JS comprimido na rota inicial (sem Phaser) | Relatório de bundle no CI |
| Mesa (Phaser) | Carregamento sob demanda (code splitting); pronta ≤ 6 s no PC com cache frio | Teste Playwright com cronômetro |
| Confirmação de movimento | p95 ≤ 300 ms do clique à confirmação do servidor (mesma região) | Timestamps de cliente e servidor; teste com 4 clientes simulados |
| Propagação para outros dispositivos | p95 ≤ 500 ms | Sonda: cliente A envia, cliente B marca a chegada |
| Resposta da interface | Entrada → feedback visual ≤ 100 ms | Performance API no navegador |
| Taxa de quadros | PC 60 fps; celulares intermediários ≥ 30 fps | Perfil de frames em dispositivos reais |
| Recuperação após desconexão | ≤ 3 s para delta, ≤ 6 s para snapshot | Teste que derruba a rede e mede |
| Narração da IA | p95 ≤ 8 s; indicador "o mestre está pensando" aparece em ≤ 500 ms | Métricas do Worker e do cliente |
| Memória do cliente | ≤ 250 MB no celular com mapa 100×100 | Chrome DevTools / perfil em aparelho |

## Táticas
Code splitting (Phaser só na mesa), atlas de sprites em WebP, carregamento de assets por mapa, cache do service worker, **deltas** em vez de estado completo, agrupar eventos (debounce de movimento a 10 Hz), nada de polling (realtime), cache de narrações repetidas, compactar eventos antigos.

## Orçamento do plano gratuito (ver `TECH_STACK.md`)
Workers: 100 mil requisições/dia. Com 4 jogadores a ~1 requisição por 5 s, uma sessão de 3 h usa ≈ 8 mil requisições; cabem ~10 sessões/dia. Medir de verdade na Fase 3 e ajustar a taxa de movimento.
