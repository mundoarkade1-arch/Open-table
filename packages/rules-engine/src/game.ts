import { createRng } from "./rng";
import { CLASSES, ITEMS, SKILLS, SPECIES } from "./data";
import { avgDie, createCharacter, defense, grantXp, mod, skillBonus, visionRadius } from "./character";
import { addCond, charAttack, currentRef, dropCond, endCurrentTurn, hasCond, healChar, startCombat, usePower } from "./combat";
import { areaAt, dist, findPath, inBounds, isDiscovered, key, revealFog, visibleNow, los } from "./map";
import { emit, roll, signal, type Ctx } from "./ctx";
import { RuleError, type Cmd, type Ev, type GameState, type Trigger, type Character } from "./types";

export interface ApplyResult { state: GameState; events: Ev[] }
const MAX_EXPLORE_STEPS = 12;

export function apply(state0: GameState, cmd: Cmd, user: string): ApplyResult {
  const s = structuredClone(state0);
  const c: Ctx = { s, rng: createRng(s.seed, s.counter), ev: [], sig: [], user };
  run(c, cmd);
  settle(c);
  s.counter = c.rng.counter;
  return { state: s, events: c.ev };
}

const isOwner = (c: Ctx) => c.s.players[c.user]?.role === "owner";
function mine(c: Ctx, id: string, allowDown = false): Character {
  const ch = c.s.chars[id]; if (!ch) throw new RuleError("no_character", "Personagem não encontrado.");
  if (ch.owner !== c.user) throw new RuleError("not_yours", "Esse personagem não é seu.");
  if (ch.status === "dead") throw new RuleError("dead", "Esse personagem morreu.");
  if (ch.status === "down" && !allowDown) throw new RuleError("down", "Você está caído.");
  return ch;
}
function myTurn(c: Ctx, ch: Character) { if (c.s.combat && currentRef(c.s)?.ref !== ch.id) throw new RuleError("not_your_turn", "Não é a sua vez."); }
function spendAction(c: Ctx) { if (c.s.combat) { if (c.s.combat.actions.used) throw new RuleError("action_used", "Você já agiu neste turno."); c.s.combat.actions.used = true; } }
function noCombat(c: Ctx) { if (c.s.combat) throw new RuleError("in_combat", "Não é possível durante o combate."); }
function playing(c: Ctx) { if (c.s.phase !== "play") throw new RuleError("not_playing", "A aventura não está em andamento."); }

function run(c: Ctx, cmd: Cmd) {
  const s = c.s;
  if (!s.players[c.user]) throw new RuleError("forbidden", "Você não faz parte desta campanha.");
  switch (cmd.t) {
    case "createChar": {
      if (s.phase !== "setup") throw new RuleError("not_setup", "Personagens só podem ser criados antes de começar.");
      const id = `c_${c.user.replace(/-/g, "")}`;
      const ch = createCharacter(cmd.draft, s.mode, c.user, id); s.chars[id] = ch;
      emit(c, "char.created", { char: id, name: ch.name, species: ch.species, cls: ch.cls, appearance: ch.appearance }, "public", id);
      return;
    }
    case "begin": {
      if (!isOwner(c)) throw new RuleError("forbidden", "Só o dono da sala pode começar.");
      if (s.phase !== "setup") throw new RuleError("not_setup");
      const list = Object.values(s.chars); if (!list.length) throw new RuleError("no_characters", "Crie ao menos um personagem.");
      s.phase = "play";
      list.forEach((ch, i) => { ch.pos = { ...s.map.spawn[i % s.map.spawn.length] }; });
      for (const q of Object.values(s.quests)) q.state = q.requires?.length ? "blocked" : "accepted";
      revealFog(s, (id) => visionRadius(s.chars[id]));
      emit(c, "adventure.began", { title: s.title, premise: s.premise });
      for (const ch of list) enterAreas(c, ch);
      return;
    }
    case "settings": {
      if (!isOwner(c)) throw new RuleError("forbidden", "Só o dono da sala muda configurações.");
      if (cmd.ai !== undefined) s.settings.ai = !!cmd.ai;
      if (cmd.hardcore !== undefined) { if (s.phase !== "setup") throw new RuleError("not_setup", "Modo perigoso só antes de começar."); s.settings.hardcore = !!cmd.hardcore; }
      emit(c, "settings.changed", { ai: s.settings.ai, hardcore: s.settings.hardcore }); return;
    }
    case "end": {
      if (!isOwner(c)) throw new RuleError("forbidden"); if (s.phase === "ended") return;
      s.phase = "ended"; s.ending = cmd.ending ?? "encerrada"; s.combat = null; emit(c, "campaign.ended", { ending: s.ending, text: "A campanha foi encerrada pelo dono da sala." }); return;
    }
    case "skip": {
      if (!isOwner(c)) throw new RuleError("forbidden"); playing(c);
      const cur = currentRef(s); if (!cur || cur.kind !== "char") throw new RuleError("not_your_turn");
      emit(c, "turn.skipped", { char: cur.ref }); endCurrentTurn(c); return;
    }
    default: break;
  }
  playing(c);
  const ch = mine(c, (cmd as { char: string }).char, cmd.t === "endTurn");
  switch (cmd.t) {
    case "move": return move(c, ch, cmd.to);
    case "interact": noCombat(c); return interact(c, ch, cmd.obj);
    case "search": noCombat(c); return search(c, ch);
    case "ask": noCombat(c); return ask(c, ch, cmd.npc, cmd.topic);
    case "share": return share(c, ch, cmd.fact);
    case "rest": noCombat(c); return rest(c, ch, cmd.kind);
    case "check": noCombat(c); return check(c, ch, cmd.skill, cmd.dc, cmd.tag);
    case "attack": myTurn(c, ch); if (!s.combat) throw new RuleError("no_combat", "Não há combate."); spendAction(c); return charAttack(c, ch, cmd.target, cmd.weapon);
    case "power": { const p = cmd.power; myTurn(c, ch); const needsCombat = ["faisca", "rajada", "golpe_preciso"].includes(p); if (needsCombat && !s.combat) throw new RuleError("no_combat", "Só em combate."); spendAction(c); return usePower(c, ch, p, cmd.target); }
    case "item": { myTurn(c, ch); spendAction(c); return useItem(c, ch, cmd.item, cmd.target); }
    case "equip": { myTurn(c, ch); spendAction(c); return equip(c, ch, cmd.item); }
    case "dodge": myTurn(c, ch); spendAction(c); addCond(ch, "esquivando", 1); emit(c, "dodge", { char: ch.id, name: ch.name }, "public", ch.id); return;
    case "help": { myTurn(c, ch); if (!s.combat) throw new RuleError("no_combat"); spendAction(c); const t = s.chars[cmd.target]; if (!t || t.id === ch.id || t.status === "dead" || dist(t.pos, ch.pos) > 1) throw new RuleError("invalid_target", "Aliado inválido ou longe."); addCond(t, "ajudado", 2); emit(c, "help", { char: ch.id, name: ch.name, target: t.id, targetName: t.name }, "public", ch.id); return; }
    case "endTurn": { if (!s.combat) throw new RuleError("no_combat", "Não há combate."); myTurn(c, ch); emit(c, "turn.ended", { char: ch.id }); endCurrentTurn(c); return; }
  }
}

// ---------- movimento ----------
function move(c: Ctx, ch: Character, to: { x: number; y: number }) {
  const s = c.s; if (!Number.isInteger(to?.x) || !Number.isInteger(to?.y)) throw new RuleError("invalid_input");
  myTurn(c, ch);
  if (s.combat?.mode === "simple") { // em combate simplificado, "to.x" é a faixa desejada (0 corpo a corpo, 1 perto, 2 longe)
    if (s.combat.actions.moved >= 1) throw new RuleError("no_movement", "Você já se moveu neste turno.");
    if (![0, 1, 2].includes(to.x) || Math.abs(to.x - s.combat.gap) !== 1) throw new RuleError("blocked", "Só dá para mudar uma faixa por vez.");
    s.combat.gap = to.x as 0 | 1 | 2; s.combat.actions.moved = 1; emit(c, "gap.changed", { char: ch.id, name: ch.name, gap: s.combat.gap }, "public", ch.id); return;
  }
  if (!inBounds(s.map, to.x, to.y)) throw new RuleError("blocked", "Fora do mapa.");
  const heavy = ch.inventory.some((i) => i.equipped && ITEMS[i.item].heavy);
  const speed = s.combat ? (heavy ? 4 : 6) - s.combat.actions.moved : MAX_EXPLORE_STEPS;
  const path = findPath(s, ch.pos, to, ch.id, 60);
  if (!path) throw new RuleError("blocked", "Não há caminho até lá.");
  if (path.length === 0) return;
  if (path.length > speed) throw new RuleError("too_far", s.combat ? "Movimento insuficiente neste turno." : "Muito longe; mova em etapas menores.");
  const from = { ...ch.pos }; ch.pos = { ...to }; if (s.combat) s.combat.actions.moved += path.length;
  emit(c, "move.applied", { char: ch.id, name: ch.name, from: [from.x, from.y], path: path.map((p) => [p.x, p.y]) }, "public", ch.id);
  const added = revealFog(s, (id) => visionRadius(s.chars[id])); if (added) emit(c, "fog.revealed", { cells: added });
  enterAreas(c, ch);
}
function enterAreas(c: Ctx, ch: Character) {
  for (const a of areaAt(c.s.map, ch.pos)) { const k = `area:${a}`; if (!c.s.flags[k]) { c.s.flags[k] = true; const def = c.s.map.areas.find((x) => x.id === a); emit(c, "area.entered", { char: ch.id, area: a, name: def?.name }); } signal(c, { type: "enter_area", area: a }); }
}

// ---------- mundo: objetos, busca, diálogo ----------
function interact(c: Ctx, ch: Character, objId: string) {
  const o = c.s.objects[objId]; if (!o || o.hidden) throw new RuleError("invalid_target", "Não há nada assim aqui.");
  if (dist(ch.pos, o.pos) > 1) throw new RuleError("too_far", "Chegue mais perto.");
  const base = { char: ch.id, name: ch.name, obj: o.id, kind: o.kind };
  if (o.kind === "door") {
    if (o.open) throw new RuleError("already", "A porta já está aberta.");
    if (o.locked) {
      const hasKey = o.key && ch.inventory.some((i) => i.item === o.key && i.qty > 0);
      if (!hasKey) { emit(c, "door.locked", base, "public", ch.id); return; }
      o.locked = false;
    }
    o.open = true; emit(c, "door.opened", base, "public", ch.id); revealFog(c.s, (id) => visionRadius(c.s.chars[id]));
  } else if (o.kind === "chest") {
    if (o.looted) throw new RuleError("already", "Já foi saqueado.");
    if (o.locked) { const hasKey = o.key && ch.inventory.some((i) => i.item === o.key); if (!hasKey) { emit(c, "door.locked", base, "public", ch.id); return; } o.locked = false; }
    o.looted = true; const got = o.loot ?? [];
    for (const it of got) { const f = ch.inventory.find((x) => x.item === it.item); if (f) f.qty += it.qty; else ch.inventory.push({ item: it.item, qty: it.qty }); signal(c, { type: "item_acquired", item: it.item }); }
    if (o.copper) ch.copper += o.copper;
    emit(c, "chest.opened", { ...base, items: got.map((i) => ({ item: i.item, name: ITEMS[i.item]?.name ?? i.item, qty: i.qty })), copper: o.copper ?? 0 }, "public", ch.id);
  } else if (o.kind === "lever") {
    if (o.open) throw new RuleError("already", "Já foi acionada."); o.open = true; if (o.sets) { c.s.flags[o.sets] = true; signal(c, { type: "flag", flag: o.sets }); }
    emit(c, "lever.pulled", base, "public", ch.id);
  } else emit(c, "note.read", { ...base, text: o.text ?? "" }, "public", ch.id);
  signal(c, { type: "interact", obj: o.id });
}

function search(c: Ctx, ch: Character) {
  const r = roll(c, "d20"); const total = r.dice[0] + skillBonus(ch, c.s.mode, "investigacao"); let found = 0;
  for (const o of Object.values(c.s.objects)) {
    if (!o.hidden || dist(o.pos, ch.pos) > 3 || !los(c.s, ch.pos, o.pos)) continue;
    if (total >= (o.revealDc ?? 12)) { o.hidden = false; found++; emit(c, "object.revealed", { obj: o.id, kind: o.kind, pos: [o.pos.x, o.pos.y], char: ch.id, name: ch.name }, "public", ch.id); }
  }
  emit(c, "search", { char: ch.id, name: ch.name, roll: r.dice[0], total, found }, "public", ch.id);
  if (found) revealFog(c.s, (id) => visionRadius(c.s.chars[id]));
}

function ask(c: Ctx, ch: Character, npcId: string, topicId: string) {
  const n = c.s.npcs[npcId]; if (!n || !n.alive) throw new RuleError("invalid_target", "Ninguém para conversar.");
  if (dist(ch.pos, n.pos) > 2) throw new RuleError("too_far", "Chegue mais perto.");
  signal(c, { type: "talk_to", npc: n.id });
  if (topicId === "") { emit(c, "npc.greeting", { npc: n.id, name: n.name, text: n.greeting, char: ch.id }, "public", ch.id); return; }
  const t = n.topics.find((x) => x.id === topicId); if (!t) throw new RuleError("invalid_topic", "Assunto desconhecido.");
  const flag = `ask:${n.id}:${t.id}:${ch.owner}`;
  if (t.once && c.s.flags[flag]) { emit(c, "npc.nothing_new", { npc: n.id, name: n.name, char: ch.id }, "public", ch.id); return; }
  let success = true; let r;
  if (t.check) { r = roll(c, "d20"); success = r.dice[0] + skillBonus(ch, c.s.mode, t.check.skill) >= t.check.dc || r.dice[0] === 20; }
  c.s.flags[flag] = true;
  n.attitude[ch.owner] = (n.attitude[ch.owner] ?? 0) + (success ? 5 : -2);
  const text = success ? t.ok : t.fail ?? "…não diz nada de útil.";
  const learned = success && t.fact && c.s.facts[t.fact];
  let vis: "public" | "player" = "public"; let to: string[] | undefined;
  if (learned) { const f = c.s.facts[t.fact!]; const who = t.shared ? Object.keys(c.s.players) : [ch.owner]; for (const u of who) if (!f.knownBy.includes(u)) f.knownBy.push(u); if (!t.shared) { vis = "player"; to = [ch.owner]; } }
  n.memories.push(`${ch.name} perguntou "${t.label}" (${success ? "obteve resposta" : "sem sucesso"})`);
  emit(c, "npc.topic", { npc: n.id, name: n.name, topic: t.id, label: t.label, text, success, roll: r ? { die: r.dice[0], skill: t.check!.skill, dc: t.check!.dc, total: r.dice[0] + skillBonus(ch, c.s.mode, t.check!.skill) } : null, fact: learned ? t.fact : null, char: ch.id, charName: ch.name }, vis, ch.id, to);
  if (success) signal(c, { type: "topic", npc: n.id, topic: t.id });
}

function share(c: Ctx, ch: Character, factId: string) {
  const f = c.s.facts[factId]; if (!f || !f.knownBy.includes(ch.owner)) throw new RuleError("unknown_fact", "Você não conhece isso.");
  f.knownBy = Object.keys(c.s.players); emit(c, "fact.shared", { fact: f.id, text: f.text, char: ch.id, name: ch.name }, "public", ch.id);
}

function rest(c: Ctx, ch: Character, kind: "short" | "long") {
  const s = c.s; const day = s.day;
  if (kind === "short") {
    const fl = `short:${day}:${ch.id}`; if (s.flags[fl]) throw new RuleError("already_rested", "Você já fez um descanso curto hoje.");
    s.flags[fl] = true; if (ch.status === "ok") { const heal = Math.max(1, avgDie(CLASSES[ch.cls].hitDie) + mod(ch, s.mode, "vig")); ch.hp = Math.min(ch.hpMax, ch.hp + heal); }
    ch.resource.cur = Math.min(ch.resource.max, ch.resource.cur + Math.ceil(ch.resource.max / 2));
    emit(c, "rest", { char: ch.id, name: ch.name, kind, hp: ch.hp }, "public", ch.id); return;
  }
  const fl = `long:${day}:${ch.id}`; if (s.flags[fl]) throw new RuleError("already_rested", "Você já descansou hoje; espere os outros.");
  s.flags[fl] = true; ch.hp = ch.hpMax; ch.resource.cur = ch.resource.max; ch.conditions = []; if (ch.status === "down") { ch.status = "ok"; ch.deathSaves = { ok: 0, fail: 0 }; }
  emit(c, "rest", { char: ch.id, name: ch.name, kind, hp: ch.hp }, "public", ch.id);
  if (Object.values(s.chars).filter((x) => x.status !== "dead").every((x) => s.flags[`long:${day}:${x.id}`])) { s.day++; emit(c, "day.advanced", { day: s.day }); }
}

function check(c: Ctx, ch: Character, skill: string, dcIn: number, tag?: string) {
  if (!SKILLS[skill]) throw new RuleError("invalid_skill"); const dc = Math.min(25, Math.max(5, Math.round(dcIn)));
  const r = roll(c, "d20"); const bonus = skillBonus(ch, c.s.mode, skill); const total = r.dice[0] + bonus; const success = total >= dc || r.dice[0] === 20;
  emit(c, "check", { char: ch.id, name: ch.name, skill, die: r.dice[0], bonus, total, dc, success, tag: tag ?? null }, "public", ch.id);
}

function useItem(c: Ctx, ch: Character, itemId: string, targetId?: string) {
  const inv = ch.inventory.find((i) => i.item === itemId && i.qty > 0); const def = ITEMS[itemId];
  if (!inv || !def || def.kind !== "consumable") throw new RuleError("invalid_item", "Item não pode ser usado.");
  const t = c.s.chars[targetId ?? ch.id]; if (!t || t.status === "dead") throw new RuleError("invalid_target");
  if (t.id !== ch.id && dist(t.pos, ch.pos) > 1) throw new RuleError("too_far", "O aliado está longe.");
  inv.qty--; if (inv.qty === 0) ch.inventory.splice(ch.inventory.indexOf(inv), 1);
  if (def.heal) healChar(c, t.id, roll(c, def.heal).total, def.name);
}

function equip(c: Ctx, ch: Character, itemId: string) {
  const it = ch.inventory.find((i) => i.item === itemId); const d = ITEMS[itemId];
  if (!it || !d || !["weapon", "armor", "shield"].includes(d.kind)) throw new RuleError("invalid_item", "Item não pode ser equipado.");
  if (it.equipped) { it.equipped = false; emit(c, "unequip", { char: ch.id, item: itemId }, "public", ch.id); return; }
  for (const o of ch.inventory) if (o.equipped && ITEMS[o.item].kind === d.kind) o.equipped = false;
  it.equipped = true; emit(c, "equip", { char: ch.id, name: ch.name, item: itemId, itemName: d.name }, "public", ch.id);
}

// ---------- gatilhos: missões, eventos, finais ----------
const same = (t: Trigger, g: Trigger): boolean => {
  if (t.type !== g.type) return false;
  switch (t.type) {
    case "enter_area": return t.area === (g as typeof t).area;
    case "talk_to": return t.npc === (g as typeof t).npc;
    case "topic": return t.npc === (g as typeof t).npc && t.topic === (g as typeof t).topic;
    case "item_acquired": return t.item === (g as typeof t).item;
    case "enemy_defeated": return t.enemy === (g as typeof t).enemy;
    case "flag": return t.flag === (g as typeof t).flag;
    case "interact": return t.obj === (g as typeof t).obj;
  }
};

export function settle(c: Ctx) {
  const s = c.s;
  for (let guard = 0; c.sig.length && guard < 200; guard++) {
    const sg = c.sig.shift()!;
    for (const q of Object.values(s.quests)) {
      if (q.state === "blocked" || q.state === "completed" || q.state === "failed") continue;
      if (q.failIf && same(q.failIf, sg)) { q.state = "failed"; emit(c, "quest.updated", { quest: q.id, title: q.title, state: "failed" }); continue; }
      let changed = false;
      for (const o of q.objectives) if (!o.done && same(o.trigger, sg)) { o.done = true; changed = true; emit(c, "quest.objective", { quest: q.id, title: q.title, objective: o.id, text: o.text }); }
      if (!changed) continue;
      if (q.state === "accepted") q.state = "in_progress";
      if (q.objectives.every((o) => o.done)) completeQuest(c, q.id);
      else emit(c, "quest.updated", { quest: q.id, title: q.title, state: q.state });
    }
    for (const e of s.events) {
      if (e.fired && e.once) continue; if (!same(e.when, sg)) continue; e.fired = true;
      for (const ef of e.effects) {
        if (ef.type === "flag" && ef.flag) { s.flags[ef.flag] = true; signal(c, { type: "flag", flag: ef.flag }); }
        else if (ef.type === "say") emit(c, "world.say", { text: ef.text ?? "" });
        else if (ef.type === "spawn") for (const i of ef.enemies ?? []) { const en = s.enemies[i]; if (en) { en.active = true; emit(c, "enemy.appeared", { enemy: en.id, name: en.name, pos: [en.pos.x, en.pos.y] }); } }
        else if (ef.type === "start_combat" && !s.combat && s.phase === "play") startCombat(c, ef.enemies ?? [], ef.mode ?? "tactical");
      }
    }
  }
  if (s.phase === "play") for (const e of s.endings) if (s.flags[e.flag]) { s.phase = "ended"; s.ending = e.id; s.combat = null; emit(c, "campaign.ended", { ending: e.id, text: e.text }); break; }
}

function completeQuest(c: Ctx, id: string) {
  const s = c.s; const q = s.quests[id]; q.state = "completed";
  const members = Object.values(s.chars).filter((x) => x.status !== "dead");
  emit(c, "quest.updated", { quest: id, title: q.title, state: "completed", xp: q.xp, copper: q.rewardCopper ?? 0 });
  const each = members.length ? Math.floor(q.xp / members.length) : 0;
  for (const m of members) { m.copper += Math.floor((q.rewardCopper ?? 0) / members.length); gx(c, m, each); }
  for (const f of q.setsFlags ?? []) { s.flags[f] = true; signal(c, { type: "flag", flag: f }); }
  for (const o of Object.values(s.quests)) if (o.state === "blocked" && o.requires?.every((r) => s.quests[r]?.state === "completed")) { o.state = "accepted"; emit(c, "quest.updated", { quest: o.id, title: o.title, state: "accepted" }); }
}
function gx(c: Ctx, m: Character, xp: number) { const up = grantXp(m, c.s.mode, xp); if (up) emit(c, "level.up", { char: m.id, name: m.name, level: m.level, hpMax: m.hpMax }); }

// ---------- visão filtrada por jogador (nada privado sai daqui) ----------
export function viewFor(s: GameState, user: string) {
  const owner = s.players[user]?.role === "owner";
  const now = s.phase === "play" ? visibleNow(s, (id) => visionRadius(s.chars[id])) : new Set<string>();
  const rows = s.map.rows.map((r, y) => [...r].map((ch, x) => (isDiscovered(s, x, y) ? ch : "?")).join(""));
  const own = Object.values(s.chars).find((x) => x.owner === user);
  const chars = Object.fromEntries(Object.values(s.chars).map((x) => [x.id, x.owner === user
    ? { ...x, defense: defense(x, s.mode) }
    : { id: x.id, owner: x.owner, name: x.name, species: x.species, cls: x.cls, level: x.level, hp: x.hp, hpMax: x.hpMax, status: x.status, conditions: x.conditions, pos: x.pos, appearance: x.appearance }]));
  const enemies = Object.values(s.enemies).filter((e) => e.active && e.status === "ok" && now.has(key(e.pos))).map((e) => ({ id: e.id, name: e.name, pos: e.pos, hp: e.hp, hpMax: e.hpMax, conditions: e.conditions }));
  const npcs = Object.values(s.npcs).filter((n) => now.has(key(n.pos)) || n.alive === false).map((n) => ({ id: n.id, name: n.name, role: n.role, pos: n.pos, publicInfo: n.publicInfo, alive: n.alive, topics: own && dist(own.pos, n.pos) <= 2 ? n.topics.map((t) => ({ id: t.id, label: t.label, used: !!(t.once && s.flags[`ask:${n.id}:${t.id}:${user}`]) })) : [] }));
  const objects = Object.values(s.objects).filter((o) => !o.hidden && isDiscovered(s, o.pos.x, o.pos.y)).map((o) => ({ id: o.id, kind: o.kind, pos: o.pos, open: !!o.open, locked: !!o.locked, looted: !!o.looted }));
  const quests = Object.values(s.quests).filter((q) => q.state !== "blocked").map((q) => ({ id: q.id, title: q.title, text: q.publicText, state: q.state, objectives: q.objectives.filter((o) => o.visible || o.done).map((o) => ({ text: o.text, done: o.done })) }));
  const facts = Object.values(s.facts).filter((f) => f.knownBy.includes(user)).map((f) => ({ id: f.id, text: f.text, shared: f.knownBy.length === Object.keys(s.players).length }));
  const cur = currentRef(s);
  return {
    title: s.title, premise: s.premise, tone: s.tone, mode: s.mode, phase: s.phase, ending: s.ending ?? null, day: s.day, you: user, isOwner: owner,
    players: s.players, settings: s.settings, map: { id: s.map.id, name: s.map.name, w: s.map.w, h: s.map.h, rows, visible: [...now] },
    chars, myChar: own?.id ?? null, enemies, npcs, objects, quests, facts, chronicle: s.chronicle,
    combat: s.combat ? { mode: s.combat.mode, gap: s.combat.gap, round: s.combat.round, order: s.combat.order.map((o) => ({ ref: o.ref, kind: o.kind, name: (s.chars[o.ref] ?? s.enemies[o.ref]).name })), current: cur?.ref ?? null, actions: s.combat.actions } : null,
  };
}
export { hasCond, dropCond };
