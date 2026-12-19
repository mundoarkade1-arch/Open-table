import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { type Env } from "./index";

const env: Env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_KEY: "svc", ALLOWED_ORIGIN: "https://app.test" };
const USER = "11111111-1111-4111-8111-111111111111";
const ROOM = "22222222-2222-4222-8222-222222222222";

function mockFetch(opts: { authOk?: boolean; rpc?: (fn: string, body: any) => Response }) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/auth/v1/user")) return opts.authOk === false ? new Response("{}", { status: 401 }) : Response.json({ id: USER });
    const fn = url.split("/rpc/")[1];
    return opts.rpc!(fn, JSON.parse(String(init?.body)));
  });
  return calls;
}
const call = (path: string, init: RequestInit = {}, token: string | null = "tok") =>
  worker.fetch(new Request(`https://api.test${path}`, { ...init, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json", ...(init.headers ?? {}) } }), env);

afterEach(() => vi.unstubAllGlobals());

describe("worker", () => {
  it("sem token → 401, sem tocar no banco", async () => {
    const calls = mockFetch({ rpc: () => Response.json({}) });
    const r = await call("/v1/rooms", { method: "POST", body: "{}" }, null);
    expect(r.status).toBe(401); expect(calls.length).toBe(0);
  });
  it("token inválido → 401", async () => {
    mockFetch({ authOk: false, rpc: () => Response.json({}) });
    expect((await call("/v1/rooms", { method: "POST", body: JSON.stringify({ name: "a" }) })).status).toBe(401);
  });
  it("identidade vem do token, nunca do corpo", async () => {
    const calls = mockFetch({ rpc: () => Response.json({ room_id: ROOM, invite_code: "K7QX4M" }) });
    const r = await call("/v1/rooms", { method: "POST", body: JSON.stringify({ name: "Mesa", p_user: "evil", user_id: "evil" }) });
    expect(r.status).toBe(201);
    const rpcBody = JSON.parse(String(calls[1].init?.body));
    expect(rpcBody.p_user).toBe(USER);
    expect((await r.json() as any).join_url).toBe("https://app.test/j/K7QX4M");
  });
  it("a chave de serviço só vai ao banco, nunca na resposta", async () => {
    mockFetch({ rpc: () => Response.json({ room_id: ROOM, invite_code: "K7QX4M" }) });
    const r = await call("/v1/rooms", { method: "POST", body: JSON.stringify({ name: "Mesa" }) });
    expect(await r.text()).not.toContain("svc");
  });
  it.each([["room_full", 422], ["duplicate", 409], ["not_found", 404], ["rate_limited", 429], ["forbidden", 403]])("erro %s → %i no formato padrão", async (code, status) => {
    mockFetch({ rpc: () => Response.json({ message: code }, { status: 400 }) });
    const r = await call("/v1/rooms/join", { method: "POST", body: JSON.stringify({ invite_code: "ABCDEF" }) });
    expect(r.status).toBe(status);
    expect(((await r.json()) as any).error.code).toBe(code);
  });
  it("mensagem desconhecida do banco vira 500 genérico (não vaza detalhes)", async () => {
    mockFetch({ rpc: () => Response.json({ message: "relation secrets does not exist" }, { status: 400 }) });
    const r = await call("/v1/rooms/join", { method: "POST", body: JSON.stringify({ invite_code: "ABCDEF" }) });
    expect(r.status).toBe(500); expect(await r.text()).not.toContain("secrets");
  });
  it("valida entradas e UUIDs", async () => {
    mockFetch({ rpc: () => Response.json({}) });
    expect((await call("/v1/rooms", { method: "POST", body: JSON.stringify({ name: 5 }) })).status).toBe(400);
    expect((await call("/v1/campaigns/not-a-uuid/state")).status).toBe(400);
    expect((await call(`/v1/campaigns/${ROOM}/state?since=-1`)).status).toBe(400);
    expect((await call("/v1/campaigns", { method: "POST", body: JSON.stringify({ room_id: "x", title: "t", mode: "simple" }) })).status).toBe(400);
  });
  it("repassa a Idempotency-Key e o since", async () => {
    const calls = mockFetch({ rpc: () => Response.json({ campaign_id: ROOM, state_version: 1 }) });
    await call("/v1/campaigns", { method: "POST", headers: { "idempotency-key": "k-1" }, body: JSON.stringify({ room_id: ROOM, title: "T", mode: "simple" }) });
    expect(JSON.parse(String(calls[1].init?.body)).p_idem).toBe("k-1");
    await call(`/v1/campaigns/${ROOM}/state?since=7`);
    expect(JSON.parse(String(calls[3].init?.body)).p_since).toBe(7);
  });
  it("rotas desconhecidas → 404; CORS responde preflight", async () => {
    mockFetch({ rpc: () => Response.json({}) });
    expect((await call("/outra")).status).toBe(404);
    const pre = await worker.fetch(new Request("https://api.test/v1/rooms", { method: "OPTIONS" }), env);
    expect(pre.status).toBe(204); expect(pre.headers.get("access-control-allow-origin")).toBe("https://app.test");
  });
  it("limita 60 requisições por minuto por usuário", async () => {
    mockFetch({ rpc: () => Response.json({ room_id: ROOM, invite_code: "K7QX4M" }) });
    let last = 0;
    for (let i = 0; i < 70; i++) last = (await call("/v1/rooms/join", { method: "POST", body: JSON.stringify({ invite_code: "ABCDEF" }) })).status;
    expect(last).toBe(429);
  });
});
