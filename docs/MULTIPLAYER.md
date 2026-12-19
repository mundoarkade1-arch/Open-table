# MULTIPLAYER

## 1. Autoridade
O servidor decide. Cliente envia **intenções** com `expected_version` e `Idempotency-Key`; o servidor valida, grava em transação, incrementa `state_version` e emite o evento. Banco é a fonte confiável; realtime só avisa.

## 2. Salas
Criar → `rooms.status=lobby` → código de 6 caracteres (alfabeto sem 0/O/1/I) + QR com URL `/j/<codigo>` → entrada → personagens → dono inicia (`active`). Expiração do código: 24 h ou quando a sala enche. Máximo 4 jogadores.

## 3. Controle de personagens
- Cada personagem tem `controlled_by` (usuário). **Um** controlador por vez; PC e celular do mesmo usuário compartilham o controle.
- Interface mostra anel de cor + nome do jogador no personagem; selecionar personagem de outro jogador é bloqueado (só observar).
- O dono da sala pode reatribuir o controle se alguém sair (evento registrado).

## 4. Concorrência e duplicatas
| Problema | Solução |
|----------|---------|
| Dois comandos ao mesmo tempo | `expected_version`; o segundo recebe `409` com delta e a interface refaz |
| Toque duplo/reenvio | `Idempotency-Key` único por intenção |
| Dois jogadores movendo no mesmo quadrado | Validação no servidor na ordem de chegada; o segundo recebe `422 blocked` |
| Exploração simultânea | Ações simultâneas permitidas; servidor serializa por campanha |
| Combate | Só quem está no turno age; fora do turno, `403 not_your_turn` |
Em exploração livre, ações viram **fila** por campanha (ordem de `seq`); a IA só narra o agrupamento quando as ações forem relacionadas.

## 5. Movimento
Cliente mostra previsão local imediata (interpolação), servidor confirma com `move.applied`; se negar, o cliente volta suave para a posição oficial. Rota calculada no servidor (A* na grade), limite de casas por turno (tático) ou por comando (exploração).

## 6. Desconexão e reconexão
- Presença via canal Realtime com `last_seen_at` a cada 15 s; "ausente" após 30 s; "desconectado" após 2 min.
- Personagem de jogador desconectado fica **protegido** (não sofre dano) fora de combate; em combate, o turno é pulado após 60 s (configurável) e o personagem assume ação "Esquivar".
- Reconexão: cliente envia `last_seen_version`; recebe delta ou snapshot; reassina canais; reaplica comandos pendentes com a mesma `Idempotency-Key`.
- O dono pode "pausar" a sessão.

## 7. Versões
`campaigns.state_version` cresce a cada evento. Cliente guarda o último `seq` visto. Versões de schema de eventos (`schema_version`) permitem clientes antigos receberem erro amigável ("atualize o app").

## 8. Permissões
| Ação | Dono da sala | Jogador | Observador (P2) |
|------|--------------|---------|-----------------|
| Iniciar/encerrar campanha | sim | não | não |
| Controlar seu personagem | sim | sim | não |
| Mover/interagir | sim | só o seu | não |
| Configurar IA | sim | não | não |
| Expulsar | sim | não | não |
