// Mede CPU do handler em Node com fetch simulado (rede = 0). NÃO é o runtime do Workers: serve de piso, não de prova.
import worker from "../src/index";
const env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_ANON_KEY: "a", SUPABASE_SERVICE_KEY: "s", ALLOWED_ORIGIN: "https://app" };
globalThis.fetch = (async (u: string) => u.endsWith("/auth/v1/user") ? Response.json({ id: "11111111-1111-4111-8111-111111111111" }) : Response.json({ room_id: "r", invite_code: "ABCDEF" })) as typeof fetch;
const N = 3000, samples: number[] = [];
const mk = () => new Request("https://api/v1/rooms", { method: "POST", headers: { authorization: "Bearer t", "content-type": "application/json" }, body: JSON.stringify({ name: "Mesa", max_players: 4 }) });
for (let i = 0; i < 300; i++) await worker.fetch(mk(), env as never); // aquecimento
for (let i = 0; i < N; i++) { const c0 = process.cpuUsage(); await worker.fetch(mk(), env as never); const c = process.cpuUsage(c0); samples.push((c.user + c.system) / 1000); }
samples.sort((a, b) => a - b);
const p = (q: number) => samples[Math.floor(samples.length * q)].toFixed(3);
console.log(`POST /v1/rooms, ${N} chamadas: p50=${p(0.5)} ms, p95=${p(0.95)} ms, p99=${p(0.99)} ms de CPU`);
