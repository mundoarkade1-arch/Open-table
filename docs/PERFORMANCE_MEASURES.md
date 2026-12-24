# PERFORMANCE_MEASURES

Medido em 2026-12-19 com `npm run measure` (Node 22, rede simulada = 0). **Isto é piso de CPU, não prova do runtime do Workers.**

| Operação | p50 | p95 | p99 |
|---|---|---|---|
| Handler `POST /v1/rooms` (Worker) | 0,04 ms | 0,11 ms | 0,67 ms |
| Motor: mover (A* + fog + visão + clone do estado) | 0,17 ms | 0,31 ms | 0,39 ms |
| Visão filtrada de um jogador | 0,10 ms | 0,18 ms | 0,26 ms |
| Motor: ataque em combate (inclui turnos inimigos) | 0,09 ms | 0,11 ms | 0,15 ms |

- **Limite do plano gratuito:** 10 ms de CPU por requisição. Um comando faz: validar token (rede), `load_game` (rede), motor (~0,3 ms), `commit_game` (rede). A CPU de JavaScript estimada fica **bem abaixo** do limite; a espera por rede não conta como CPU.
- **Não medido:** CPU real no `workerd`/Cloudflare (inclui TLS e parse de JSON), latência clique→confirmação, propagação por Realtime, LCP em 4G, quadros por segundo do mapa em celular. Todas dependem de implantação e aparelhos reais.
- **Tamanho:** site ≈ 128 KB comprimido (meta ≤ 200 KB). Worker empacotado ≈ 123 KB (36 KB comprimido), verificado com `wrangler deploy --dry-run`.
