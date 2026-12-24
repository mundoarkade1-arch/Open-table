// CPU do motor em Node (piso, não prova do runtime do Workers): mover, atacar, visão filtrada, serialização do estado.
import { apply, viewFor, currentRef } from "../../../packages/rules-engine/src/index";
import { Sim, U, cid } from "../../../packages/rules-engine/src/testkit";

function bench(name: string, fn: () => void, n = 1500) {
  for (let i = 0; i < 200; i++) fn(); const t: number[] = [];
  for (let i = 0; i < n; i++) { const c0 = process.cpuUsage(); fn(); const c = process.cpuUsage(c0); t.push((c.user + c.system) / 1000); }
  t.sort((a, b) => a - b); const p = (q: number) => t[Math.floor(t.length * q)].toFixed(3); console.log(`${name.padEnd(34)} p50=${p(0.5)} ms  p95=${p(0.95)} ms  p99=${p(0.99)} ms`);
}
const s = new Sim("ruinas", "bench"); s.setup(["guardiao", "arcanista", "andarilho"]);
const a = cid(U.a); bench("mover (A* + fog + visão)", () => apply(s.s, { t: "move", char: a, to: { x: 14, y: 12 } }, U.a));
bench("visão filtrada (viewFor)", () => viewFor(s.s, U.b));
bench("serializar estado (JSON)", () => JSON.stringify(s.s));
const c = new Sim("ruinas", "bench2"); c.setup(["guardiao", "arcanista", "andarilho"]); c.walk(U.a, { x: 14, y: 8 });
const cur = currentRef(c.s)!; const ch = c.s.chars[cur.ref]; const foe = Object.values(c.s.enemies).find((e) => e.active)!;
if (cur.kind === "char") bench("ataque em combate (+turnos inimigos)", () => { try { apply(c.s, { t: "attack", char: ch.id, target: foe.id }, ch.owner); } catch { /* fora de alcance: mede a validação */ } });
