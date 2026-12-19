# GAME_RULES

Sistema próprio ("Sistema Mesa Aberta"). Inspirado em conceitos tradicionais (d20, atributos, classes) com nomes, tabelas e textos originais. Decisões estão em `DECISIONS.md` (R1). Estas são **propostas** até aprovação.

## 1. Dados e testes
- **Teste:** `d20 + modificador + bônus` contra uma **Dificuldade (CD)**. Resultado ≥ CD é sucesso.
- **Crítico:** 20 natural = sucesso com efeito extra; 1 natural = falha com complicação. No modo simplificado, só em ataques.
- **Vantagem/desvantagem:** rolar 2d20, usar o maior/menor.
- **Escala de CD:** 8 trivial · 11 fácil · 14 médio · 17 difícil · 20 muito difícil · 23 quase impossível.
- **Todas as rolagens são do servidor.** O cliente só pede "rolar"; o servidor gera, registra e devolve.

## 2. Atributos
| Modo avançado (6) | Modo simplificado (4) |
|---|---|
| Força, Destreza, Vigor, Intelecto, Percepção, Carisma | Corpo, Agilidade, Mente, Presença |
- Valores de criação: distribuição por pontos (modo avançado: 27 pontos, mínimo 8, máximo 15 antes de bônus raciais; simplificado: 4 valores fixos 3/2/1/0 distribuídos livremente).
- **Modificador (avançado):** `floor((valor − 10) / 2)`. No simplificado, o próprio valor (0 a 3) é o modificador.
- Mapeamento para migração de modo: Corpo=Força/Vigor, Agilidade=Destreza, Mente=Intelecto/Percepção, Presença=Carisma.

## 3. Características derivadas
| Derivada | Fórmula |
|---|---|
| Vida máxima | `dado_de_vida_da_classe + mod_Vigor` no nível 1; por nível: `média_do_dado + mod_Vigor` |
| Defesa | `10 + mod_Destreza + bônus_armadura + bônus_escudo` (simplificado: `10 + Agilidade + armadura`) |
| Iniciativa | `d20 + mod_Destreza` |
| Deslocamento | 6 casas (tático); 4 casas com armadura pesada |
| Bônus de proficiência | +2 (níveis 1–4), +3 (5–8), +4 (9–10) |
| Recurso (Fôlego/Mana) | definido pela classe, ver §5 |

## 4. Raças/espécies (4 iniciais, originais)
| Espécie | Bônus | Traço |
|---|---|---|
| Humano | +1 em dois atributos à escolha | Versátil: 1 perícia extra |
| Silvano | +2 Destreza, +1 Percepção | Visão em penumbra (raio de visão +2 em áreas escuras) |
| Montanhês | +2 Vigor, +1 Força | Resistência a veneno (vantagem) |
| Brumoso | +2 Intelecto, +1 Carisma | Passo curto: 1 vez por descanso, move 3 casas sem provocar |

## 5. Classes (4 iniciais)
| Classe | Papel | Dado de vida | Recurso | Habilidade inicial |
|---|---|---|---|---|
| Guardião | Defesa e linha de frente | d10 | Fôlego | Postura firme: +2 Defesa até o próximo turno |
| Lâmina | Dano e furtividade | d8 | Fôlego | Golpe preciso: +1d6 de dano se tiver vantagem |
| Arcanista | Poder ofensivo e utilidade | d6 | Mana | 3 poderes à escolha (ver §10) |
| Andarilho | Cura e exploração | d8 | Mana | Primeiros socorros: recupera 1d6 + mod_Intelecto, 2 usos por descanso |

## 6. Perícias (modo avançado)
12 perícias, cada uma ligada a um atributo: Atletismo (For), Acrobacia (Des), Furtividade (Des), Ofícios (Int), Conhecimento (Int), Investigação (Per), Sobrevivência (Per), Intuição (Per), Persuasão (Car), Enganação (Car), Intimidação (Car), Medicina (Int). Proficiente = soma o bônus de proficiência. No simplificado, perícias são 6 "áreas" (Força bruta, Esquiva, Saber, Observar, Convencer, Resistir) com bônus fixo +2 nas duas escolhidas.

## 7. Combate
**Ordem:** iniciativa decrescente; empate favorece maior Destreza, depois sorteio do servidor.
**Turno:** 1 ação + 1 movimento + 1 ação rápida. Ações: Atacar, Poder, Usar item, Esquivar (+2 Defesa), Ajudar (vantagem a um aliado), Preparar.
**Ataque:** `d20 + mod + proficiência` vs Defesa do alvo. Acerto: dano da arma + mod. Crítico: dobra os dados de dano.
**Dano:** arma leve d6, média d8, pesada d10/2d6; poder arcano 1d8 a 3d8 conforme nível.
**Resistência:** testes de resistência `d20 + mod_atributo + proficiência (se proficiente)` contra CD do efeito (8 + proficiência + mod do conjurador).
**Combate simplificado (sem grade):** distância é abstrata em 3 faixas (corpo a corpo, perto, longe); movimento muda de faixa; mesmo cálculo de ataque e dano.
**Combate tático:** grade; distância em casas; ataque à distância tem desvantagem em corpo a corpo adjacente; cobertura +2 Defesa.

## 8. Condições (avançado; no simplificado só 4: Atordoado, Envenenado, Caído, Protegido)
Caído, Atordoado (perde a ação), Envenenado (desvantagem em ataques), Cego (desvantagem em ataques, ataques contra ele com vantagem), Amedrontado (não se aproxima da fonte), Agarrado (deslocamento 0), Protegido (+2 Defesa), Sangrando (1d4 por turno até estancar).

## 9. Morte e recuperação
- Vida 0: **Caído** e inconsciente. A cada turno rola teste de morte `d20`: ≥10 acerta; 3 acertos estabilizam; 3 erros = morte; 20 = volta com 1 de vida; 1 conta como 2 erros.
- **Modo simplificado:** vida 0 = Caído; aliado com Primeiros socorros ou fim do combate levanta o personagem com 1 de vida; morte só se a campanha estiver marcada como "perigosa".
- **Descanso curto:** recupera metade do Fôlego e 1 dado de vida. **Longo:** recupera tudo, 1 vez por dia de jogo.

## 10. Poderes
Lista inicial de 12 poderes originais (3 por classe que usa poder), cada um com custo, alcance, efeito e CD, em `data/powers.json` (Fase 2). Exemplos: **Faísca** (d8 de dano, alcance 6, custa 1 mana), **Véu de névoa** (+2 Defesa a si e a um aliado, custa 2), **Pulso curativo** (cura 1d6+mod, custa 2).

## 11. Equipamentos
Armas (leve/média/pesada, à distância), armaduras (nenhuma +0, leve +2, média +4 máx. Destreza +2, pesada +6), escudo +1, acessórios (bônus +1 a uma característica), consumíveis. Peso opcional (modo avançado: capacidade = 10 + 2×mod_Força itens).

## 12. Economia
Moedas: **cobre, prata, ouro** (100 cobre = 1 prata; 100 prata = 1 ouro). Preço de referência: poção de cura 50 prata, espada média 15 ouro. Valores e tabelas de loja em `data/items.json`.

## 13. Progressão
Níveis 1 a 10 no MVP. XP por encontro e por objetivo de missão; limiares: 0, 300, 900, 2.700, 6.500, 14.000, 23.000, 34.000, 48.000, 64.000. Cada nível: vida, ocasionalmente +1 atributo (níveis 4 e 8), novo poder/habilidade.

## 14. Motor determinístico
**Princípios:** funções puras sobre estado; aleatoriedade injetada; nenhuma chamada de rede ou de IA dentro do motor.

```ts
type Roll = { id: string; spec: string; seed: string; counter: number; dice: number[]; total: number };
interface Rng { next(spec: string): Roll }                       // seeded, log-friendly

interface RulesEngine {
  createCharacter(input: CharacterDraft, mode: RulesMode): Result<Character>;
  validateAction(state: GameState, actor: ID, action: ActionIntent): Result<ValidatedAction>;
  rollCheck(state: GameState, actor: ID, check: CheckSpec, rng: Rng): Result<CheckOutcome>;
  resolveAttack(state: GameState, attacker: ID, target: ID, weapon: ID, rng: Rng): Result<AttackOutcome>;
  applyEffects(state: GameState, effects: Effect[]): Result<GameState>;   // vida, condição, item, recurso
  startCombat(state: GameState, participants: ID[], mode: 'simple'|'tactical', rng: Rng): Result<GameState>;
  advanceTurn(state: GameState): Result<GameState>;
  grantXp(state: GameState, grants: XpGrant[]): Result<GameState>;
}
```
- **Entrada/saída:** cada função devolve `Result` com o novo estado **e** a lista de `GameEvent` produzidos; nunca altera o estado recebido.
- **Reprodutibilidade:** estado inicial + eventos + seeds reproduzem qualquer resultado (RNF-08).
- **Testes por operação:** testes de tabela (entrada fixa → saída fixa), testes de propriedade (vida nunca < 0 nem > máx.; inventário sem quantidades negativas), teste de distribuição de rolagens (qui-quadrado simples com seed fixa).

## 15. Pontos que dependem de aprovação (PENDENTE)
Cada item abaixo usa a estrutura proposta/justificativa/impacto/complexidade/problemas/recomendação resumida; detalhe completo em `DECISIONS.md` quando aprovado.
1. **d20 vs alternativas:** recomendado d20 (R1).
2. **Morte permanente no modo simplificado:** recomendado desligada por padrão.
3. **Quantidade de classes/espécies no MVP:** recomendado 4 e 4; expansão por dados (JSON), sem código.
