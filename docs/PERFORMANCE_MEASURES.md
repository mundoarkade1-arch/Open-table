# PERFORMANCE_MEASURES (Fase 1)

Medido em 2026-12-19.

## CPU do Worker (`POST /v1/rooms`)
- **Método:** `npm run measure` roda o handler em Node 22 com `fetch` simulado (rede = 0), 300 chamadas de aquecimento + 3.000 medidas, `process.cpuUsage`.
- **Resultado:** p50 = 0,060 ms · p95 = 0,152 ms · p99 = 0,731 ms.
- **Limite do plano gratuito:** 10 ms de CPU por requisição (`TECH_STACK.md`).
- **Conclusão provisória:** o código do Worker usa ~1–7% do limite; a lógica pesada (sala, convite, concorrência) roda **no Postgres**, não no Worker. **Não é prova no runtime real:** o Node difere do Workers (TLS, parse de JSON e cold start entram na conta do Workers). **Pendente:** medir em `wrangler dev`/implantação de teste e registrar aqui o p95 real. Sem isso, "o plano gratuito basta?" é **provável, não confirmado**.

## Bundle do site
- JS inicial: 393 KB sem compressão, **≈114 KB gzip** (meta: ≤ 200 KB gzip, sem Phaser). CI barra acima de 200 KB.
- CSS: ≈1 KB gzip.

## Não medido ainda
LCP em 4G simulado (Lighthouse CI) e latência de realtime: exigem o site publicado e um projeto Supabase.
