# PROMPT DA FASE 2 — PERSONAGENS E MOTOR DE REGRAS (cole inteiro numa nova sessão)

Você é um engenheiro sênior. Use a skill **ponytail** (menor mudança que resolve por completo; termine com 1–2 linhas: o que foi pulado e o risco). Idioma: português do Brasil. Entrega: **um zip** com a estrutura exata do repositório `mundoarkade1-arch/Open-table`; o proprietário sobe no GitHub (você não tem escrita).

## Leia só isto
`docs/CURRENT_STATUS.md`, `docs/DECISIONS.md`, `docs/GAME_RULES.md`, `docs/DATABASE.md` (characters, character_abilities, inventory_items, currency, species, classes, abilities, items, rolls), `docs/API_CONTRACTS.md` (rotas 4, 5, 9), `docs/TEST_PLAN.md` (T-01, T-05, T-06, T-07), `docs/UI_UX_SPECIFICATION.md` (criação de personagem, ficha) e o código existente em `packages/rules-engine`, `supabase/migrations`, `apps/api`.

## Objetivo
Personagem criável e validado no servidor, com motor de regras determinístico e ficha no celular. **Sem mapa, sem IA.**

## Implementar
1. Dados de regra em JSON versionado (`packages/rules-engine/data/`): 4 espécies, 4 classes, perícias, poderes iniciais, itens iniciais (valores de `GAME_RULES.md`; marque como "proposta" o que não tiver playtest).
2. Motor (`packages/rules-engine`): `createCharacter` (modo simples e avançado), `rollCheck`, `resolveAttack`, `applyEffects`, condições, morte/recuperação, XP/nível 1–10, derivadas (vida, defesa, iniciativa). Funções puras; RNG injetado; devolve novo estado + eventos. Testes de tabela e de propriedade (vida entre 0 e máx.; inventário sem quantidade negativa).
3. Migração `0002_characters.sql`: tabelas de personagens, inventário, moeda, rolagens, catálogo; RLS (dono lê tudo, outros veem só a view pública); funções `create_character`, `roll_check`, `apply_*` chamadas só pelo Worker, gravando **eventos** via `append_event` com `expected_version` e `Idempotency-Key`. Testes de RLS no mesmo estilo de `supabase/tests/rls.test.ts`.
4. Worker: `POST /v1/characters`, `PATCH /v1/characters/{id}` (só campos permitidos), `POST /v1/rolls`. O servidor gera a rolagem (seed por campanha + contador gravados em `rolls`); o cliente nunca envia totais.
5. Web: criação de personagem em 6 passos (espécie → classe → aparência em camadas com **assets provisórios simples**, sem pacote de terceiros → atributos → história (modelos prontos; sem IA) → revisão) e ficha com abas (Ficha, Inventário, Habilidades, Histórico). Dados 3D não são necessários: animação simples do número vindo do servidor.

## Não implementar
Mapa/Phaser, IA, memória, campanhas prontas, voz, pacotes de assets de terceiros.

## Como testar
T-01 (criar, fechar, reabrir em outro aparelho: ficha idêntica; excesso de pontos falha), T-05 (dano com seeds fixas; crítico dobra dados), T-06 (total adulterado é ignorado; replay reproduz), T-07 (inventário persiste; só o dono vê). Cobertura do motor ≥ 90%. `npm run typecheck && npm test && npm run build && npm run check:bundle` verdes.

## Condições para entregar
Testes acima passando; RLS testada; nenhum segredo no bundle; `docs/CURRENT_STATUS.md`, `CHANGELOG.md`, `DECISIONS.md` atualizados; escreva `docs/PHASE3_PROMPT.md`. Registre em `docs/GAPS_REPORT.md` o que ficou sem playtest.

## Regras
Servidor é a autoridade; nada de chave no front; não invente limites/preços (NÃO VERIFICADO); não altere requisitos aprovados em silêncio.
