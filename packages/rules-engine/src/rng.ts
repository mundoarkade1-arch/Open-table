export type Roll = { id: string; spec: string; seed: string; counter: number; dice: number[]; modifier: number; total: number };
export interface Rng { next(spec: string): Roll; readonly counter: number }

// mulberry32: pequeno, rápido e suficiente para jogo (não é criptográfico).
// shortcut: previsível para quem souber a seed; seeds ficam só no servidor. Trocar por CSPRNG se houver aposta real.
function hash(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return (h ^ (h >>> 16)) >>> 0;
}
function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPEC = /^(\d{0,2})d(\d{1,3})([+-]\d{1,3})?$/;

/** Rng por seed. Cada chamada incrementa `counter`; seed + counter reproduzem a rolagem (RNF-08). */
export function createRng(seed: string, startCounter = 0): Rng {
  let counter = startCounter;
  return {
    get counter() { return counter; },
    next(spec: string): Roll {
      const m = SPEC.exec(spec.replace(/\s/g, ""));
      if (!m) throw new Error(`invalid_roll_spec: ${spec}`);
      const count = m[1] === "" ? 1 : Number(m[1]);
      const sides = Number(m[2]);
      const modifier = m[3] ? Number(m[3]) : 0;
      if (count < 1 || count > 20 || sides < 2 || sides > 100) throw new Error(`invalid_roll_spec: ${spec}`);
      const rand = mulberry32(hash(`${seed}:${counter}`));
      const dice = Array.from({ length: count }, () => Math.floor(rand() * sides) + 1);
      const roll: Roll = { id: `${seed}:${counter}`, spec, seed, counter, dice, modifier, total: dice.reduce((a, b) => a + b, 0) + modifier };
      counter += 1;
      return roll;
    },
  };
}

/** Recalcula uma rolagem registrada a partir de seed e counter. */
export function replay(seed: string, counter: number, spec: string): Roll {
  return createRng(seed, counter).next(spec);
}
