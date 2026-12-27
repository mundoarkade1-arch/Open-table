// Worker: autentica e roteia. A identidade vem SEMPRE do token; regras de sala moram no banco, regras de jogo no motor.
import { ADVENTURE_INFO, type Cmd } from "@open-table/rules-engine";
import { aiConfigured } from "./ai";
import { ApiErr, createCampaign, exportOf, freeAction, memoryOf, narrate, rpc, runCmd, summarize, viewOf, type Env } from "./play";
export type { Env } from "./play";

const STATUS: Record<string, number> = {
  invalid_input: 400, unauthenticated: 401, forbidden: 403, not_found: 404, duplicate: 409, version_conflict: 409,
  room_full: 422, rule_violation: 422, rate_limited: 429, ai_unavailable: 503, invalid_ai_output: 502,
};
const MESSAGES: Record<string, string> = {
  invalid_input: "Dados inválidos.", forbidden: "Você não pode fazer isso.", not_found: "Não encontrado.", duplicate: "Isso já existe ou você já está aí.",
  version_conflict: "O jogo mudou; atualize.", room_full: "A sala está cheia.", rule_violation: "Regra do jogo não permite isso agora (são necessários ao menos 2 jogadores).",
  rate_limited: "Muitas tentativas. Tente mais tarde.", unauthenticated: "Faça login.", internal: "Erro interno.", ai_unavailable: "A IA não está disponível.", invalid_ai_output: "Resposta da IA inválida.",
};
const cors = (env: Env) => ({ "access-control-allow-origin": env.ALLOWED_ORIGIN, vary: "origin" });
const json = (env: Env, status: number, body: unknown, extra: HeadersInit = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors(env), ...extra } });
const fail = (env: Env, code: string, status?: number, message?: string, details: Record<string, unknown> = {}, extra?: HeadersInit) =>
  json(env, status ?? STATUS[code] ?? 500, { error: { code, message: message ?? MESSAGES[code] ?? MESSAGES.internal, details } }, extra);

// shortcut: limite por isolate (best-effort, não é global). Trocar por KV/Durable Object se houver abuso.
const hits = new Map<string, { n: number; reset: number }>();
function limited(k: string, max: number): boolean {
  const now = Date.now(); const h = hits.get(k);
  if (!h || h.reset < now) { hits.set(k, { n: 1, reset: now + 60_000 }); if (hits.size > 5000) hits.clear(); return false; }
  return ++h.n > max;
}

// shortcut: valida o token perguntando ao Supabase (+1 chamada de rede, sem CPU). Trocar por JWKS local se a latência incomodar.
async function authUser(req: Request, env: Env): Promise<string | null> {
  const m = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? ""); if (!m) return null;
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { authorization: `Bearer ${m[1]}`, apikey: env.SUPABASE_ANON_KEY } });
  if (!r.ok) return null; const u = (await r.json()) as { id?: string }; return typeof u.id === "string" ? u.id : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
const CMD_TYPES = new Set(["createChar", "begin", "move", "interact", "search", "ask", "attack", "power", "item", "equip", "dodge", "help", "endTurn", "skip", "rest", "settings", "share", "end"]); // "check" só nasce da IA, no servidor
const ROUTE = /^\/v1\/(adventures|rooms|rooms\/join|campaigns|campaigns\/[^/]+\/(view|commands|actions|summarize|memory|export))$/;

export default {
  async fetch(req: Request, env0: Env, ctx?: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    // site e API no mesmo endereço: sem ALLOWED_ORIGIN, usa a origem da própria requisição
    const env: Env = { ...env0, ALLOWED_ORIGIN: env0.ALLOWED_ORIGIN || new URL(req.url).origin };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors(env), "access-control-allow-headers": "authorization, content-type, idempotency-key", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-max-age": "86400" } });
    const url = new URL(req.url); const path = url.pathname;
    if (!ROUTE.test(path)) return fail(env, "not_found");
    const user = await authUser(req, env); if (!user) return fail(env, "unauthenticated", 401);
    const seg = path.split("/"); const kind = seg[4] ?? seg[2];
    const cap = kind === "actions" ? 10 : kind === "commands" ? 90 : 60;
    if (limited(`${user}:${kind}`, cap)) return fail(env, "rate_limited", 429, undefined, {}, { "retry-after": "60" });
    const body: Record<string, unknown> = req.method === "POST" ? ((await req.json().catch(() => ({}))) as Record<string, unknown>) : {};
    const idem = req.headers.get("idempotency-key");
    try {
      const id = seg[3]; const sub = seg[4];
      if (req.method === "GET" && path === "/v1/adventures") return json(env, 200, { adventures: ADVENTURE_INFO, ai: aiConfigured(env) });
      if (req.method === "POST" && path === "/v1/rooms") {
        const name = str(body.name, 60); const max = Number(body.max_players ?? 4); if (!name || !Number.isInteger(max)) return fail(env, "invalid_input");
        const d = await rpc<{ invite_code: string; room_id: string }>(env, "create_room", { p_user: user, p_name: name, p_max: max });
        return json(env, 201, { ...d, join_url: `${env.ALLOWED_ORIGIN}/j/${d.invite_code}` });
      }
      if (req.method === "POST" && path === "/v1/rooms/join") { const code = str(body.invite_code, 12); if (!code) return fail(env, "invalid_input"); return json(env, 200, await rpc(env, "join_room", { p_user: user, p_code: code })); }
      if (req.method === "POST" && path === "/v1/campaigns") {
        const room = str(body.room_id, 36); const adv = str(body.adventure ?? "barca", 20); const mode = str(body.mode ?? "simple", 10);
        if (!room || !UUID.test(room) || !adv || !mode) return fail(env, "invalid_input");
        return json(env, 201, await createCampaign(env, user, { room_id: room, mode, adventure: adv, description: str(body.description, 600) ?? undefined, base: str(body.base, 20) ?? undefined }, idem));
      }
      if (!id || !UUID.test(id)) return fail(env, "invalid_input");
      if (req.method === "GET" && sub === "view") { const since = Number(url.searchParams.get("since") ?? 0); if (!Number.isInteger(since) || since < 0) return fail(env, "invalid_input"); return json(env, 200, await viewOf(env, user, id, since)); }
      if (req.method === "GET" && sub === "memory") return json(env, 200, await memoryOf(env, user, id, str(url.searchParams.get("q") ?? "", 80) ?? ""));
      if (req.method === "GET" && sub === "export") return json(env, 200, await exportOf(env, user, id, url.searchParams.get("full") === "1"));
      if (req.method === "POST" && sub === "commands") {
        const cmd = body.cmd as Cmd | undefined; if (!cmd || typeof cmd !== "object" || !CMD_TYPES.has((cmd as { t: string }).t)) return fail(env, "invalid_input");
        const r = await runCmd(env, user, id, cmd, idem);
        ctx?.waitUntil(narrate(env, user, id, r.raw)); // narração depois da resposta
        return json(env, 200, { version: r.version, duplicate: r.duplicate, events: r.events });
      }
      if (req.method === "POST" && sub === "actions") {
        const ch = str(body.character_id, 80); const text = str(body.text, 300); if (!ch || !text || !text.trim()) return fail(env, "invalid_input");
        const r = await freeAction(env, user, id, ch, text); if ("raw" in r && r.raw) ctx?.waitUntil(narrate(env, user, id, r.raw));
        const { raw: _raw, ...out } = r as Record<string, unknown>; void _raw; return json(env, 200, out);
      }
      if (req.method === "POST" && sub === "summarize") return json(env, 200, await summarize(env, user, id));
      return fail(env, "not_found");
    } catch (e) {
      if (e instanceof ApiErr) { const code = e.code in STATUS ? e.code : "internal"; return fail(env, code, e.status, code === "internal" || code === e.code ? (code === "rule_violation" || code === "ai_unavailable" || code === "invalid_ai_output" ? e.message : undefined) : undefined, e.details); }
      return fail(env, "internal", 500);
    }
  },
};
