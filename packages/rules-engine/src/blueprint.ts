import { validateMap, key, inBounds, tile, findPath } from "./map";
import { ITEMS } from "./data";
import { emptyFog } from "./map";
import type { Effect, Enemy, Fact, GameEvent, GameState, MapDef, MapObject, Mode, Npc, Pos, Quest, Topic, Trigger } from "./types";

export interface BpEnemy { id: string; template: string; pos: Pos; name?: string; active?: boolean }
export interface BpQuest { id: string; title: string; publicText: string; requires?: string[]; xp: number; rewardCopper?: number; setsFlags?: string[]; failIf?: Trigger; objectives: { id: string; text: string; trigger: Trigger; visible: boolean }[] }
export interface BpNpc { id: string; name: string; role: string; personality: string; voice: string; pos: Pos; publicInfo: string; secrets: string[]; knows: string[]; topics: Topic[]; greeting: string }
export interface Blueprint {
  schema_version: 1; id: string; title: string; premise: string; tone: string; map: MapDef; npcs: BpNpc[]; enemies: BpEnemy[]; objects: MapObject[];
  quests: BpQuest[]; events: { id: string; when: Trigger; effects: Effect[]; once?: boolean }[]; facts: { id: string; text: string; vis: "public" | "gm_only" }[]; endings: { id: string; text: string; flag: string }[];
}

export const ENEMY_TEMPLATES: Record<string, { name: string; hp: number; defense: number; attack: number; damage: string; range: number; speed: number; xp: number; ranged?: boolean }> = {
  capanga: { name: "Capanga", hp: 11, defense: 12, attack: 3, damage: "d6+1", range: 1, speed: 5, xp: 50 },
  veloso: { name: "Armador Veloso", hp: 26, defense: 13, attack: 4, damage: "d8+1", range: 1, speed: 5, xp: 150 },
  esqueleto: { name: "Esqueleto", hp: 9, defense: 12, attack: 3, damage: "d6", range: 1, speed: 4, xp: 40 },
  guardiao_cinzento: { name: "Guardião Cinzento", hp: 28, defense: 13, attack: 4, damage: "d8+2", range: 1, speed: 4, xp: 160 },
  ladrao: { name: "Ladrão de rua", hp: 8, defense: 12, attack: 3, damage: "d6", range: 1, speed: 5, xp: 40 },
  arqueiro: { name: "Arqueiro", hp: 8, defense: 11, attack: 3, damage: "d6", range: 6, speed: 4, xp: 50, ranged: true },
};

const TRIGGER_TYPES = ["enter_area", "talk_to", "topic", "item_acquired", "enemy_defeated", "flag", "interact"];

export type Validation = { ok: true; bp: Blueprint } | { ok: false; errors: string[] };
export function validateBlueprint(raw: unknown): Validation {
  const errors: string[] = []; const bp = raw as Blueprint;
  const err = (m: string) => errors.length < 30 && errors.push(m);
  if (!bp || typeof bp !== "object" || bp.schema_version !== 1) return { ok: false, errors: ["schema_version inválido"] };
  const text = (v: unknown, max: number, label: string) => { if (typeof v !== "string" || v.trim().length === 0 || v.length > max) err(`${label}: texto inválido`); };
  text(bp.id, 40, "id"); text(bp.title, 80, "title"); text(bp.premise, 1200, "premise"); text(bp.tone, 40, "tone");
  const m = bp.map; if (!m || !Array.isArray(m.rows) || !Array.isArray(m.spawn) || !Array.isArray(m.areas)) return { ok: false, errors: [...errors, "map inválido"] };
  if (m.w > 80 || m.h > 60 || m.w < 5 || m.h < 5) err("mapa fora dos limites (5..80 × 5..60)");
  for (const e of validateMap(m)) err(e);
  const ids = new Set<string>(); const uniq = (id: string, kind: string) => { if (typeof id !== "string" || !/^[a-z0-9_]{1,40}$/.test(id)) err(`${kind}: id inválido "${id}"`); else if (ids.has(`${kind}:${id}`)) err(`${kind}: id repetido ${id}`); ids.add(`${kind}:${id}`); };
  const ok = (p: Pos, label: string, solid = false) => { if (!p || !inBounds(m, p.x, p.y)) return err(`${label}: fora do mapa`); if (["#", " ", "~", "T"].includes(tile(m, p.x, p.y)) && !solid) err(`${label}: em célula bloqueada ${key(p)}`); };
  for (const a of m.areas) uniq(a.id, "area");
  const npcs = bp.npcs ?? [], enemies = bp.enemies ?? [], objects = bp.objects ?? [], quests = bp.quests ?? [], events = bp.events ?? [], facts = bp.facts ?? [], endings = bp.endings ?? [];
  if (npcs.length > 40 || enemies.length > 60 || objects.length > 80 || quests.length > 30 || facts.length > 80) err("conteúdo acima dos limites");
  npcs.forEach((n) => { uniq(n.id, "npc"); text(n.name, 40, `npc ${n.id}`); text(n.greeting, 400, `npc ${n.id} greeting`); ok(n.pos, `npc ${n.id}`); });
  enemies.forEach((e) => { uniq(e.id, "enemy"); if (!ENEMY_TEMPLATES[e.template]) err(`enemy ${e.id}: modelo desconhecido ${e.template}`); ok(e.pos, `enemy ${e.id}`); });
  objects.forEach((o) => { uniq(o.id, "obj"); if (!["door", "chest", "lever", "note"].includes(o.kind)) err(`obj ${o.id}: tipo inválido`); ok(o.pos, `obj ${o.id}`); for (const l of o.loot ?? []) if (!ITEMS[l.item]) err(`obj ${o.id}: item desconhecido ${l.item}`); if (o.key && !ITEMS[o.key]) err(`obj ${o.id}: chave desconhecida`); });
  facts.forEach((f) => uniq(f.id, "fact")); quests.forEach((q) => uniq(q.id, "quest"));
  const has = (k: string, id: string) => ids.has(`${k}:${id}`);
  const flagsSet = new Set<string>(); objects.forEach((o) => o.sets && flagsSet.add(o.sets));
  quests.forEach((q) => q.setsFlags?.forEach((f) => flagsSet.add(f))); events.forEach((e) => e.effects.forEach((x) => x.flag && flagsSet.add(x.flag)));
  m.areas.forEach((a) => flagsSet.add(`area:${a.id}`));
  const trig = (t: Trigger, label: string) => {
    if (!t || !TRIGGER_TYPES.includes(t.type)) return err(`${label}: gatilho inválido`);
    if (t.type === "enter_area" && !has("area", t.area)) err(`${label}: área ${t.area} não existe`);
    if ((t.type === "talk_to" || t.type === "topic") && !has("npc", t.npc)) err(`${label}: npc ${t.npc} não existe`);
    if (t.type === "topic" && !npcs.find((n) => n.id === t.npc)?.topics.some((x) => x.id === t.topic)) err(`${label}: assunto ${t.topic} não existe`);
    if (t.type === "item_acquired" && !ITEMS[t.item]) err(`${label}: item ${t.item} desconhecido`);
    if (t.type === "enemy_defeated" && !enemies.some((e) => e.id === t.enemy || e.template === t.enemy)) err(`${label}: inimigo ${t.enemy} não existe`);
    if (t.type === "interact" && !has("obj", t.obj)) err(`${label}: objeto ${t.obj} não existe`);
    if (t.type === "flag" && !flagsSet.has(t.flag)) err(`${label}: flag ${t.flag} nunca é definida`);
  };
  npcs.forEach((n) => n.topics.forEach((t) => { uniq(`${n.id}.${t.id}`.replace(/\./g, "_"), "topic"); text(t.ok, 600, `topic ${t.id}`); if (t.fact && !has("fact", t.fact)) err(`topic ${t.id}: fato ${t.fact} não existe`); if (t.check && !["atletismo","acrobacia","furtividade","oficios","conhecimento","investigacao","sobrevivencia","intuicao","persuasao","enganacao","intimidacao","medicina"].includes(t.check.skill)) err(`topic ${t.id}: perícia inválida`); }));
  quests.forEach((q) => { if (!q.objectives?.length) err(`quest ${q.id}: sem objetivos`); q.requires?.forEach((r) => !has("quest", r) && err(`quest ${q.id}: requer ${r} inexistente`)); q.objectives.forEach((o) => trig(o.trigger, `quest ${q.id}/${o.id}`)); if (q.failIf) trig(q.failIf, `quest ${q.id} failIf`); if (!(q.xp >= 0 && q.xp <= 2000)) err(`quest ${q.id}: xp fora de 0..2000`); });
  events.forEach((e) => { trig(e.when, `evento ${e.id}`); e.effects.forEach((x) => x.enemies?.forEach((i) => !has("enemy", i) && err(`evento ${e.id}: inimigo ${i} não existe`))); });
  if (!endings.length) err("a campanha precisa de ao menos um final");
  endings.forEach((e) => { text(e.text, 800, `final ${e.id}`); if (!flagsSet.has(e.flag)) err(`final ${e.id}: flag ${e.flag} nunca é definida`); });
  if (errors.length) return { ok: false, errors };
  // alcançabilidade: tudo que o jogador precisa tocar deve ter caminho a partir do spawn (portas contam como abertas)
  const probe = initGame(bp, "simple", { probe: { name: "x", role: "owner" } }, "probe");
  Object.values(probe.objects).forEach((o) => { if (o.kind === "door") o.open = true; });
  const reach = (p: Pos, label: string, adjacent = true) => {
    const around = adjacent ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]];
    for (const [dx, dy] of around) { const g = { x: p.x + dx, y: p.y + dy }; if (inBounds(m, g.x, g.y) && findPath(probe, m.spawn[0], g, undefined, 400)) return; }
    err(`${label}: inalcançável a partir do início`);
  };
  const solidTmp = structuredClone(probe); // baús/alavancas bloqueiam passo; alcançar pela vizinhança
  npcs.forEach((n) => reach(n.pos, `npc ${n.id}`)); objects.filter((o) => o.kind !== "door").forEach((o) => reach(o.pos, `obj ${o.id}`));
  enemies.forEach((e) => reach(e.pos, `enemy ${e.id}`));
  void solidTmp;
  return errors.length ? { ok: false, errors } : { ok: true, bp };
}

export function initGame(bp: Blueprint, mode: Mode, players: GameState["players"], seed: string): GameState {
  const npcs: Record<string, Npc> = {}; for (const n of bp.npcs) npcs[n.id] = { ...structuredClone(n), alive: true, attitude: {}, memories: [] };
  const enemies: Record<string, Enemy> = {};
  for (const e of bp.enemies) { const t = ENEMY_TEMPLATES[e.template]; enemies[e.id] = { id: e.id, template: e.template, name: e.name ?? t.name, pos: { ...e.pos }, hp: t.hp, hpMax: t.hp, defense: t.defense, attack: t.attack, damage: t.damage, range: t.range, speed: t.speed, xp: t.xp, conditions: [], band: 1, status: "ok", active: !!e.active, ranged: t.ranged }; }
  const objects: Record<string, MapObject> = {}; for (const o of bp.objects) objects[o.id] = structuredClone(o);
  const quests: Record<string, Quest> = {};
  for (const q of bp.quests) quests[q.id] = { id: q.id, title: q.title, publicText: q.publicText, state: "available", requires: q.requires, xp: q.xp, rewardCopper: q.rewardCopper, setsFlags: q.setsFlags, failIf: q.failIf, objectives: q.objectives.map((o) => ({ ...o, done: false })) };
  const events: GameEvent[] = bp.events.map((e) => ({ id: e.id, when: e.when, effects: e.effects, once: e.once !== false, fired: false }));
  const facts: Record<string, Fact> = {}; for (const f of bp.facts) facts[f.id] = { ...f, knownBy: [] };
  return {
    v: 1, title: bp.title, premise: bp.premise, tone: bp.tone, mode, seed, counter: 0, phase: "setup", players, map: structuredClone(bp.map), fog: emptyFog(bp.map),
    chars: {}, npcs, enemies, objects, quests, events, flags: {}, facts, combat: null, day: 1, chronicle: [], settings: { ai: true, hardcore: false }, narr: [], endings: structuredClone(bp.endings),
  };
}

/** Aplica só texto narrativo (de IA ou do usuário) sobre uma estrutura já validada: ids, gatilhos e números nunca mudam. */
export interface Reskin { title?: string; premise?: string; tone?: string; npcs?: Record<string, Partial<Pick<BpNpc, "name" | "role" | "personality" | "voice" | "greeting" | "publicInfo">> & { topics?: Record<string, { label?: string; ok?: string; fail?: string }> }>; quests?: Record<string, { title?: string; publicText?: string; objectives?: Record<string, string> }>; endings?: Record<string, string> }
export function reskin(bp: Blueprint, r: Reskin): Blueprint {
  const out = structuredClone(bp); const cut = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max).replace(/[<>]/g, "") : undefined);
  out.title = cut(r.title, 80) ?? out.title; out.premise = cut(r.premise, 1200) ?? out.premise; out.tone = cut(r.tone, 40) ?? out.tone;
  for (const n of out.npcs) { const p = r.npcs?.[n.id]; if (!p) continue; n.name = cut(p.name, 40) ?? n.name; n.role = cut(p.role, 60) ?? n.role; n.personality = cut(p.personality, 200) ?? n.personality; n.voice = cut(p.voice, 120) ?? n.voice; n.greeting = cut(p.greeting, 400) ?? n.greeting; n.publicInfo = cut(p.publicInfo, 200) ?? n.publicInfo;
    for (const t of n.topics) { const tp = p.topics?.[t.id]; if (tp) { t.label = cut(tp.label, 80) ?? t.label; t.ok = cut(tp.ok, 600) ?? t.ok; if (t.fail) t.fail = cut(tp.fail, 600) ?? t.fail; } } }
  for (const q of out.quests) { const p = r.quests?.[q.id]; if (!p) continue; q.title = cut(p.title, 80) ?? q.title; q.publicText = cut(p.publicText, 300) ?? q.publicText; for (const o of q.objectives) o.text = cut(p.objectives?.[o.id], 160) ?? o.text; }
  for (const e of out.endings) e.text = cut(r.endings?.[e.id], 800) ?? e.text;
  return out;
}
