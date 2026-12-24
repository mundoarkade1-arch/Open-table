import { createRng, type Rng } from "./rng";
import { ADV_ATTRS, CLASSES, ITEMS, POINT_COST, POWERS, SIMPLE_ATTRS, SIMPLE_MAP, SKILLS, SPECIES, XP_TABLE, profBonus } from "./data";
import { RuleError, type CharDraft, type Character, type Mode } from "./types";

export const attrKey = (mode: Mode, a: string) => (mode === "simple" ? SIMPLE_MAP[a] ?? a : a);
/** Modificador de um atributo avançado (for/des/...) conforme o modo do jogo. */
export function mod(c: Character, mode: Mode, a: string): number {
  const v = c.attrs[attrKey(mode, a)] ?? (mode === "simple" ? 0 : 10);
  return mode === "simple" ? v : Math.floor((v - 10) / 2);
}

export function armorBonus(c: Character, mode: Mode): number {
  let ac = 0; let cap = Infinity;
  for (const it of c.inventory) {
    if (!it.equipped) continue; const d = ITEMS[it.item];
    if (d.kind === "armor") { ac += d.ac!; cap = Math.min(cap, d.dexCap ?? Infinity); }
    if (d.kind === "shield") ac += d.ac!;
  }
  const dex = Math.min(mod(c, mode, "des"), cap === Infinity ? 99 : cap);
  return ac + dex;
}
export const defense = (c: Character, mode: Mode) => 10 + armorBonus(c, mode) + (c.conditions.some((x) => x.id === "protegido") ? 2 : 0) + (c.conditions.some((x) => x.id === "esquivando") ? 2 : 0);
export const resourceMax = (cls: string, lvl: number, c: Character, mode: Mode) => (CLASSES[cls].resource === "folego" ? 3 + Math.floor(lvl / 4) : Math.max(2, 2 + mod(c, mode, "int") + lvl));
export const avgDie = (d: number) => Math.floor(d / 2) + 1;
export const visionRadius = (c: Character) => SPECIES[c.species]?.vision ?? 6;

export function levelFor(xp: number): number { let l = 1; for (let i = 0; i < XP_TABLE.length; i++) if (xp >= XP_TABLE[i]) l = i + 1; return l; }

export function pointBuyCost(attrs: Record<string, number>): number {
  return ADV_ATTRS.reduce((s, a) => s + (POINT_COST[attrs[a]] ?? 999), 0);
}

export function createCharacter(draft: CharDraft, mode: Mode, owner: string, id: string): Character {
  const name = (draft.name ?? "").trim();
  if (name.length < 2 || name.length > 30) throw new RuleError("invalid_name", "Nome deve ter de 2 a 30 caracteres.");
  const sp = SPECIES[draft.species]; const cl = CLASSES[draft.cls];
  if (!sp) throw new RuleError("invalid_species"); if (!cl) throw new RuleError("invalid_class");
  const attrs: Record<string, number> = {};
  if (mode === "advanced") {
    for (const a of ADV_ATTRS) { const v = draft.attrs?.[a]; if (!Number.isInteger(v) || v < 8 || v > 15) throw new RuleError("invalid_attrs", `Atributo ${a} deve ser 8 a 15.`); attrs[a] = v; }
    if (pointBuyCost(attrs) > 27) throw new RuleError("too_many_points", "Pontos de atributo acima de 27.");
    for (const [a, b] of Object.entries(sp.bonus)) attrs[a] += b;
    if (draft.species === "humano") {
      const extra = [...new Set(draft.bonusAttrs ?? [])];
      if (extra.length !== 2 || extra.some((a) => !ADV_ATTRS.includes(a as never))) throw new RuleError("invalid_bonus", "Humano: escolha 2 atributos diferentes para +1.");
      extra.forEach((a) => (attrs[a] += 1));
    }
  } else {
    const vals = SIMPLE_ATTRS.map((a) => draft.attrs?.[a]).sort();
    if (JSON.stringify(vals) !== JSON.stringify([0, 1, 2, 3])) throw new RuleError("invalid_attrs", "Distribua os valores 3, 2, 1 e 0 entre os 4 atributos.");
    for (const a of SIMPLE_ATTRS) attrs[a] = draft.attrs[a];
  }
  const skillPool = Object.keys(SKILLS);
  const chosen = new Set<string>(cl.skills.slice(0, 2));
  for (const s of draft.skills ?? []) if (skillPool.includes(s) && chosen.size < (mode === "simple" ? 2 : 4)) chosen.add(s);
  const powers = draft.cls === "arcanista" ? (draft.powers?.length ? draft.powers : cl.powers.slice(0, 3)) : cl.powers;
  if (powers.length > 3 || powers.some((p) => !cl.powers.includes(p))) throw new RuleError("invalid_powers");
  const c: Character = {
    id, owner, name, species: draft.species, cls: draft.cls, level: 1, xp: 0, attrs, hp: 1, hpMax: 1,
    resource: { kind: cl.resource, cur: 0, max: 0 }, skills: [...chosen], powers,
    inventory: cl.start.map((s) => ({ item: s.item, qty: 1, equipped: s.equipped })), copper: 5000, conditions: [],
    appearance: draft.appearance, backstory: (draft.backstory ?? "").slice(0, 800), status: "ok", deathSaves: { ok: 0, fail: 0 }, pos: { x: 0, y: 0 }, band: 1, usedMove: 0,
  };
  // aparência: só valores curtos alfanuméricos/cor (evita injeção na interface)
  for (const k of ["body", "hair", "outfit", "accessory"] as const) if (!/^[a-z0-9_-]{1,20}$/i.test(c.appearance?.[k] ?? "")) throw new RuleError("invalid_appearance");
  if (!/^#[0-9a-f]{6}$/i.test(c.appearance.hairColor ?? "")) throw new RuleError("invalid_appearance");
  c.hpMax = Math.max(1, cl.hitDie + mod(c, mode, "vig")); c.hp = c.hpMax;
  c.resource.max = resourceMax(draft.cls, 1, c, mode); c.resource.cur = c.resource.max;
  return c;
}

/** Aplica ganho de XP e sobe de nível (vida e recurso). Devolve níveis ganhos. */
export function grantXp(c: Character, mode: Mode, amount: number): number {
  c.xp += amount; const target = levelFor(c.xp); let gained = 0;
  while (c.level < target) {
    c.level++; gained++;
    const cl = CLASSES[c.cls]; const gain = Math.max(1, avgDie(cl.hitDie) + mod(c, mode, "vig"));
    c.hpMax += gain; c.hp += gain;
    if (mode === "advanced" && (c.level === 4 || c.level === 8)) { const k = "for"; c.attrs[attrKey(mode, k)] = (c.attrs[attrKey(mode, k)] ?? 10) + 1; }
    c.resource.max = resourceMax(c.cls, c.level, c, mode); c.resource.cur = Math.min(c.resource.max, c.resource.cur + 1);
  }
  return gained;
}

export const skillBonus = (c: Character, mode: Mode, skill: string) => {
  const attr = SKILLS[skill]; if (!attr) throw new RuleError("invalid_skill");
  return mod(c, mode, attr) + (c.skills.includes(skill) ? (mode === "simple" ? 2 : profBonus(c.level)) : 0);
};
export const rngFor = (seed: string, counter: number): Rng => createRng(seed, counter);
export { POWERS };
