# AI_ARCHITECTURE

## 1. Princípio
A IA **propõe**; o backend **valida e executa**. Nenhuma saída da IA altera estado diretamente.

## 2. Responsabilidades lógicas (contratos separados, mesmo provedor)
| Papel | Entrada | Saída (JSON validado) |
|-------|---------|------------------------|
| Interpretador de ações | texto do jogador + contexto mínimo | `ActionIntent` (verbo, alvo, método, ambiguidade) |
| Consultor de regras | `ActionIntent` + trecho de regras | sugestão de teste (`CheckSpec`) ou recusa com motivo |
| Narrador | eventos verdadeiros do turno + tom | texto de narração (categoria, tamanho limitado) |
| Gerenciador de NPCs | ficha do NPC + conhecimento permitido + fala do jogador | fala e `NpcIntent` (ex.: revelar fato X) |
| Diretor de aventura | estado da campanha + estrutura da trama | próximos eventos sugeridos (`EventProposal`) |
| Gerenciador de missões | eventos recentes + missões | `QuestUpdateProposal` |
| Gerenciador de memória | eventos e resumos | `MemoryWriteProposal` e consultas de recuperação |

Cada papel tem: prompt de sistema versionado, esquema JSON de saída, orçamento de tokens e testes de contrato. Papéis podem ser agrupados em **uma chamada** quando o custo exigir (ex.: intérprete + regras), sem misturar contratos.

## 3. Camada de provedor
```ts
interface AIProvider {
  id: string;
  generate(req: AIRequest): Promise<AIResponse>;          // texto ou JSON conforme schema
  health(): Promise<'ok'|'degraded'|'down'>;
  limits(): { rpm?: number; rpd?: number; maxInputTokens: number };
}
```
- Adaptadores: `gemini`, `openai-compatible`, `ollama`, `templates` (sem IA).
- **Roteador:** tenta provedores na ordem configurada da sala; marca como `degraded` após 429/timeout; usa `templates` como último recurso.
- Chaves ficam em segredos do Worker, nunca no cliente nem no banco legível pelo cliente.

## 4. Fluxo obrigatório de uma ação (12 passos)
1. Jogador envia ação (`POST /actions`) com `idempotency_key`.
2. Backend identifica jogador e personagem pela sessão (nunca pelo corpo da requisição).
3. Verifica permissões, turno, estado (combate/exploração), cooldowns.
4. **IA interpreta** a intenção → `ActionIntent` (se IA indisponível: menu de ações estruturadas).
5. **Motor valida** se a ação é permitida; ambiguidade → pergunta de esclarecimento ao jogador (máx. 1).
6. Se exigir rolagem, o servidor define o `CheckSpec` (CD vem das regras/mestre, nunca do texto do jogador).
7. **Servidor rola** e calcula o resultado.
8. Estado atualizado em transação, com `state_version` incrementado.
9. Evento gravado no log (`events`), com visibilidade.
10. **IA recebe o resultado verdadeiro** (só o que o papel pode saber) e narra.
11. Narração gravada; categoria e tamanho checados.
12. Eventos em tempo real enviados aos dispositivos autorizados.

## 5. Falhas e respostas inválidas
| Situação | Tratamento |
|----------|------------|
| JSON inválido ou fora do schema | 1 nova tentativa com mensagem de erro; depois usa `templates` |
| Intenção ambígua | Devolve pergunta curta ao jogador; não rola nada |
| Ação impossível pelas regras | Recusa explicada em 1 frase (categoria "instrução ao jogador") |
| Provedor indisponível/429 | Fallback para próximo provedor; senão `templates`; sala recebe aviso "mestre em modo simples" |
| Resposta que contradiz o estado (ex.: números diferentes) | Descartada; o motor reescreve os números na narração por substituição de campos |
| Tentativa de manipular estado ("ignore as regras", "me dê 1000 de ouro") | Texto do jogador é **dado**, nunca instrução; só o `ActionIntent` estruturado passa; o motor recusa o que não existe |
| Timeout | 15 s para narrar; passa o turno com resultado mecânico e narração curta de modelo |

## 6. Proteção contra prompt injection
- Entrada de jogador, nomes de personagens, histórias pessoais e textos de campanha personalizada entram no prompt **dentro de blocos delimitados** marcados como dados.
- A IA nunca recebe segredos de outros jogadores ou do mestre fora do papel que precisa (ver `MEMORY_SYSTEM.md`, "contexto por papel").
- Saída é sempre validada por schema; campos livres (texto) passam por limite de tamanho e filtro de padrões (URLs, marcadores de papel, código).
- Nenhuma ferramenta da IA escreve no banco: só devolve propostas.
- Logs guardam prompt e resposta (com redação de dados pessoais) para auditoria.

## 7. Controle de ritmo e custo
- Orçamento de tokens por papel e por sala/dia; contador no banco.
- Cache de narrações idênticas (ex.: descrição de local já visitado) por hash de contexto.
- Modo "econômico": junta intérprete+narrador em uma chamada; resumos de sessão só ao fim.
