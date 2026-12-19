# PRODUCT_VISION

## Visão
Plataforma de RPG de mesa digital multiplayer em que uma IA conduz a campanha como mestre, mas **um motor de regras independente** decide todos os resultados mecânicos (dados, dano, vida, inventário, movimento). A IA narra; o servidor manda.

## Problema
- Jogar RPG de mesa exige um mestre disponível e preparado, o que é a maior barreira de entrada.
- Chatbots que "contam histórias" esquecem o passado, inventam resultados e não têm regras confiáveis.

## Proposta
Mesa 2D compartilhada no computador, ficha e controles no celular de cada jogador, mestre de IA com memória persistente, e jogo que **continua funcionando sem IA** (regras, mapa, fichas, campanhas).

## Público
- Grupos de 2 a 4 amigos que querem jogar sem mestre humano.
- Iniciantes (modo simplificado) e jogadores experientes (modo avançado).
- Idioma inicial: português do Brasil.

## Princípios
1. **Servidor é a autoridade.** O cliente nunca decide permissão nem resultado.
2. **A IA não altera números.** Ela pede operações; o backend valida e executa.
3. **Funciona sem IA.** A IA é camada opcional, nunca dependência do jogo.
4. **Segredos não vazam.** Cinco níveis de informação (pública, privada de jogador, privada do mestre, conhecimento de NPC, desconhecida).
5. **Custo mínimo.** Sem mensalidade obrigatória; sem promessa de IA gratuita ilimitada.
6. **Sem dependência de um único fornecedor**, em especial para a IA.
7. **Memória em camadas**, não histórico bruto de conversa.

## Escopo da primeira versão (MVP)
Dentro:
- PWA responsivo (PC, Android, iPhone/iPad).
- Salas com código de convite e QR Code, 2 a 4 jogadores.
- Criação visual de personagem, dois modos de regras.
- Mapa 2D de cima, movimentação, fog of war básico.
- Combate híbrido (simplificado por turnos e tático no mapa).
- Mestre de IA com narração em texto e voz (Web Speech API quando suportada).
- Memória persistente da campanha.
- 3 aventuras prontas (estrutura definida, não escritas por completo na Fase 0).

Fora (por enquanto):
- Apps nativos separados.
- Geração de imagem por IA para cada personagem.
- Mais de 4 jogadores por sala.
- Marketplace, monetização, moderação em escala.

## Critérios de sucesso
- Campanha interrompida e retomada semanas depois sem perder continuidade.
- Nenhuma informação privada aparece na tela de outro jogador (teste automatizado).
- Partida completa jogável com a IA desligada.
- Resultado de dado e dano idêntico em todos os dispositivos e reproduzível a partir do log de eventos.
- Custo mensal obrigatório: **zero** no uso de desenvolvimento e teste (a validar na Etapa 2).

## Riscos principais (detalhe em `RISKS.md`)
- Cota gratuita de IA insuficiente para sessões longas.
- Coerência narrativa da IA em campanhas longas.
- Sincronização em tempo real e limites dos planos gratuitos.
- Escopo grande para a equipe e para as sessões de IA.
