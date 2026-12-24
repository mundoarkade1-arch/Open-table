import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

// Banco Postgres em memória (WASM). Simula só o que o Supabase fornece: roles, auth.users e auth.uid().
const STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated, service_role;
grant select on auth.users to service_role;
`;

let db: PGlite;
const ids: Record<string, string> = {};

async function as<T = any>(user: string | null, sql: string, role = "authenticated"): Promise<T[]> {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${user ? ids[user] : ""}', false);`);
  try { return (await db.query<T>(sql)).rows; } finally { await db.exec("reset role"); }
}
const rpc = async (fn: string, args: (string | number | null)[]) =>
  (await as(null, `select public.${fn}(${args.map((a) => (a === null ? "null" : typeof a === "number" ? a : `'${a}'`)).join(",")}) as r`, "service_role"))[0].r;
const fails = async (p: Promise<unknown>, msg: string | RegExp) => { await expect(p).rejects.toThrow(msg); };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB);
  await db.exec(readFileSync(new URL("../migrations/0001_foundation.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../migrations/0002_game.sql", import.meta.url), "utf8"));
  for (const n of ["ana", "bia", "caio", "dani", "edu", "fabi"]) {
    const r = await db.query<{ id: string }>(`insert into auth.users (email) values ('${n}@x.com') returning id`);
    ids[n] = r.rows[0].id;
  }
}, 60000);

describe("salas (T-02 parcial)", () => {
  let room: { room_id: string; invite_code: string };
  it("perfil nasce automático", async () => {
    expect((await as("ana", `select display_name from profiles where user_id = '${ids.ana}'`))[0].display_name).toBe("ana");
  });
  it("cria sala e gera código de 6 caracteres sem 0/O/1/I", async () => {
    room = await rpc("create_room", [ids.ana, "Mesa de sexta", 4]);
    expect(room.invite_code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
  it("4 entram, o 5º é recusado, entrada repetida é duplicata", async () => {
    await rpc("join_room", [ids.bia, room.invite_code.toLowerCase()]);
    await rpc("join_room", [ids.caio, room.invite_code]);
    await rpc("join_room", [ids.dani, room.invite_code]);
    await fails(rpc("join_room", [ids.edu, room.invite_code]), "room_full");
    await fails(rpc("join_room", [ids.bia, room.invite_code]), "duplicate");
    await fails(rpc("join_room", [ids.edu, "ZZZZZZ"]), "not_found");
  });
  it("membros enxergam a lista igual", async () => {
    for (const u of ["ana", "bia", "caio", "dani"])
      expect((await as(u, `select count(*)::int as n from room_members where room_id='${room.room_id}'`))[0].n).toBe(4);
  });
  it("limite de 5 salas por hora por usuário", async () => {
    for (let i = 0; i < 4; i++) await rpc("create_room", [ids.fabi, `s${i}`, 4]);
    await rpc("create_room", [ids.fabi, "s4", 4]);
    await fails(rpc("create_room", [ids.fabi, "s5", 4]), "rate_limited");
  });
  it("entrada inválida é recusada", async () => {
    await fails(rpc("create_room", [ids.edu, "  ", 4]), "invalid_input");
    await fails(rpc("create_room", [ids.edu, "ok", 9]), "invalid_input");
  });
});

describe("RLS e ações não autorizadas (T-13)", () => {
  let room: { room_id: string; invite_code: string }, camp: { campaign_id: string };
  beforeAll(async () => {
    room = await rpc("create_room", [ids.edu, "Sala do Edu", 4]);
    await rpc("join_room", [ids.bia, room.invite_code]);
  });
  it("só o dono cria campanha; precisa de 2+ membros", async () => {
    await fails(rpc("start_campaign", [ids.bia, room.room_id, "X", "simple", null, "{}"]), "forbidden");
    const solo = await rpc("create_room", [ids.caio, "solo", 4]);
    await fails(rpc("start_campaign", [ids.caio, solo.room_id, "X", "simple", null, "{}"]), "rule_violation");
    await fails(rpc("start_campaign", [ids.edu, room.room_id, "X", "epic", null, "{}"]), "invalid_input");
    camp = await rpc("start_campaign", [ids.edu, room.room_id, "A Última Barca", "simple", "idem-1", "{}"]);
    expect(camp.state_version).toBe(1);
  });
  it("repetir a mesma intenção devolve a mesma campanha; outra intenção é duplicata", async () => {
    expect((await rpc("start_campaign", [ids.edu, room.room_id, "A Última Barca", "simple", "idem-1", "{}"])).campaign_id).toBe(camp.campaign_id);
    await fails(rpc("start_campaign", [ids.edu, room.room_id, "Outra", "simple", "idem-2", "{}"]), "duplicate");
  });
  it("outsider não lê sala, membros, campanha nem eventos de outra campanha", async () => {
    for (const t of ["rooms", "room_members", "campaigns", "events"])
      expect((await as("ana", `select count(*)::int n from ${t} where ${t === "rooms" ? "id" : t === "campaigns" ? "room_id" : t === "events" ? "campaign_id" : "room_id"} = '${t === "events" ? camp.campaign_id : room.room_id}'`))[0].n).toBe(0);
    await fails(rpc("get_state", [ids.ana, camp.campaign_id, 0]), "not_found");
  });
  it("membro lê só eventos públicos ou destinados a ele", async () => {
    await db.exec(`select public.append_event('${camp.campaign_id}','secret.found','sys','{}'::jsonb,'player',array['${ids.edu}']::uuid[],null,null)`);
    await db.exec(`select public.append_event('${camp.campaign_id}','gm.trap','sys','{}'::jsonb,'gm_only','{}',null,null)`);
    const types = async (u: string) => (await as(u, `select type from events where campaign_id='${camp.campaign_id}' order by seq`)).map((r) => r.type);
    expect(await types("bia")).toEqual(["campaign.created"]);
    expect(await types("edu")).toEqual(["campaign.created", "secret.found"]);
    const st = await rpc("get_state", [ids.bia, camp.campaign_id, 0]);
    expect(st.events.map((e: any) => e.type)).toEqual(["campaign.created"]);
    expect(st.version).toBe(3);
  });
  it("cliente não escreve nada direto (rooms, eventos, membros, campanhas)", async () => {
    const attempts = [
      `insert into events (campaign_id, seq, type) values ('${camp.campaign_id}', 99, 'x')`,
      `update rooms set name = 'hack' where id = '${room.room_id}'`,
      `delete from room_members where room_id = '${room.room_id}'`,
      `update campaigns set state_version = 0 where id = '${camp.campaign_id}'`,
      `insert into room_members (room_id, user_id, role) values ('${room.room_id}', '${ids.fabi}', 'player')`,
    ];
    for (const a of attempts) await fails(as("edu", a), /permission denied|row-level security/);
  });
  it("cliente não executa as funções de escrita", async () => {
    await fails(as("bia", `select public.create_room('${ids.bia}','x',4)`), /permission denied/);
    await fails(as("bia", `select public.append_event('${camp.campaign_id}','x','y','{}'::jsonb)`), /permission denied/);
  });
  it("versão esperada divergente → version_conflict; mesma Idempotency-Key não duplica", async () => {
    await fails(db.exec(`select public.append_event('${camp.campaign_id}','t','a','{}'::jsonb,'public','{}',null,1)`), "version_conflict");
    await db.exec(`select public.append_event('${camp.campaign_id}','t','a','{}'::jsonb,'public','{}','k1',3)`);
    await db.exec(`select public.append_event('${camp.campaign_id}','t','a','{}'::jsonb,'public','{}','k1',3)`);
    expect((await db.query<{ n: number }>(`select count(*)::int n from events where campaign_id='${camp.campaign_id}' and idempotency_key='k1'`)).rows[0].n).toBe(1);
  });
});
