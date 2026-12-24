import type { GameState, MapDef, Pos } from "./types";

// Legenda: # parede · . piso · , grama · ~ água (bloqueia passo, não a visão) · T árvore (bloqueia passo) · espaço = vazio
const BLOCK_MOVE = new Set(["#", "~", "T", " "]);
const BLOCK_SIGHT = new Set(["#", " "]);

export const key = (p: Pos) => `${p.x},${p.y}`;
export const inBounds = (m: MapDef, x: number, y: number) => x >= 0 && y >= 0 && x < m.w && y < m.h;
export const tile = (m: MapDef, x: number, y: number) => (inBounds(m, x, y) ? m.rows[y][x] ?? " " : " ");
export const dist = (a: Pos, b: Pos) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); // Chebyshev
export const manhattan = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function validateMap(m: MapDef): string[] {
  const errs: string[] = [];
  if (m.rows.length !== m.h) errs.push("altura do mapa difere de rows");
  m.rows.forEach((r, i) => r.length !== m.w && errs.push(`linha ${i} tem ${r.length} colunas, esperado ${m.w}`));
  if (!m.spawn.length) errs.push("mapa sem pontos de entrada");
  for (const s of m.spawn) if (BLOCK_MOVE.has(tile(m, s.x, s.y))) errs.push(`spawn em ${key(s)} está bloqueado`);
  return errs;
}

function occupied(s: GameState, p: Pos, except?: string, passSide?: "char" | "enemy"): boolean {
  if (passSide !== "char") for (const c of Object.values(s.chars)) if (c.id !== except && c.status !== "dead" && c.pos.x === p.x && c.pos.y === p.y && s.phase === "play") return true;
  if (passSide !== "enemy") for (const e of Object.values(s.enemies)) if (e.id !== except && e.status === "ok" && e.active && e.pos.x === p.x && e.pos.y === p.y) return true;
  for (const n of Object.values(s.npcs)) if (n.id !== except && n.alive && n.pos.x === p.x && n.pos.y === p.y) return true;
  return false;
}
const doorAt = (s: GameState, x: number, y: number) => Object.values(s.objects).find((o) => o.kind === "door" && !o.open && o.pos.x === x && o.pos.y === y);
const solidObj = (s: GameState, x: number, y: number) => Object.values(s.objects).some((o) => (o.kind === "chest" || o.kind === "lever") && o.pos.x === x && o.pos.y === y);

/** passSide: pode atravessar (não parar) células com aliados desse lado. */
export function walkable(s: GameState, p: Pos, self?: string, passSide?: "char" | "enemy"): boolean {
  if (BLOCK_MOVE.has(tile(s.map, p.x, p.y))) return false;
  if (doorAt(s, p.x, p.y) || solidObj(s, p.x, p.y)) return false;
  return !occupied(s, p, self, passSide);
}
export const blocksSight = (s: GameState, x: number, y: number) => BLOCK_SIGHT.has(tile(s.map, x, y)) || !!doorAt(s, x, y);

/** Caminho A* em 4 direções, sem incluir a origem. null se inalcançável ou maior que maxSteps. */
export function findPath(s: GameState, from: Pos, to: Pos, self?: string, maxSteps = 200): Pos[] | null {
  if (!walkable(s, to, self)) return null;
  if (from.x === to.x && from.y === to.y) return [];
  const side: "char" | "enemy" | undefined = self ? (s.chars[self] ? "char" : s.enemies[self] ? "enemy" : undefined) : undefined; // aliados não bloqueiam a passagem
  const h = (p: Pos) => manhattan(p, to);
  const open: { p: Pos; g: number; f: number }[] = [{ p: from, g: 0, f: h(from) }];
  const came = new Map<string, Pos>(); const best = new Map<string, number>([[key(from), 0]]);
  while (open.length) {
    open.sort((a, b) => a.f - b.f || a.g - b.g);
    const cur = open.shift()!;
    if (cur.p.x === to.x && cur.p.y === to.y) {
      const path: Pos[] = []; let k = key(cur.p); let p: Pos | undefined = cur.p;
      while (p && key(p) !== key(from)) { path.unshift(p); p = came.get(k); k = p ? key(p) : ""; }
      return path.length <= maxSteps ? path : null;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: cur.p.x + dx, y: cur.p.y + dy }; const g = cur.g + 1;
      if (g > maxSteps || !walkable(s, n, self, side)) continue;
      if (g < (best.get(key(n)) ?? Infinity)) { best.set(key(n), g); came.set(key(n), cur.p); open.push({ p: n, g, f: g + h(n) }); }
    }
  }
  return null;
}

/** Linha de visão (Bresenham): células intermediárias não podem bloquear a visão. */
export function los(s: GameState, a: Pos, b: Pos): boolean {
  let x0 = a.x, y0 = a.y; const x1 = b.x, y1 = b.y;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === x1 && y0 === y1)) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (!(x0 === x1 && y0 === y1) && blocksSight(s, x0, y0)) return false;
  }
  return true;
}

export function visibleCells(s: GameState, from: Pos, radius: number): Pos[] {
  const out: Pos[] = [];
  for (let y = from.y - radius; y <= from.y + radius; y++)
    for (let x = from.x - radius; x <= from.x + radius; x++)
      if (inBounds(s.map, x, y) && (x - from.x) ** 2 + (y - from.y) ** 2 <= radius * radius + 1 && los(s, from, { x, y })) out.push({ x, y });
  return out;
}

export const emptyFog = (m: MapDef) => "0".repeat(m.w * m.h);
export const isDiscovered = (s: GameState, x: number, y: number) => inBounds(s.map, x, y) && s.fog[y * s.map.w + x] === "1";

/** Marca como descobertas as células vistas por qualquer personagem vivo; devolve células novas. */
export function revealFog(s: GameState, radiusOf: (charId: string) => number): number {
  const f = s.fog.split(""); let added = 0;
  for (const c of Object.values(s.chars)) {
    if (c.status === "dead") continue;
    for (const p of visibleCells(s, c.pos, radiusOf(c.id))) { const i = p.y * s.map.w + p.x; if (f[i] === "0") { f[i] = "1"; added++; } }
  }
  s.fog = f.join("");
  return added;
}

/** Células visíveis AGORA pelo grupo (para mostrar inimigos/NPCs). */
export function visibleNow(s: GameState, radiusOf: (charId: string) => number): Set<string> {
  const set = new Set<string>();
  for (const c of Object.values(s.chars)) if (c.status !== "dead") for (const p of visibleCells(s, c.pos, radiusOf(c.id))) set.add(key(p));
  return set;
}

export const areaAt = (m: MapDef, p: Pos) => m.areas.filter((a) => p.x >= a.x1 && p.x <= a.x2 && p.y >= a.y1 && p.y <= a.y2).map((a) => a.id);
