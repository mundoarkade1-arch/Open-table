# RISKS

Probabilidade (P) e Impacto (I): A alta · M média · B baixa.

| ID | Risco | P | I | Mitigação | Dono |
|----|-------|---|---|-----------|------|
| R-01 | Cota gratuita de IA muda ou esgota durante a sessão | A | A | Adaptador com fallback, modo sem IA, orçamento por sala, Ollama opcional | IA |
| R-02 | CPU de 10 ms por requisição no Workers Free não basta para o motor + validações | M | A | Motor leve, medir na Fase 1, plano pago de US$ 5/mês como saída | Backend |
| R-03 | Projeto Supabase pausa após 1 semana de inatividade | A | M | Exportação de campanha, aviso ao usuário, ping periódico como paliativo | Infra |
| R-04 | Sem backup automático no Free; perda de dados | M | A | Exportação, snapshots exportáveis, documentação de restauração | Infra |
| R-05 | Vazamento de segredos entre jogadores/IA | M | A | Filtro por visibilidade no servidor, contexto por papel, teste T-08 em todo PR | Segurança |
| R-06 | Incoerência narrativa em campanhas longas | A | M | Memória em camadas, validação de fatos, resumos regenerados | IA |
| R-07 | Sincronização de movimento com atraso/conflito | M | M | `expected_version`, interpolação, deltas, medição de latência | Multiplayer |
| R-08 | Licenças de assets incompatíveis | M | M | `ASSETS_LICENSES.md`, só pacotes CC0/CC-BY revisados | Arte |
| R-09 | Web Speech indisponível ou ruim em iOS/pt-BR | M | B | Detectar suporte, texto sempre disponível; TTS por Worker como P2 | UX |
| R-10 | Escopo grande (7 fases) e sessões de IA com contexto limitado | A | M | Documentação como memória, `CURRENT_STATUS.md`, fases com critérios de saída, entregas em zip | Gestão |
| R-11 | Semelhança indevida com sistemas comerciais | B | M | Nomes e textos originais, revisão de conteúdo | Design |
| R-12 | PWA no iPhone (limitações de notificações, armazenamento, áudio) | M | M | Testar cedo em iOS; não depender de notificações push | UX |
| R-13 | Abuso (spam de salas, injeção, custo) | M | M | Rate limit, login obrigatório, orçamento de IA | Segurança |
| R-14 | Realtime: limite de conexões (200) e mensagens | B | M | Agrupar eventos, medir; alternativa com Durable Objects | Multiplayer |
| R-15 | Dados pessoais em texto livre | M | M | Aviso, exclusão de campanha/conta | Privacidade |
| R-16 | Formatos das APIs de IA escritos sem chave real; podem estar errados | A | M | Jogo independe da IA; testar com uma chave e ajustar `apps/api/src/ai.ts` | IA |
| R-17 | Interface nunca exercitada em navegador/aparelho real | A | A | Primeiro teste manual no PC + 2 celulares; relatar bugs | UX |
| R-18 | Balanceamento sem playtest | A | M | Ajustar `ENEMY_TEMPLATES`, XP e itens depois das primeiras partidas | Design |
