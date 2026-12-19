import { describe, expect, it } from "vitest";
import { createRng, replay } from "./rng";

describe("rng", () => {
  it("mesma seed gera a mesma sequência", () => {
    const a = createRng("s1"), b = createRng("s1");
    for (let i = 0; i < 50; i++) expect(a.next("d20").dice).toEqual(b.next("d20").dice);
  });
  it("seeds diferentes divergem", () => {
    const a = Array.from({ length: 20 }, () => createRng("a").next("d20").total);
    const b = createRng("b"); const bs = Array.from({ length: 20 }, () => b.next("d20").total);
    expect(bs).not.toEqual(a.map(() => a[0]));
  });
  it("replay reproduz a rolagem registrada (RNF-08)", () => {
    const r = createRng("camp-1"); r.next("d20"); const third = (r.next("d20"), r.next("2d6+3"));
    expect(replay("camp-1", 2, "2d6+3")).toEqual(third);
  });
  it("aplica modificador e limites do dado", () => {
    const r = createRng("m");
    for (let i = 0; i < 500; i++) { const x = r.next("d20+3"); expect(x.dice[0]).toBeGreaterThanOrEqual(1); expect(x.dice[0]).toBeLessThanOrEqual(20); expect(x.total).toBe(x.dice[0] + 3); }
  });
  it("d20 é plausivelmente uniforme (10.000 rolagens)", () => {
    const r = createRng("dist"); const n = 10000; const c = new Array(21).fill(0);
    for (let i = 0; i < n; i++) c[r.next("d20").dice[0]]++;
    const exp = n / 20; const chi = c.slice(1).reduce((s, o) => s + (o - exp) ** 2 / exp, 0);
    expect(chi).toBeLessThan(43.8); // qui-quadrado, 19 gl, p≈0,001
  });
  it("rejeita especificações inválidas", () => {
    const r = createRng("x");
    for (const bad of ["", "d", "20", "d1", "99d6", "d20++1", "d20;drop"]) expect(() => r.next(bad)).toThrow(/invalid_roll_spec/);
  });
});
