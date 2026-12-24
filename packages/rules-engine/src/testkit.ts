// Utilitários de teste: bots que jogam pelo mesmo caminho dos jogadores (apply).
import { initGame } from "./blueprint";
import { ADVENTURES } from "./adventures";
import { apply, currentRef } from "./index";
import { findPath, dist } from "./map";
import { ITEMS } from "./data";
import type { Cmd, CharDraft, Ev, GameState, Pos } from "./types";

export const U = { a: "00000000-0000-4000-8000-00000000000a", b: "00000000-0000-4000-8000-00000000000b", c: "00000000-0000-4000-8000-00000000000c" };
export const cid = (u: string) => `c_${u.replace(/-/g, "")}`;
export const look = { body: "b1", hair: "h1", hairColor: "#3b2a1a", outfit: "o1", accessory: "a0" };
export const DRAFTS: Record<string, CharDraft> = {
  guardiao: { name: "Brenn", species: "montanhes", cls: "guardiao", attrs: { corpo: 3, agilidade: 1, mente: 0, presenca: 2 }, appearance: look, backstory: "Ex-soldado." },
  arcanista: { name: "Lyra", species: "brumoso", cls: "arcanista", attrs: { corpo: 0, agilidade: 2, mente: 3, presenca: 1 }, appearance: look, backstory: "Estudiosa." },
  andarilho: { name: "Tomás", species: "humano", cls: "andarilho", attrs: { corpo: 2, agilidade: 1, mente: 3, presenca: 0 }, appearance: look, backstory: "Curandeiro." },
};

export class Sim {
  s: GameState; log: Ev[] = []; cmds: { cmd: Cmd; user: string }[] = [];
  constructor(adv: string, public seed = "t1", users: string[] = [U.a, U.b, U.c], mode: "simple" | "advanced" = "simple") {
    const players: GameState["players"] = {}; users.forEach((u, i) => (players[u] = { name: `p${i}`, role: i === 0 ? "owner" : "player" }));
    this.s = initGame(ADVENTURES[adv](), mode, players, seed);
  }
  do(cmd: Cmd, user: string) { const r = apply(this.s, cmd, user); this.s = r.state; this.log.push(...r.events); this.cmds.push({ cmd, user }); return r.events; }
  try(cmd: Cmd, user: string) { try { return this.do(cmd, user); } catch (e) { return e as Error; } }
  setup(classes: string[]) { classes.forEach((k, i) => this.do({ t: "createChar", draft: DRAFTS[k] }, Object.values(U)[i])); this.do({ t: "begin" }, U.a); }
  types() { return this.log.map((e) => e.type); }

  /** Anda até `target` em etapas (exploração: ≤12 passos por comando). */
  walk(user: string, target: Pos) {
    const ch = this.s.chars[cid(user)];
    for (let g = 0; g < 20 && !(ch.pos.x === target.x && ch.pos.y === target.y); g++) {
      const cur = this.s.chars[cid(user)];
      const p = findPath(this.s, cur.pos, target, cur.id, 200); if (p && p.length === 0) return; if (!p) throw new Error(`sem caminho de ${cur.pos.x},${cur.pos.y} a ${target.x},${target.y}`);
      this.do({ t: "move", char: cur.id, to: p[Math.min(p.length, 12) - 1] }, user);
      if (this.s.combat) return;
    }
  }
  /** Reúne os personagens vivos perto de um ponto (cada um numa célula livre ao redor). */
  gather(except: string, around: Pos) {
    for (const c of Object.values(this.s.chars)) { if (c.owner === except || c.status !== 'ok') continue; for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, 1], [1, 1], [-1, -1]]) { try { this.walk(c.owner, { x: around.x + dx, y: around.y + dy }); if (c.pos.x === around.x + dx && c.pos.y === around.y + dy) break; } catch { /* tenta a próxima célula */ } } }
  }
  /** Combate automático: ataca o mais próximo, cura-se, termina o turno. */
  fight(limit = 600) {
    for (let g = 0; g < limit && this.s.combat; g++) {
      const cur = currentRef(this.s)!; const ch = this.s.chars[cur.ref]; const u = ch.owner;
      const foes = Object.values(this.s.enemies).filter((e) => e.active && e.status === "ok");
      if (!foes.length) break;
      const near = [...foes].sort((a, b) => dist(a.pos, ch.pos) - dist(b.pos, ch.pos))[0];
      const id = ch.id; const hasPot = ch.inventory.some((i) => i.item === "pocao_cura");
      if (ch.hp <= ch.hpMax * 0.4 && hasPot) this.try({ t: "item", char: id, item: "pocao_cura" }, u);
      else if (ch.powers.includes("faisca") && ch.resource.cur >= 1) { const r = this.try({ t: "power", char: id, power: "faisca", target: near.id }, u); if (r instanceof Error) this.approach(ch.id, near.pos, 5); }
      else {
        if (this.s.combat!.mode === "simple") { if (this.s.combat!.gap > 0 && this.s.combat!.actions.moved === 0) this.try({ t: "move", char: id, to: { x: this.s.combat!.gap - 1, y: 0 } }, u); }
        else this.approach(id, near.pos, 1);
        this.try({ t: "attack", char: id, target: near.id }, u);
      }
      if (this.s.combat && currentRef(this.s)?.ref === id) this.try({ t: "endTurn", char: id }, u);
    }
  }
  private approach(id: string, to: Pos, range: number) {
    const ch = this.s.chars[id]; if (!this.s.combat || this.s.combat.mode !== "tactical" || dist(ch.pos, to) <= range) return;
    let best: Pos[] | null = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = findPath(this.s, ch.pos, { x: to.x + dx, y: to.y + dy }, id, 80); if (p && (!best || p.length < best.length)) best = p; }
    if (!best?.length) return; const left = 6 - this.s.combat.actions.moved; const step = best.slice(0, left); if (step.length) this.try({ t: "move", char: id, to: step[step.length - 1] }, ch.owner);
  }
  /** Garante vitória em lutas: reinicia o combate (derrota → retorno) até vencer. */
  win(limit = 8) { for (let i = 0; i < limit && this.s.combat; i++) this.fight(); }
}
export const itemName = (i: string) => ITEMS[i]?.name;
