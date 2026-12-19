# PRODUCT_REQUIREMENTS

Prioridade: **P0** (MVP obrigatório), **P1** (MVP desejável), **P2** (depois). Cada RF aponta para o teste em `TEST_PLAN.md`.

## Requisitos funcionais
| ID | Requisito | Prio | Teste |
|----|-----------|------|-------|
| RF-01 | Criar conta e entrar (e-mail/senha ou link mágico) | P0 | T-13 |
| RF-02 | Criar sala; gerar código de convite e QR Code | P0 | T-02 |
| RF-03 | Entrar na sala por código/QR com 2 a 4 jogadores | P0 | T-02 |
| RF-04 | Criar personagem visualmente (camadas) e validar atributos no servidor | P0 | T-01 |
| RF-05 | Escolher modo simplificado ou avançado ao iniciar campanha | P0 | T-01, T-05 |
| RF-06 | Motor de regras determinístico (rolagens, testes, dano, vida, inventário) | P0 | T-05, T-06, T-07 |
| RF-07 | Mapa 2D de cima com câmera, zoom, colisão e interação | P0 | T-03, T-04 |
| RF-08 | Mover personagem pelo mapa a partir do PC ou do celular, sem conflito | P0 | T-03, T-04 |
| RF-09 | Fog of war por personagem, com descobertas compartilhadas | P1 | T-08 |
| RF-10 | Combate simplificado por turnos | P0 | T-05 |
| RF-11 | Combate tático no mapa | P1 | T-05 |
| RF-12 | Ficha no celular: atributos, inventário, habilidades, missões, histórico | P0 | T-01, T-07 |
| RF-13 | Mestre de IA narra e interpreta ações (fluxo de 12 passos) | P0 | T-15, T-16, T-17 |
| RF-14 | Narração em texto sempre disponível; voz quando houver suporte; reproduzir de novo | P1 | T-11 |
| RF-15 | Jogo continua sem IA (regras, mapa, fichas, narração por modelos fixos) | P0 | T-12 |
| RF-16 | NPCs com ficha própria, memória e conhecimento limitado | P1 | T-08 |
| RF-17 | Missões com estados definidos e efeitos das ações dos jogadores | P1 | T-09 |
| RF-18 | Memória em camadas; retomar campanha após dias/semanas | P0 | T-09 |
| RF-19 | Reconexão e recuperação de estado | P0 | T-10, T-14 |
| RF-20 | Três origens de campanha: pronta, criada pela IA, personalizada | P1 | T-09 |
| RF-21 | Exportar/importar campanha (backup) | P1 | T-09 |
| RF-22 | PWA instalável | P1 | T-14 |

## Requisitos não funcionais
| ID | Requisito | Meta/forma de medir |
|----|-----------|---------------------|
| RNF-01 | Servidor é a autoridade; cliente nunca decide permissão ou resultado | Testes de segurança (T-13) |
| RNF-02 | Nenhum segredo no frontend | Varredura de bundle no CI |
| RNF-03 | Privacidade em 5 níveis, sem vazamento por API, evento ou IA | T-08 |
| RNF-04 | Custo mensal obrigatório zero em dev/teste | Revisão de `TECH_STACK.md` |
| RNF-05 | Desempenho | Ver `PERFORMANCE.md` |
| RNF-06 | Acessibilidade básica (contraste, alvo de toque ≥ 44 px, leitura de tela nos menus) | Auditoria Lighthouse |
| RNF-07 | Português do Brasil, textos externalizados | Revisão |
| RNF-08 | Rastreabilidade: todo resultado mecânico reproduzível pelo log de eventos | T-06 |
| RNF-09 | Troca de provedor de IA sem alterar o jogo | Teste de contrato do adaptador |

## Fora do escopo do MVP
Apps nativos, mais de 4 jogadores, imagens por IA por personagem, marketplace, voz do jogador para o mestre.
