# TECH_STACK

Consulta feita em **2026-12-19**. Legenda: **VERIFICADO** (documentação oficial lida), **SECUNDÁRIO** (blog/terceiros, conferir antes de depender), **NÃO VERIFICADO** (não consultado). Limites gratuitos mudam sem aviso; reconferir antes da Fase 1.

## Resumo de adequação
| Tecnologia | Papel | Adequação | Custo mínimo |
|-----------|-------|-----------|--------------|
| React + TypeScript + Vite | Interface web/PWA | Alta | R$ 0 |
| Phaser 3 | Mapa 2D | Alta | R$ 0 (licença MIT, lida em READMEs de forks; conferir no repositório oficial) |
| Supabase (Auth, Postgres, Realtime, Storage) | Banco, login, tempo real | Alta, com ressalva de pausa | R$ 0 no Free |
| Cloudflare Workers | Backend (autoridade e chamadas de IA) | Média: CPU curta no Free | R$ 0 no Free |
| Cloudflare Durable Objects | Coordenação de sala (alternativa) | Média-alta | R$ 0 no Free (só SQLite) |
| Web Speech API | Voz | Média | R$ 0 |
| Provedores de IA com cota gratuita | Mestre | Instável | R$ 0, sem garantia |
| Ollama | IA local | Média | R$ 0 (exige máquina do usuário) |

## Supabase
- **Finalidade:** Postgres com RLS, Auth, Realtime, Storage.
- **Limites do plano Free (VERIFICADO em supabase.com/pricing):** 2 projetos ativos; projetos pausam após 1 semana de inatividade; 50.000 usuários ativos/mês; 500 MB de banco; 5 GB de egress; 1 GB de arquivos; retenção de logs de 1 dia; 200 conexões simultâneas de Realtime.
- **SECUNDÁRIO:** 2 milhões de mensagens Realtime por mês e 500.000 invocações de Edge Functions (lista de terceiros no GitHub, não vista na página oficial).
- **NÃO VERIFICADO:** limite de mensagens por segundo do Realtime; backups no Free (a página indica que backups automáticos **não** estão no Free).
- **Riscos:** pausa por inatividade (campanhas "dias ou semanas depois" caem aqui); 500 MB exige descartar dados derivados; sem backup automático.
- **Mitigação:** rotina de exportação (cron externo ou botão de exportar campanha); ping periódico é paliativo, não garantia.
- **Alternativas:** Neon/Turso (só banco), D1 da Cloudflare, Postgres próprio.

## Cloudflare Workers e Durable Objects
- **Workers Free (VERIFICADO em developers.cloudflare.com):** 100.000 requisições/dia; **10 ms de CPU por invocação**; 128 MB de memória; 50 subrequisições por requisição. Esperar a rede (chamar IA, banco) **não** conta como CPU.
- **Implicação:** o motor de regras precisa ser leve (rolagens e validações cabem em poucos ms); chamadas de IA ficam por conta de I/O, não de CPU. Avaliar o Workers Paid (US$ 5/mês, VERIFICADO) se o limite apertar.
- **Durable Objects no Free (VERIFICADO):** só com SQLite; 100.000 requisições/dia; 13.000 GB-s/dia; 5 GB de armazenamento. Mensagens WebSocket cobram na proporção de 20 para 1 em requisições. Ao exceder, as operações falham até 00:00 UTC.
- **Estáticos:** requisições a assets estáticos são gratuitas e ilimitadas em Workers (VERIFICADO). **Cloudflare Pages: NÃO VERIFICADO** nesta consulta; a documentação aponta convergência para Workers com assets.
- **Alternativas:** Vercel, Netlify, Deno Deploy (NÃO VERIFICADO).

## Tempo real: decisão em aberto
Duas opções, ver `MULTIPLAYER.md`:
- **(A) Supabase Realtime** (banco + notificação no mesmo serviço) com autoridade nos Workers.
- **(B) Durable Object por sala** (ordenação natural de comandos; estado quente em memória), com Postgres só para persistência.
Recomendação: começar com (A) pela simplicidade; migrar para (B) se a concorrência de comandos ou a cota de mensagens exigir. A interface de eventos é a mesma nos dois casos.

## Provedores de IA
- **Cota gratuita é instável.** A documentação do Gemini descreve limites por modelo em RPM, TPM e RPD, vistos no AI Studio, e **não publica valores fixos**; medições de terceiros mostram variação grande entre modelos e mudanças sem aviso (SECUNDÁRIO). Um modelo chegou a ter limite diário de 20 requisições.
- **Consequência de projeto:** o jogo **não pode** depender da IA para avançar. Um turno com IA usa 1 a 2 chamadas; sessão de 3 horas pode passar de 100 chamadas.
- **Estratégia:** adaptador único `AIProvider`; ordem de fallback configurável: provedor A → provedor B → Ollama → modelos de texto fixos (modo sem IA).
- **Ollama:** NÃO VERIFICADO nesta consulta (licença, requisitos de hardware). Só serve se o usuário tiver uma máquina; não funciona a partir de celular sem servidor.
- **Provedor padrão do MVP:** PENDENTE (P2 em `DECISIONS.md`).

## Voz
- **Web Speech API (síntese):** NÃO VERIFICADO quanto à compatibilidade atual em iOS/Android e qualidade das vozes em português. Plano: detectar suporte em tempo de execução; se não houver, só texto.
- **Reproduzir de novo:** como o áudio é gerado no cliente, "reproduzir novamente" lê o texto salvo; não armazena áudio (zero custo de Storage).

## Assets visuais
- Licenças de pacotes (por exemplo, pacotes CC0/CC-BY): **NÃO VERIFICADO**. Antes de incluir qualquer pacote, registrar autor, licença e exigência de atribuição em `docs/ASSETS_LICENSES.md` (criado na Fase 3).

## Custos: o que é gratuito e o que pode gerar despesa
| Item | Gratuito? | Pode gerar custo quando |
|------|-----------|-------------------------|
| Hospedagem estática | Sim | Tráfego muito alto |
| Backend Workers | Sim até 100 mil req/dia | Mais jogadores ou polling excessivo; CPU > 10 ms |
| Banco | Sim até 500 MB | Muita memória de campanha; sem backup no Free |
| Realtime | Sim até limites | Muitas salas simultâneas |
| IA | Sem garantia | Cota esgotada → provedor pago ou Ollama |
| Voz | Sim (navegador) | — |

## Decisões derivadas (ver `DECISIONS.md`)
R5 passa de "hipótese" para **RECOMENDADA com ressalvas**: manter a stack, mas (1) motor de regras leve por causa dos 10 ms; (2) plano de exportação por causa da pausa e da falta de backup; (3) IA sempre opcional.
