// Worker: valida o usuário e chama as funções SQL. Toda regra de sala mora no banco (testada em supabase/tests).
export interface Env { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; SUPABASE_SERVICE_KEY: string; ALLOWED_ORIGIN: string }

const STATUS: Record<string, number> = {
  invalid_input: 400, forbidden: 403, not_found: 404, duplicate: 409, version_conflict: 409,
  room_full: 422, rule_violation: 422, rate_limited: 429,
};
const MESSAGES: Record<string, string> = {
  invalid_input: "Dados inválidos.", forbidden: "Você não pode fazer isso.", not_found: "Não encontrado.",
  duplicate: "Isso já existe ou você já está aí.", version_conflict: "O jogo mudou; atualize.",
  room_full: "A sala está cheia.", rule_violation: "Regra do jogo não permite isso agora (são necessários ao menos 2 jogadores).",
  rate_limited: "Muitas tentativas. Tente mais tarde.", unauthenticated: "Faça login.", internal: "Erro interno.",
};

const json = (env: Env, status: number, body: unknown, extra: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": env.ALLOWED_ORIGIN, vary: "origin", ...extra },
  });
const fail = (env: Env, code: string, status?: number, extra?: HeadersInit) =>
  json(env, status ?? STATUS[code] ?? (code === "unauthenticated" ? 401 : 500), { error: { code, message: MESSAGES[code] ?? MESSAGES.internal, details: {} } }, extra);

// shortcut: limite por requisição por isolate (best-effort, não é global). Troque por KV/Durable Object se abusarem.
const hits = new Map<string, { n: number; reset: number }>();
function limited(user: string, max = 60): boolean {
  const now = Date.now();
  const h = hits.get(user);
  if (!h || h.reset < now) { hits.set(user, { n: 1, reset: now + 60_000 }); if (hits.size > 5000) hits.clear(); return false; }
  return ++h.n > max;
}

// shortcut: valida o token perguntando ao Supabase (+1 chamada de rede, sem CPU). Trocar por verificação local de JWKS se a latência incomodar.
async function authUser(req: Request, env: Env): Promise<string | null> {
  const m = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "");
  if (!m) return null;
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { authorization: `Bearer ${m[1]}`, apikey: env.SUPABASE_ANON_KEY } });
  if (!r.ok) return null;
  const u = (await r.json()) as { id?: string };
  return typeof u.id === "string" ? u.id : null;
}

async function rpc(env: Env, fn: string, args: Record<string, unknown>): Promise<{ ok: true; data: unknown } | { ok: false; code: string }> {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: env.SUPABASE_SERVICE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` },
    body: JSON.stringify(args),
  });
  if (r.ok) return { ok: true, data: await r.json() };
  const e = (await r.json().catch(() => ({}))) as { message?: string };
  return { ok: false, code: e.message && e.message in STATUS ? e.message : "internal" };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === "OPTIONS")
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": env.ALLOWED_ORIGIN, "access-control-allow-headers": "authorization, content-type, idempotency-key", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-max-age": "86400" } });

    const url = new URL(req.url);
    const path = url.pathname;
    const isRoute = /^\/v1\/(rooms|rooms\/join|campaigns|campaigns\/[^/]+\/state)$/.test(path);
    if (!isRoute) return fail(env, "not_found");

    const user = await authUser(req, env);
    if (!user) return fail(env, "unauthenticated", 401);
    if (limited(user)) return fail(env, "rate_limited", 429, { "retry-after": "60" });

    const body: Record<string, unknown> = req.method === "POST" ? await req.json().catch(() => ({})) as Record<string, unknown> : {};
    const idem = req.headers.get("idempotency-key");

    let res;
    if (req.method === "POST" && path === "/v1/rooms") {
      const name = str(body.name, 60); const max = Number(body.max_players ?? 4);
      if (!name || !Number.isInteger(max)) return fail(env, "invalid_input");
      res = await rpc(env, "create_room", { p_user: user, p_name: name, p_max: max });
      if (res.ok) { const d = res.data as { invite_code: string; room_id: string }; return json(env, 201, { ...d, join_url: `${env.ALLOWED_ORIGIN}/j/${d.invite_code}` }); }
    } else if (req.method === "POST" && path === "/v1/rooms/join") {
      const code = str(body.invite_code, 12);
      if (!code) return fail(env, "invalid_input");
      res = await rpc(env, "join_room", { p_user: user, p_code: code });
      if (res.ok) return json(env, 200, res.data);
    } else if (req.method === "POST" && path === "/v1/campaigns") {
      const room = str(body.room_id, 36); const title = str(body.title, 80); const mode = str(body.mode, 10);
      if (!room || !UUID.test(room) || !title || !mode) return fail(env, "invalid_input");
      res = await rpc(env, "create_campaign", { p_user: user, p_room: room, p_title: title, p_mode: mode, p_idem: idem });
      if (res.ok) return json(env, 201, res.data);
    } else if (req.method === "GET") {
      const id = path.split("/")[3];
      const since = Number(url.searchParams.get("since") ?? 0);
      if (!UUID.test(id) || !Number.isInteger(since) || since < 0) return fail(env, "invalid_input");
      res = await rpc(env, "get_state", { p_user: user, p_campaign: id, p_since: since });
      if (res.ok) return json(env, 200, res.data);
    } else return fail(env, "not_found");

    return fail(env, (res as { code: string }).code);
  },
};
