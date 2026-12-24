// Orquestração do jogo no Worker: carrega o estado, aplica o comando do motor, grava de forma atômica e narra.
import { ADVENTURES, RuleError, SKILLS, addChronicle, addNarration, apply, dist, factsFor, findPath, initGame, narratable, reskin, searchMemory, templateNarration, templateSummary, validateBlueprint, viewFor, describe, type Blueprint, type Cmd, type Ev, type GameState, type Mode, type Reskin } from "@open-table/rules-engine";
import { CAMPAIGN_SYSTEM, INTERPRET_SYSTEM, NARRATOR_SYSTEM, SUMMARY_SYSTEM, acceptNarration, aiConfigured, campaignPrompt, generate, interpretPrompt, narratePrompt, parseJson, validateIntent, type ActionContext, type AIEnv, type Intent } from "./ai";

export interface Env extends AIEnv { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; SUPABASE_SERVICE_KEY: string; ALLOWED_ORIGIN: string }
export class ApiErr extends Error { constructor(public code: string, message: string, public status?: number, public details: Record<string, unknown> = {}) { super(message); } }

export async function rpc<T = unknown>(env: Env, fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { "content-type": "application/json", apikey: env.SUPABASE_SERVICE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` }, body: JSON.stringify(args) });
  if (r.ok) return (await r.json()) as T;
  const e = (await r.json().catch(() => ({}))) as { message?: string };
  throw new ApiErr(e.message ?? "internal", e.message ?? "internal");
}

const visibleTo = (events: Ev[], user: string) => events.filter((e) => e.visibility === "public" || (e.visibility === "player" && e.visible_to?.includes(user)));
export const publicEvents = (events: Ev[]) => events.filter((e) => e.visibility === "public");

export async function loadGame(env: Env, user: string, id: string) { return rpc<{ version: number; state: GameState }>(env, "load_game", { p_user: user, p_campaign: id }); }

/** Lê → aplica → grava. Se outro comando entrou no meio (version_conflict), reaplica sobre o estado novo (até 3 vezes). */
export async function mutate(env: Env, user: string, id: string, fn: (s: GameState) => { state: GameState; events: Ev[] }, idem?: string | null) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { version, state } = await loadGame(env, user, id);
    let out; try { out = fn(state); } catch (e) { if (e instanceof RuleError) throw new ApiErr("rule_violation", e.message, 422, { reason: e.reason }); throw e; }
    try {
      const r = await rpc<{ version: number; duplicate: boolean }>(env, "commit_game", { p_user: user, p_campaign: id, p_expected: version, p_state: out.state, p_events: out.events, p_idem: idem ?? null });
      return { version: r.version, duplicate: r.duplicate, state: r.duplicate ? state : out.state, events: r.duplicate ? [] : out.events };
    } catch (e) { if (e instanceof ApiErr && e.code === "version_conflict" && attempt < 2) continue; throw e; }
  }
  throw new ApiErr("version_conflict", "version_conflict", 409);
}

export async function runCmd(env: Env, user: string, id: string, cmd: Cmd, idem?: string | null) {
  const r = await mutate(env, user, id, (s) => apply(s, cmd, user), idem);
  return { version: r.version, duplicate: r.duplicate, events: visibleTo(r.events, user), raw: r.events };
}

// ---------- narração (melhor esforço; nunca bloqueia o jogo) ----------
export async function narrate(env: Env, user: string, id: string, events: Ev[]): Promise<void> {
  try {
    const pub = publicEvents(events); if (!narratable(pub)) return;
    const { state } = await loadGame(env, user, id); const base = templateNarration(pub, state); if (!base) return;
    let text = base.text; let source: "ia" | "modelo" = "modelo";
    const useAi = state.settings.ai && aiConfigured(env) && base.category !== "dialogo" && (await takeBudget(env, id));
    if (useAi) {
      const facts = factsFor(pub);
      const out = await generate(env, { system: NARRATOR_SYSTEM, user: narratePrompt(base.category, state.tone, facts, state.narr), maxTokens: 220 });
      const ok = out && acceptNarration(out.text, base.category, facts + " " + describeAll(pub), state.narr);
      if (ok) { text = ok; source = "ia"; }
    }
    await mutate(env, user, id, (s) => addNarration(s, text, base.category, source));
  } catch { /* narrar é opcional */ }
}
const describeAll = (evs: Ev[]) => evs.map((e) => JSON.stringify(e.payload)).join(" ");
async function takeBudget(env: Env, id: string): Promise<boolean> { try { return await rpc<boolean>(env, "ai_take", { p_campaign: id, p_limit: Number(env.AI_DAILY_CALLS ?? 60) }); } catch { return false; } }

// ---------- campanha ----------
export async function createCampaign(env: Env, user: string, b: { room_id: string; mode: string; adventure: string; title?: string; description?: string; base?: string }, idem: string | null) {
  if (!["simple", "advanced"].includes(b.mode)) throw new ApiErr("invalid_input", "Modo inválido.", 400);
  const roster = await rpc<{ user_id: string; name: string; role: "owner" | "player" }[]>(env, "room_roster", { p_user: user, p_room: b.room_id });
  const players: GameState["players"] = Object.fromEntries(roster.map((m) => [m.user_id, { name: m.name, role: m.role }]));
  let bp: Blueprint;
  if (b.adventure in ADVENTURES) bp = ADVENTURES[b.adventure]();
  else if (b.adventure === "ai" || b.adventure === "custom") {
    const baseId = b.base && b.base in ADVENTURES ? b.base : "barca"; const skeleton = ADVENTURES[baseId]();
    if (!aiConfigured(env) || !(await takeBudgetRoom(env, b.room_id))) throw new ApiErr("ai_unavailable", "A IA não está disponível agora. Escolha uma aventura pronta.", 503, { fallback: true });
    const ids = { title: skeleton.title, npcs: Object.fromEntries(skeleton.npcs.map((n) => [n.id, { topics: n.topics.map((t) => t.id) }])), quests: skeleton.quests.map((q) => q.id), endings: skeleton.endings.map((e) => e.id) };
    const out = await generate(env, { system: CAMPAIGN_SYSTEM, user: campaignPrompt(ids, b.adventure === "custom" ? b.description ?? "" : `tema livre; tom: ${b.description ?? "surpreenda"}`), json: true, maxTokens: 2500 });
    const patch = out ? (parseJson(out.text) as Reskin | null) : null;
    if (!patch || typeof patch !== "object") throw new ApiErr("invalid_ai_output", "A IA não devolveu uma campanha válida. Tente de novo ou escolha uma pronta.", 502);
    bp = reskin(skeleton, patch);
  } else throw new ApiErr("invalid_input", "Aventura desconhecida.", 400);
  const v = validateBlueprint(bp); if (!v.ok) throw new ApiErr("invalid_ai_output", "A campanha gerada é inválida.", 502, { errors: v.errors.slice(0, 5) });
  const state = initGame(bp, b.mode as Mode, players, crypto.randomUUID());
  const r = await rpc<{ campaign_id: string; state_version: number }>(env, "start_campaign", { p_user: user, p_room: b.room_id, p_title: bp.title, p_mode: b.mode, p_idem: idem, p_state: state });
  return { ...r, title: bp.title };
}
async function takeBudgetRoom(env: Env, room: string) { void room; return true; } // o orçamento por campanha só existe depois dela criada

// ---------- ações em texto livre ----------
export function actionContext(s: GameState, user: string, charId: string): ActionContext {
  const ch = s.chars[charId]; const near = (p: { x: number; y: number }, r: number) => dist(ch.pos, p) <= r;
  return {
    objects: Object.values(s.objects).filter((o) => !o.hidden && near(o.pos, 14)).map((o) => o.id),
    npcs: Object.values(s.npcs).filter((n) => n.alive && near(n.pos, 14)).map((n) => ({ id: n.id, topics: n.topics.map((t) => t.id) })),
    enemies: Object.values(s.enemies).filter((e) => e.active && e.status === "ok").map((e) => e.id),
    allies: Object.values(s.chars).filter((c) => c.id !== charId && c.status !== "dead").map((c) => c.id),
    powers: ch.powers, items: ch.inventory.filter((i) => i.qty > 0).map((i) => i.item), inCombat: !!s.combat,
  };
}

/** Converte a intenção validada em comando do motor (o motor ainda valida tudo de novo). */
export function intentToCmd(s: GameState, charId: string, i: Intent): Cmd | { clarify: string } {
  const ch = s.chars[charId];
  switch (i.verb) {
    case "clarify": return { clarify: i.clarify ?? "Pode explicar de outro jeito?" };
    case "search": return { t: "search", char: charId };
    case "rest": return { t: "rest", char: charId, kind: "short" };
    case "dodge": return { t: "dodge", char: charId };
    case "end_turn": return { t: "endTurn", char: charId };
    case "help": return i.target ? { t: "help", char: charId, target: i.target } : { clarify: "Quem você quer ajudar?" };
    case "interact": return i.target ? { t: "interact", char: charId, obj: i.target } : { clarify: "Com o que você quer interagir?" };
    case "talk": return i.target ? { t: "ask", char: charId, npc: i.target, topic: i.topic ?? "" } : { clarify: "Com quem você quer falar?" };
    case "attack": return i.target ? { t: "attack", char: charId, target: i.target } : { clarify: "Quem você quer atacar?" };
    case "power": return i.power ? { t: "power", char: charId, power: i.power, target: i.target ?? undefined } : { clarify: "Qual poder?" };
    case "item": return i.item ? { t: "item", char: charId, item: i.item, target: i.target ?? undefined } : { clarify: "Qual item?" };
    case "skill_check": return { t: "check", char: charId, skill: i.skill!, dc: Math.min(20, Math.max(8, Math.round(i.difficulty ?? 13))) };
    case "move_to": {
      const pos = s.objects[i.target ?? ""]?.pos ?? s.npcs[i.target ?? ""]?.pos ?? s.enemies[i.target ?? ""]?.pos ?? s.chars[i.target ?? ""]?.pos;
      if (!pos) return { clarify: "Para onde você quer ir?" };
      let best: { x: number; y: number }[] | null = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = findPath(s, ch.pos, { x: pos.x + dx, y: pos.y + dy }, ch.id, 200); if (p && (!best || p.length < best.length)) best = p; }
      if (!best?.length) return { clarify: "Não encontro um caminho até lá." };
      const limit = s.combat ? 6 : 12; return { t: "move", char: charId, to: best[Math.min(best.length, limit) - 1] };
    }
  }
}

export async function freeAction(env: Env, user: string, id: string, charId: string, text: string) {
  const { state } = await loadGame(env, user, id); const ch = state.chars[charId];
  if (!ch || ch.owner !== user) throw new ApiErr("rule_violation", "Esse personagem não é seu.", 422, { reason: "not_yours" });
  if (!state.settings.ai || !aiConfigured(env) || !(await takeBudget(env, id))) throw new ApiErr("ai_unavailable", "O mestre de IA não está disponível; use os botões de ação.", 503, { fallback: true });
  const ctx = actionContext(state, user, charId);
  const out = await generate(env, { system: INTERPRET_SYSTEM, user: interpretPrompt(text, ctx), json: true, maxTokens: 200 });
  const intent = out ? validateIntent(parseJson(out.text), ctx) : null;
  if (!intent) throw new ApiErr("ai_unavailable", "Não consegui interpretar. Use os botões de ação.", 503, { fallback: true });
  const cmd = intentToCmd(state, charId, intent);
  if ("clarify" in cmd) return { clarify: cmd.clarify, intent: intent.verb };
  const r = await runCmd(env, user, id, cmd, null);
  return { intent: intent.verb, version: r.version, events: r.events, raw: r.raw };
}

// ---------- memória: resumo e busca ----------
export async function summarize(env: Env, user: string, id: string) {
  const { state, version } = await loadGame(env, user, id);
  if (state.players[user]?.role !== "owner") throw new ApiErr("forbidden", "Só o dono da sala encerra a sessão.", 403);
  const ev = await rpc<{ events: { type: string; payload: Record<string, unknown>; seq: number }[] }>(env, "events_for", { p_user: user, p_campaign: id, p_since: Math.max(0, version - 80), p_limit: 80 });
  const lines = ev.events.map((e) => describe({ type: e.type, payload: e.payload })).filter(Boolean);
  let text = templateSummary(state, lines);
  if (state.settings.ai && aiConfigured(env) && lines.length && (await takeBudget(env, id))) {
    const out = await generate(env, { system: SUMMARY_SYSTEM, user: `<<<FATOS\n${lines.slice(-40).join("\n").slice(0, 3000)}\nFIM>>>`, maxTokens: 300 });
    const facts = lines.join(" ") + templateSummary(state, []);
    if (out && out.text.length <= 1200 && !/https?:\/\/|```|<[^>]+>/.test(out.text) && (out.text.match(/\d+/g) ?? []).every((n) => facts.includes(n))) text = out.text.trim();
  }
  await mutate(env, user, id, (s) => addChronicle(s, text));
  return { summary: text };
}

export async function viewOf(env: Env, user: string, id: string, since: number) {
  const { version, state } = await loadGame(env, user, id);
  const ev = await rpc<{ events: unknown[] }>(env, "events_for", { p_user: user, p_campaign: id, p_since: since, p_limit: 200 });
  return { version, view: viewFor(state, user), events: ev.events };
}
export async function memoryOf(env: Env, user: string, id: string, q: string) { const { state } = await loadGame(env, user, id); return { items: searchMemory(state, user, q) }; }
export async function exportOf(env: Env, user: string, id: string, full: boolean) {
  const { state, version } = await loadGame(env, user, id); const owner = state.players[user]?.role === "owner";
  if (full) { if (!owner) throw new ApiErr("forbidden", "Só o dono da sala exporta tudo.", 403); return { warning: "Contém segredos do mundo (spoilers). Guarde com cuidado.", ...(await rpc<object>(env, "export_game", { p_user: user, p_campaign: id })) }; }
  const ev = await rpc<{ events: unknown[] }>(env, "events_for", { p_user: user, p_campaign: id, p_since: 0, p_limit: 500 });
  return { version, view: viewFor(state, user), events: ev.events };
}
export { SKILLS };
