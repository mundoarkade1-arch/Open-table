# UI_UX_SPECIFICATION

## 1. Identidade visual
Tema **"Mesa de taverna"**: madeira escura, pergaminho, metal envelhecido, luz de vela. Sensação de jogo de tabuleiro, não painel administrativo.
**Paleta:** fundo `#1b1410`, painel `#2a1f18`, pergaminho `#e9dcc0`, texto `#f1e6d0`, destaque ouro `#d9a441`, perigo `#b3402e`, magia `#5a7fd6`, sucesso `#5f9e5a`. Contraste mínimo AA.
**Tipografia:** títulos serifados com personalidade (ex.: uma fonte livre estilo "Cinzel"/"IM Fell"), texto de leitura serifado legível, números em fonte tabular. Licenças das fontes registradas (NÃO VERIFICADO até a escolha).
**Componentes:** botões com borda metálica e estado de pressionado; cartões de pergaminho; HUD de vida/recurso em barras; modais como "folhas" sobrepostas; dados 3D simples animados no celular.

## 2. Estrutura de telas
| Tela | Dispositivo | Conteúdo |
|------|-------------|----------|
| Entrada / login | ambos | Login e "entrar com código" |
| Início | ambos | Minhas campanhas, criar sala, entrar |
| Sala de espera | ambos | Convite (código e QR), jogadores, personagens prontos, configurações |
| Criação de personagem | celular (principal) | Passos visuais com pré-visualização |
| **Mesa principal** | PC | Mapa 2D, HUD resumido dos personagens, narração, registro, controles |
| **Ficha** | celular | Abas: Ficha · Inventário · Habilidades · Missões · Histórico · Ações |
| Combate | ambos | Ordem de turno, ações, rolagem |
| Configurações | ambos | Modo de regras, IA, voz, acessibilidade |

## 3. Mesa principal (PC)
Layout: mapa ocupa ~65% da largura; coluna direita com **Narração** (texto, botão "ouvir de novo") e **Registro** (eventos); barra inferior com retratos, vida e controle de quem está movendo cada personagem; menu superior com pausa e configurações.

## 4. Celular
Barra inferior com 5 abas; botão grande "Agir" sempre visível; rolagem de dados em tela cheia quando o jogo pede; alvos de toque ≥ 44 px; modo retrato; modo paisagem mostra ficha e mini-mapa lado a lado.

## 5. Fluxos principais
1. **Anfitrião:** Login → Criar sala → Mostrar QR → Aguardar jogadores → Escolher campanha/modo → Iniciar.
2. **Jogador:** Login → Entrar com código/QR → Criar personagem → Aguardar início → Jogar.
3. **Ação:** Escolher personagem → tocar destino/objeto ou digitar ação → rolagem (se pedida) → ver resultado e narração.
4. **Reconexão:** Abrir o app → "Voltando para a mesa…" → estado atualizado.

## 6. Estados e feedback
Vazio, carregando, offline (faixa "reconectando"), IA em modo simples (aviso discreto), erro com ação ("tentar de novo"). Nunca mostrar mensagem técnica.

## 7. Acessibilidade e PWA
Texto ampliável, alto contraste opcional, redução de movimento, rótulos para leitor de tela nos menus; PWA com ícone, tela de abertura e cache dos assets do mapa atual.

## 8. Diferenças PC × celular
O PC mostra o **público**; o celular mostra o **privado** (inventário, segredos conhecidos, histórico pessoal). Nada privado aparece no PC.
