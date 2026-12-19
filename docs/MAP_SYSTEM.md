# MAP_SYSTEM

## 1. Representação
- **Grade** de quadrados de 32 px (lógica) por mapa; tamanho típico 40×30 a 100×100.
- **Camadas** (Tiled-compatível, JSON): `ground`, `decor`, `collision`, `objects`, `roof/occlusion`, `lighting`.
- **Coordenadas:** inteiras `(x, y)` com origem no canto superior esquerdo; renderização em Phaser converte para pixels.
- **Fonte:** mapas em JSON versionado (`maps.layers`) importáveis de Tiled; mapas gerados pela IA são só **descrições estruturadas** (salas, ligações, objetos) que o motor transforma em grade por modelos pré-feitos — a IA não desenha tiles.

## 2. Câmera e interação
Zoom 0,5×–2× (roda do mouse, pinça); arrastar para mover; clique/toque em personagem seleciona; clique em destino mostra rota; clique em objeto abre menu de interação (examinar, abrir, falar). No PC: mesa completa; no celular: mini-mapa opcional, mas a ficha é o foco.

## 3. Colisão e rotas
Camada `collision` booleana + objetos bloqueantes; A* em 4 direções (8 em tático, opcional). Servidor é a autoridade de rota e de limite de casas.

## 4. Fog of war
| Aspecto | Solução |
|---------|---------|
| Não explorado | Preto total; o cliente **não recebe** os tiles (servidor só envia áreas descobertas) |
| Explorado | Bitmap por `owner_scope` (`party` e `character:<id>`), escurecido |
| Visão atual | Raio de visão (padrão 6; Silvano +2 no escuro) com linha de visão (Bresenham sobre `collision`) |
| Compartilhamento | Descobertas do grupo somam em `party`; descobertas "privadas" (ex.: porta secreta) ficam em `character:<id>` até serem compartilhadas |
| Segredos do mapa | `map_objects.visibility='hidden'`; revelados por teste ou evento; o servidor omite o objeto das respostas |
| Controle de privacidade | Resposta de mapa é filtrada no servidor pelo que o usuário pode ver |

## 5. Iluminação
Camada simples: áreas escuras reduzem visão; tochas dão luz em raio. Implementada como máscara no Phaser; efeito é cosmético, as regras usam só o raio de visão.

## 6. Combate híbrido
- **Simplificado:** sem grade; três faixas de distância; mesma resolução de ataque/dano.
- **Tático:** a mesma grade do mapa; movimento por casas; alcance em casas; cobertura por `collision/half`.
- O motor define o modo por encontro (`combats.mode`); o cliente só renderiza.

## 7. Assets
| Tipo | Formato | Organização |
|------|---------|-------------|
| Tilesets | PNG atlas + JSON | `public/assets/tilesets/<nome>/` |
| Personagens (camadas) | Sprite sheets por camada (corpo, cabelo, roupa, armadura, arma, acessório) alinhados na mesma grade de animação | `public/assets/characters/<camada>/` |
| NPCs e inimigos | Sprite sheet único ou camadas | `public/assets/npcs/`, `/enemies/` |
| Objetos e efeitos | Atlas | `public/assets/objects/`, `/fx/` |
Regras: atlas com **WebP/PNG otimizado**, carregamento sob demanda por mapa, nomes padronizados, e `ASSETS_LICENSES.md` obrigatório com origem e licença de cada pacote. Sem custo recorrente.
