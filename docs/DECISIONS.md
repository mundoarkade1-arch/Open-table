# DECISIONS

Status possíveis: **APROVADA** (definida pelo proprietário) · **RECOMENDADA** (sugestão técnica) · **PENDENTE** (precisa do proprietário) · **NÃO VERIFICADA** (depende de confirmação externa).

> Em 2026-12-19 o proprietário autorizou avançar com o projeto inteiro sem esperar aprovação a cada passo. As decisões **RECOMENDADAS** abaixo seguem como base de trabalho, **continuam revisáveis**, e nada aqui foi trocado em silêncio.

## Aprovadas
| ID | Decisão | Origem |
|----|---------|--------|
| A1 | Um único repositório (`mundoarkade1-arch/Open-table`) para docs e código | Proprietário |
| A2 | Primeira versão é PWA responsivo, sem apps nativos separados | Prompt da Fase 0 |
| A3 | O motor de regras é determinístico e independente da IA; o servidor é a autoridade | Prompt da Fase 0 |
| A4 | O jogo funciona sem IA | Prompt da Fase 0 |
| A5 | Entrega por zip; o proprietário sobe no GitHub | Proprietário |
| A6 | Dois modos de regras: simplificado e avançado | Prompt da Fase 0 |

## Recomendadas

### R1. Mecânica central do sistema de regras
1. **Proposta:** teste = d20 + modificador contra uma dificuldade. Modo simplificado com 4 atributos (Corpo, Mente, Agilidade, Presença); modo avançado com 6 atributos, resistências e condições. Nomes e textos originais.
2. **Justificativa:** d20 é familiar e fácil de explicar; poucos atributos aceleram o modo simplificado.
3. **Impacto na jogabilidade:** resultados com variação alta, bom para drama; iniciantes aprendem em minutos.
4. **Complexidade de implementação:** baixa para o núcleo; média para condições e resistências do modo avançado.
5. **Possíveis problemas:** semelhança excessiva com sistemas comerciais, se copiarmos nomes ou tabelas.
6. **Recomendação:** adotar d20. Alternativas avaliadas: 2d6 (curva mais previsível, menos heroico) e pool de d6 (mais cálculo na tela). Detalhes em `GAME_RULES.md`.

### R2. Representação visual dos personagens
1. **Proposta:** sprites em **camadas** (corpo, cabelo, roupa, armadura, arma, acessório) sobre assets pré-produzidos de licença livre.
2. **Justificativa:** custo zero recorrente, desempenho previsível, expansão por pacote de camadas.
3. **Impacto:** personalização visual rica sem gerar imagem por personagem.
4. **Complexidade:** média (compor camadas e manter alinhamento entre animações).
5. **Possíveis problemas:** licenças de assets (**NÃO VERIFICADA** até a Etapa 2); estilo visual inconsistente entre pacotes.
6. **Recomendação:** camadas com pacote único de estilo. Alternativas: sprite pronto por personagem (pouca personalização) e imagem por IA (custo e inconsistência).

### R3. Camada de IA
1. **Proposta:** interface única `AIProvider` com adaptadores intercambiáveis (provedor com cota gratuita, API comercial, Ollama local) e modo "sem IA".
2. **Justificativa:** evita dependência de fornecedor e atende a regra de que o jogo continua sem IA.
3. **Impacto:** o mestre pode degradar de forma controlada (narração por modelos de texto fixos).
4. **Complexidade:** média.
5. **Possíveis problemas:** respostas diferem por provedor; cota gratuita pode acabar no meio da sessão.
6. **Recomendação:** adotar a camada. **Provedor padrão do MVP: PENDENTE** (depende da pesquisa de cotas na Etapa 2).

### R4. Combate híbrido
1. **Proposta:** dois modos sobre o mesmo motor: simplificado (turnos e dados, sem grade) e tático (movimento no mapa).
2. **Justificativa:** nem todo combate precisa de grade; evita sessões lentas.
3. **Impacto:** ritmo mais flexível.
4. **Complexidade:** média-alta, pelo código do modo tático.
5. **Possíveis problemas:** manter dois fluxos consistentes.
6. **Recomendação:** o simplificado primeiro; o tático depois, mas com o motor desenhado para os dois desde o início.

### R5. Stack
1. **Proposta:** React, TypeScript, Vite, Phaser 3, Cloudflare Pages e Workers, Supabase (Auth, Postgres, Realtime, Storage), Web Speech API.
2. **Justificativa:** ecossistema com plano gratuito e boa documentação.
3. **Impacto:** custo inicial zero, se os limites se confirmarem.
4. **Complexidade:** média.
5. **Possíveis problemas:** limites do Realtime e do plano gratuito do banco; pausa de projetos inativos (**NÃO VERIFICADA**).
6. **Recomendação (atualizada após a pesquisa em `TECH_STACK.md`):** manter a stack com 3 ressalvas: motor de regras leve (Workers Free dá 10 ms de CPU por requisição), plano de exportação (projeto Free pausa após 1 semana inativo e não tem backup automático) e IA sempre opcional. Alternativa para a sala em tempo real: Durable Object por sala (ver `MULTIPLAYER.md`).

### R6. Idioma
Interface em português do Brasil, textos preparados para tradução futura.

### R7. Contrato de eventos e esqueleto do motor na Fase 1
Adiantar `events`/`seq`/`expected_version`/`Idempotency-Key` e RNG com seed para a Fase 1 (ver `DEVELOPMENT_ROADMAP.md`). Evita retrabalho na Fase 3.

### R8. Tempo real
Começar com Supabase Realtime e autoridade nos Workers; migrar para Durable Object por sala se a concorrência ou a cota exigir. Mesma interface de eventos nos dois casos.

### R9. Memória sem vetores no MVP
Busca textual do Postgres no lugar de embeddings (menor custo e complexidade); embeddings ficam como P2.

### R10 (Fase 1). Regras de sala no banco
Criar/entrar na sala, campanha e eventos são **funções SQL** executadas só pelo Worker (service role); o cliente só lê, via RLS. Motivo: atomicidade, testes sem conta externa. Custo: lógica fora do TypeScript.

### R11 (Fase 1). Autenticação no Worker
O Worker confirma o token chamando o Supabase (`/auth/v1/user`) em vez de verificar JWT localmente (funciona com qualquer tipo de assinatura). Trocar por verificação local se a latência incomodar.

### R12 (Fase 1). Regras de produto assumidas
Campanha exige ao menos 2 jogadores na sala; uma campanha por sala; código de convite vale 24 h; 5 salas por hora por usuário. Revisáveis.

### R13 (Fases 2–5). Estado do jogo em documento versionado
O estado dinâmico (personagens, mapa, combate, missões) fica em `game_state` (jsonb) + log `events`, gravados juntos por `commit_game` com versão esperada. **Desvio de `DATABASE.md`**, que previa tabelas separadas para personagens, inventário, entidades etc. Motivo: o motor é puro (estado → estado), o servidor filtra por jogador antes de responder, e um documento único torna a gravação atômica e o replay simples. Custo: consultas SQL por personagem/inventário ficam menos naturais; nenhum cliente lê `game_state` direto.

### R14. Mapa em Canvas 2D, não Phaser
O mapa (câmera, zoom, fog, personagens em camadas) é desenhado em Canvas 2D. **Desvio de R5.** Motivo: mantém o bundle em ≈128 KB (meta ≤ 200 KB) e evita 1 MB de dependência para uma grade 2D. Reavaliar Phaser se entrarem animações de sprites reais. Personagens são **camadas desenhadas por código** (corpo, cabelo, roupa, acessório), assets provisórios sem arquivos de terceiros.

### R15. Comando unificado
Ações de jogo usam `POST /v1/campaigns/{id}/commands` com `{cmd:{t:...}}` em vez de um endpoint por ação (`API_CONTRACTS.md`, seção "Implementado"). O servidor aceita uma lista fechada de comandos; `check` só nasce da IA no servidor.

### R16. Campanha "criada pela IA" e "personalizada"
A IA **reescreve só o texto** (título, premissa, nomes, falas, missões, finais) sobre uma das 3 estruturas validadas; ids, gatilhos, números e mapa não mudam (`reskin` + `validateBlueprint`). Estruturas totalmente novas geradas por IA ficam para depois (mapa por IA é arriscado).

### R17. Escopo reduzido de mecânicas (a revisar com playtest)
Fog de guerra é **do grupo** (sem descoberta privada por personagem); combate simplificado usa **uma distância compartilhada** (3 faixas); descanso longo só avança o dia quando todos descansam; jogador desconectado não é "protegido" automaticamente (o dono pode pular o turno).

### R18. Narração da IA com travas
A narração da IA só é aceita se: não passar do limite da categoria; não conter números que não estejam nos fatos do turno; não conter links, código ou marcações; não repetir as últimas narrações. Caso contrário vale o modelo fixo. A IA nunca recebe segredos (testado).

### R19. Exportação
Qualquer membro exporta **sua visão filtrada**. O dono pode baixar o **backup completo** (`?full=1`), que contém spoilers. **Não há importação** ainda.

## Pendentes
| ID | Pergunta | Por que importa | Se adiar |
|----|----------|-----------------|----------|
| P1 | Nome do produto (o repositório se chama "Open-table") | Identidade visual, domínio, textos | Usamos "Open Table" como nome de trabalho |
| P2 | Provedor de IA padrão do MVP | Define custo e qualidade da narração | Fica o modo sem IA e o adaptador genérico |
| P3 | Estilo visual (pixel art, ilustrado, outro) | Define assets e licenças | Não bloqueia a especificação; bloqueia a Fase 3 |

## Não verificadas
Lista completa e prazos em `GAPS_REPORT.md`. Os limites do Supabase Free e do Workers Free foram lidos em fontes oficiais em 2026-12-19 (ver `TECH_STACK.md`); Pages, Ollama, Web Speech, licenças de assets e cota real de IA continuam NÃO VERIFICADOS.
