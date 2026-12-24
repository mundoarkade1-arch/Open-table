import { COND_TEXT, ITEMS, POWERS, profBonus } from "./data";
import { avgDie, defense, grantXp, mod, visionRadius } from "./character";
import { CLASSES } from "./data";
import { dist, findPath, los, manhattan, revealFog, walkable } from "./map";
import { emit, roll, signal, type Ctx } from "./ctx";
import { RuleError, type Character, type Enemy, type Pos } from "./types";

export const sideBonus = (c: Character, s: Ctx["s"]) => (s.mode === "simple" ? 2 : profBonus(c.level));
const diceSpec = (n: number, sides: string) => `${n}${sides}`;
export function critSpec(spec: string): string { // "d8" → "2d8"; "2d6+2" → "4d6+2"
  const m = /^(\d*)d(\d+)(.*)$/.exec(spec)!; return `${(m[1] === "" ? 1 : Number(m[1])) * 2}d${m[2]}${m[3]}`;
}
export const hasCond = (e: { conditions: { id: string }[] }, id: string) => e.conditions.some((x) => x.id === id);
export function addCond(e: { conditions: { id: string; turns: number }[] }, id: string, turns: number) {
  const f = e.conditions.find((x) => x.id === id); if (f) f.turns = Math.max(f.turns, turns); else e.conditions.push({ id, turns });
}
export const dropCond = (e: { conditions: { id: string }[] }, id: string) => { const i = e.conditions.findIndex((x) => x.id === id); if (i >= 0) e.conditions.splice(i, 1); };

export function weaponOf(ch: Character, id?: string) {
  const it = ch.inventory.find((i) => (id ? i.item === id : i.equipped && ITEMS[i.item].kind === "weapon"));
  if (id && !it) throw new RuleError("no_weapon");
  const def = it ? ITEMS[it.item] : undefined;
  return def && def.kind === "weapon" ? { id: it!.item, ...def } : { id: "desarmado", name: "Punhos", kind: "weapon" as const, dmg: "d4", stat: "for" as const, ranged: false, range: 1, value: 0 };
}

export interface AtkResult { hit: boolean; crit: boolean; roll: ReturnType<Ctx["rng"]["next"]>; total: number }
export function attackRoll(c: Ctx, bonus: number, def: number, adv: boolean, dis: boolean): AtkResult {
  const useAdv = adv && !dis, useDis = dis && !adv;
  const r = roll(c, useAdv || useDis ? "2d20" : "d20");
  const nat = useAdv ? Math.max(...r.dice) : useDis ? Math.min(...r.dice) : r.dice[0];
  const total = nat + bonus;
  return { hit: nat === 20 || (nat !== 1 && total >= def), crit: nat === 20, roll: r, total };
}

type Ref = { kind: "char" | "enemy"; id: string };
const getRef = (c: Ctx, id: string): { kind: "char" | "enemy"; ent: Character | Enemy } => {
  if (c.s.chars[id]) return { kind: "char", ent: c.s.chars[id] };
  if (c.s.enemies[id]) return { kind: "enemy", ent: c.s.enemies[id] };
  throw new RuleError("invalid_target");
};
export const nameOf = (e: Character | Enemy) => e.name;

export function damage(c: Ctx, targetId: string, amount: number, source: string) {
  const { kind, ent } = getRef(c, targetId);
  if (kind === "enemy") {
    const en = ent as Enemy; en.hp = Math.max(0, en.hp - amount);
    emit(c, "damage", { target: en.id, name: en.name, amount, hp: en.hp, hpMax: en.hpMax, source });
    if (en.hp === 0) { en.status = "dead"; emit(c, "enemy.defeated", { enemy: en.id, name: en.name }); signal(c, { type: "enemy_defeated", enemy: en.id }); signal(c, { type: "enemy_defeated", enemy: en.template }); }
  } else {
    const ch = ent as Character;
    if (ch.status === "down" && amount > 0) { ch.deathSaves.fail++; if (needsSaves(c) && ch.deathSaves.fail >= 3) kill(c, ch); return; }
    ch.hp = Math.max(0, ch.hp - amount);
    emit(c, "damage", { target: ch.id, name: ch.name, amount, hp: ch.hp, hpMax: ch.hpMax, source });
    if (ch.hp === 0 && ch.status === "ok") { ch.status = "down"; ch.deathSaves = { ok: 0, fail: 0 }; addCond(ch, "caido", 99); emit(c, "char.down", { char: ch.id, name: ch.name }); }
  }
}
const needsSaves = (c: Ctx) => c.s.mode === "advanced" || c.s.settings.hardcore;
function kill(c: Ctx, ch: Character) { ch.status = "dead"; emit(c, "char.dead", { char: ch.id, name: ch.name }); }

export function healChar(c: Ctx, id: string, amount: number, source: string) {
  const ch = c.s.chars[id]; if (!ch || ch.status === "dead") throw new RuleError("invalid_target");
  ch.hp = Math.min(ch.hpMax, ch.hp + amount);
  if (ch.status === "down" && ch.hp > 0) { ch.status = "ok"; dropCond(ch, "caido"); ch.deathSaves = { ok: 0, fail: 0 }; }
  emit(c, "heal", { target: id, name: ch.name, amount, hp: ch.hp, hpMax: ch.hpMax, source });
}

// ---------- distância e alcance ----------
function inRange(c: Ctx, a: { pos: Pos }, b: { pos: Pos }, range: number): boolean {
  if (c.s.combat?.mode === "simple") return range > 1 || c.s.combat.gap === 0;
  return dist(a.pos, b.pos) <= range && (range <= 1 || los(c.s, a.pos, b.pos));
}
const enemiesAlive = (c: Ctx) => Object.values(c.s.enemies).filter((e) => e.status === "ok" && e.active);
const charsOk = (c: Ctx) => Object.values(c.s.chars).filter((x) => x.status === "ok");

// ---------- ataque ----------
export function charAttack(c: Ctx, ch: Character, targetId: string, weaponId?: string, extra?: { power?: string; preciseBonus?: boolean }) {
  const { kind, ent } = getRef(c, targetId);
  if (kind !== "enemy" || (ent as Enemy).status !== "ok" || !(ent as Enemy).active) throw new RuleError("invalid_target", "Alvo inválido.");
  const en = ent as Enemy; const w = weaponOf(ch, weaponId);
  const range = w.ranged ? w.range ?? 6 : 1;
  if (!inRange(c, ch, en, range)) throw new RuleError("out_of_range", "Alvo fora de alcance.");
  const stat = w.stat ?? "for"; const adv = hasCond(ch, "ajudado") || hasCond(en, "caido") || hasCond(en, "atordoado") || hasCond(en, "cego");
  const adjacent = c.s.combat?.mode === "tactical" && Object.values(c.s.enemies).some((e) => e.status === "ok" && e.active && dist(e.pos, ch.pos) <= 1);
  const dis = hasCond(ch, "cego") || hasCond(ch, "envenenado") || hasCond(ch, "amedrontado") || (!!w.ranged && adjacent);
  const a = attackRoll(c, mod(ch, c.s.mode, stat) + sideBonus(ch, c.s), en.defense, adv, dis);
  dropCond(ch, "ajudado");
  let dmg = 0;
  if (a.hit) {
    const d = roll(c, (a.crit ? critSpec(w.dmg!) : w.dmg!) + "");
    dmg = Math.max(1, d.total + mod(ch, c.s.mode, stat));
    if (extra?.preciseBonus && adv) dmg += roll(c, "d6").total;
  }
  emit(c, "attack", { actor: ch.id, name: ch.name, target: en.id, targetName: en.name, weapon: w.name, roll: a.roll.dice, total: a.total, defense: en.defense, hit: a.hit, crit: a.crit, damage: dmg, advantage: adv && !dis, disadvantage: dis && !adv, power: extra?.power }, "public", ch.id);
  if (a.hit) damage(c, en.id, dmg, ch.name);
}

export function usePower(c: Ctx, ch: Character, powerId: string, targetId?: string) {
  const p = POWERS[powerId]; if (!p || !ch.powers.includes(powerId)) throw new RuleError("unknown_power", "Você não conhece esse poder.");
  if (ch.resource.cur < p.cost) throw new RuleError("no_resource", ch.resource.kind === "mana" ? "Mana insuficiente." : "Fôlego insuficiente.");
  if (p.kind === "attack") {
    if (powerId === "golpe_preciso") { ch.resource.cur -= p.cost; charAttack(c, ch, targetId ?? "", undefined, { power: powerId, preciseBonus: true }); return; }
    const { kind, ent } = getRef(c, targetId ?? ""); const en = ent as Enemy;
    if (kind !== "enemy" || en.status !== "ok" || !en.active) throw new RuleError("invalid_target", "Alvo inválido.");
    if (!inRange(c, ch, en, p.range)) throw new RuleError("out_of_range", "Alvo fora de alcance.");
    ch.resource.cur -= p.cost;
    const a = attackRoll(c, mod(ch, c.s.mode, p.stat) + sideBonus(ch, c.s), en.defense, hasCond(ch, "ajudado") || hasCond(en, "atordoado"), hasCond(ch, "cego"));
    dropCond(ch, "ajudado");
    let dmg = 0; if (a.hit) dmg = Math.max(1, roll(c, a.crit ? critSpec(p.dmg!) : p.dmg!).total + mod(ch, c.s.mode, p.stat));
    emit(c, "attack", { actor: ch.id, name: ch.name, target: en.id, targetName: en.name, weapon: p.name, roll: a.roll.dice, total: a.total, defense: en.defense, hit: a.hit, crit: a.crit, damage: dmg, power: powerId }, "public", ch.id);
    if (a.hit) damage(c, en.id, dmg, ch.name);
    return;
  }
  const tgt = p.self ? ch : c.s.chars[targetId ?? ch.id];
  if (!tgt || tgt.status === "dead") throw new RuleError("invalid_target", "Alvo inválido.");
  if (!p.self && !(c.s.combat?.mode === "simple") && dist(ch.pos, tgt.pos) > p.range) throw new RuleError("out_of_range", "Alvo fora de alcance.");
  ch.resource.cur -= p.cost;
  if (p.kind === "heal") healChar(c, tgt.id, Math.max(1, roll(c, p.heal!).total + mod(ch, c.s.mode, p.stat)), p.name);
  else { addCond(tgt, p.cond!, 2); emit(c, "buff", { actor: ch.id, target: tgt.id, name: tgt.name, condition: p.cond, label: COND_TEXT[p.cond!], power: p.name }, "public", ch.id); }
}

// ---------- combate: início, turnos, fim ----------
export function startCombat(c: Ctx, enemyIds: string[], mode: "simple" | "tactical") {
  const s = c.s; if (s.combat) return;
  const es = enemyIds.map((i) => s.enemies[i]).filter((e) => e && e.status === "ok");
  if (!es.length) return;
  es.forEach((e) => (e.active = true));
  const order = [
    ...Object.values(s.chars).filter((x) => x.status !== "dead").map((x) => ({ ref: x.id, kind: "char" as const, init: roll(c, "d20").total + mod(x, s.mode, "des") })),
    ...es.map((e) => ({ ref: e.id, kind: "enemy" as const, init: roll(c, "d20").total + Math.floor(e.attack / 2) })),
  ].sort((a, b) => b.init - a.init || (a.kind === b.kind ? a.ref.localeCompare(b.ref) : a.kind === "char" ? -1 : 1));
  s.combat = { mode, gap: 1, round: 1, order, turn: -1, actions: { used: false, moved: 0 } };
  emit(c, "combat.started", { mode, order: order.map((o) => ({ ref: o.ref, name: (s.chars[o.ref] ?? s.enemies[o.ref]).name, init: o.init, kind: o.kind })), enemies: es.map((e) => e.id) });
  advance(c);
}

export const currentRef = (s: Ctx["s"]) => (s.combat && s.combat.turn >= 0 ? s.combat.order[s.combat.turn] : null);

function tickEnd(e: { conditions: { id: string; turns: number }[] }) {
  for (const k of e.conditions) if (k.turns < 90) k.turns--;
  e.conditions = e.conditions.filter((k) => k.turns > 0);
}

export function endCurrentTurn(c: Ctx) {
  const cur = currentRef(c.s); if (!cur) return;
  const ent = (c.s.chars[cur.ref] ?? c.s.enemies[cur.ref]) as Character | Enemy; tickEnd(ent);
  advance(c);
}

function advance(c: Ctx) {
  const s = c.s;
  for (let guard = 0; guard < 400 && s.combat; guard++) {
    if (checkEnd(c)) return;
    s.combat.turn++; if (s.combat.turn >= s.combat.order.length) { s.combat.turn = 0; s.combat.round++; }
    s.combat.actions = { used: false, moved: 0 };
    for (const ch of Object.values(s.chars)) ch.usedMove = 0;
    const cur = s.combat.order[s.combat.turn];
    if (cur.kind === "enemy") {
      const en = s.enemies[cur.ref]; if (en.status !== "ok") continue;
      dropCond(en, "esquivando"); enemyTurn(c, en); tickEnd(en); continue;
    }
    const ch = s.chars[cur.ref]; if (ch.status === "dead") continue;
    dropCond(ch, "esquivando");
    if (ch.status === "down") { if (needsSaves(c)) deathSave(c, ch); continue; }
    emit(c, "turn.started", { char: ch.id, name: ch.name, round: s.combat.round }, "public", ch.id);
    return; // vez de um jogador
  }
}

function deathSave(c: Ctx, ch: Character) {
  if (ch.deathSaves.ok >= 3) return;
  const r = roll(c, "d20"); const n = r.dice[0];
  if (n === 20) { ch.hp = 1; ch.status = "ok"; dropCond(ch, "caido"); ch.deathSaves = { ok: 0, fail: 0 }; emit(c, "death.save", { char: ch.id, name: ch.name, roll: n, result: "revive" }); return; }
  if (n >= 10) ch.deathSaves.ok++; else ch.deathSaves.fail += n === 1 ? 2 : 1;
  const result = ch.deathSaves.ok >= 3 ? "stable" : ch.deathSaves.fail >= 3 ? "dead" : n >= 10 ? "ok" : "fail";
  emit(c, "death.save", { char: ch.id, name: ch.name, roll: n, result, ok: ch.deathSaves.ok, fail: ch.deathSaves.fail });
  if (result === "dead") kill(c, ch);
}

function checkEnd(c: Ctx): boolean {
  const s = c.s; if (!s.combat) return true;
  const foes = enemiesAlive(c).filter((e) => s.combat!.order.some((o) => o.ref === e.id));
  if (!foes.length) { victory(c); return true; }
  if (!charsOk(c).length) { defeat(c); return true; }
  return false;
}

function victory(c: Ctx) {
  const s = c.s; const ids = s.combat!.order.filter((o) => o.kind === "enemy").map((o) => o.ref);
  const xp = ids.reduce((t, i) => t + s.enemies[i].xp, 0);
  const members = Object.values(s.chars).filter((x) => x.status !== "dead"); const each = members.length ? Math.floor(xp / members.length) : 0;
  s.combat = null;
  emit(c, "combat.won", { xp, each });
  for (const ch of members) {
    if (ch.status === "down") { ch.status = "ok"; ch.hp = 1; dropCond(ch, "caido"); ch.deathSaves = { ok: 0, fail: 0 }; }
    ch.conditions = ch.conditions.filter((k) => k.turns >= 90);
    const up = grantXp(ch, s.mode, each); if (up) emit(c, "level.up", { char: ch.id, name: ch.name, level: ch.level, hpMax: ch.hpMax });
  }
}

function defeat(c: Ctx) {
  const s = c.s; s.combat = null;
  emit(c, "party.defeated", { hardcore: s.settings.hardcore });
  if (s.settings.hardcore) { s.phase = "ended"; s.ending = "derrota"; emit(c, "campaign.ended", { ending: "derrota", text: "O grupo caiu. A campanha termina aqui." }); return; }
  s.flags["defeats"] = true;
  for (const [i, ch] of Object.values(s.chars).filter((x) => x.status !== "dead").entries()) { ch.status = "ok"; ch.hp = 1; ch.conditions = []; dropCond(ch, "caido"); ch.deathSaves = { ok: 0, fail: 0 }; ch.pos = { ...s.map.spawn[i % s.map.spawn.length] }; }
  for (const e of Object.values(s.enemies)) if (e.status === "ok") { e.hp = e.hpMax; e.active = true; }
  revealFog(s, (id) => visionRadius(s.chars[id]));
  emit(c, "party.retreat", { text: "O grupo desperta na entrada, ferido, e os inimigos se recuperam." });
}

// ---------- IA simples dos inimigos (determinística) ----------
function enemyTurn(c: Ctx, en: Enemy) {
  const s = c.s; const targets = charsOk(c); if (!targets.length) return;
  if (s.combat!.mode === "simple") {
    const pick = [...targets].sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax || a.id.localeCompare(b.id))[0];
    if (!en.ranged && s.combat!.gap > 0) { s.combat!.gap = (s.combat!.gap - 1) as 0 | 1 | 2; emit(c, "enemy.moved", { enemy: en.id, name: en.name, gap: s.combat!.gap }); return; }
    return enemyAttack(c, en, pick);
  }
  const near = [...targets].sort((a, b) => manhattan(a.pos, en.pos) - manhattan(b.pos, en.pos) || a.id.localeCompare(b.id))[0];
  const range = en.ranged ? en.range : 1;
  const canHit = () => dist(en.pos, near.pos) <= range && (range <= 1 || los(s, en.pos, near.pos));
  if (!canHit()) {
    let best: Pos[] | null = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const goal = { x: near.pos.x + dx, y: near.pos.y + dy }; if (!walkable(s, goal, en.id)) continue;
      if (range > 1 && dist(goal, near.pos) < 2) continue;
      const p = findPath(s, en.pos, goal, en.id, 40); if (p && (!best || p.length < best.length)) best = p;
    }
    if (best?.length) { const steps = best.slice(0, en.speed); en.pos = steps[steps.length - 1]; emit(c, "enemy.moved", { enemy: en.id, name: en.name, path: steps.map((p) => [p.x, p.y]) }); }
  }
  if (canHit()) enemyAttack(c, en, near);
}

function enemyAttack(c: Ctx, en: Enemy, ch: Character) {
  const a = attackRoll(c, en.attack, defense(ch, c.s.mode), hasCond(ch, "caido"), hasCond(en, "cego") || hasCond(en, "envenenado"));
  const dmg = a.hit ? Math.max(1, roll(c, a.crit ? critSpec(en.damage) : en.damage).total) : 0;
  emit(c, "attack", { actor: en.id, name: en.name, target: ch.id, targetName: ch.name, weapon: "ataque", roll: a.roll.dice, total: a.total, defense: defense(ch, c.s.mode), hit: a.hit, crit: a.crit, damage: dmg });
  if (a.hit) damage(c, ch.id, dmg, en.name);
}

export { avgDie, CLASSES, diceSpec };
