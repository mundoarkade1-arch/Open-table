import { useCallback, useEffect, useRef, useState } from "react";
import { RING, drawCharacter, type Look } from "./sprite";

const TILE: Record<string, string> = { "#": "#3b2f27", ".": "#6b5a45", ",": "#4d6b3a", "~": "#2d4f78", T: "#2f4a2a", " ": "#000", "?": "#000" };
export interface Cell { x: number; y: number }
export type Hit = { kind: "char" | "enemy" | "npc" | "object" | "cell"; id?: string };

export default function MapCanvas({ view, selected, onTap, height = 420 }: { view: any; selected?: string | null; onTap: (c: Cell, hit: Hit) => void; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null); const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 320, h: height }); const [scale, setScale] = useState(28); const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null); const centered = useRef(false);
  const players: string[] = Object.keys(view.players);
  const me = view.myChar ? view.chars[view.myChar] : null;

  const center = useCallback((p?: Cell) => { const t = p ?? me?.pos ?? { x: view.map.w / 2, y: view.map.h / 2 }; setOff({ x: size.w / 2 - (t.x + 0.5) * scale, y: size.h / 2 - (t.y + 0.5) * scale }); }, [me?.pos?.x, me?.pos?.y, scale, size.w, size.h, view.map.w, view.map.h]); // eslint-disable-line
  useEffect(() => { const el = wrap.current!; const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: height })); ro.observe(el); setSize({ w: el.clientWidth, h: height }); return () => ro.disconnect(); }, [height]);
  useEffect(() => { if (!centered.current && size.w > 0) { center(); centered.current = true; } }, [size.w, center]);

  useEffect(() => {
    const cv = ref.current; if (!cv) return; const dpr = window.devicePixelRatio || 1; cv.width = size.w * dpr; cv.height = size.h * dpr;
    const g = cv.getContext("2d")!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, size.w, size.h); g.translate(off.x, off.y);
    const m = view.map; const vis = new Set<string>(m.visible);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const c = m.rows[y][x]; if (c === "?") continue; g.fillStyle = TILE[c] ?? "#444"; g.fillRect(x * scale, y * scale, scale + 0.5, scale + 0.5); if (!vis.has(`${x},${y}`)) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(x * scale, y * scale, scale + 0.5, scale + 0.5); } }
    for (const o of view.objects) { const x = o.pos.x * scale, y = o.pos.y * scale, p = scale * 0.15;
      if (o.kind === "door") { g.fillStyle = o.open ? "#4a3828" : o.locked ? "#8a3b2b" : "#9a6b34"; g.fillRect(x + p, y + (o.open ? scale * 0.4 : p), scale - 2 * p, o.open ? scale * 0.2 : scale - 2 * p); }
      else if (o.kind === "chest") { g.fillStyle = o.looted ? "#5a4a2a" : "#d9a441"; g.fillRect(x + p, y + scale * 0.3, scale - 2 * p, scale * 0.45); }
      else if (o.kind === "lever") { g.fillStyle = o.open ? "#7a8" : "#bbb"; g.fillRect(x + scale * 0.45, y + p, scale * 0.1, scale * 0.7); }
      else { g.fillStyle = "#e9dcc0"; g.fillRect(x + scale * 0.25, y + scale * 0.25, scale * 0.5, scale * 0.5); } }
    for (const n of view.npcs) { const cx = (n.pos.x + 0.5) * scale, cy = (n.pos.y + 0.5) * scale; g.fillStyle = n.alive ? "#5a7fd6" : "#555"; g.beginPath(); g.arc(cx, cy, scale * 0.36, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = `${Math.round(scale * 0.4)}px Georgia`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(n.name[0], cx, cy + 1); }
    for (const e of view.enemies) { const cx = (e.pos.x + 0.5) * scale, cy = (e.pos.y + 0.5) * scale; g.fillStyle = "#b3402e"; g.beginPath(); g.roundRect(cx - scale * 0.34, cy - scale * 0.34, scale * 0.68, scale * 0.68, scale * 0.12); g.fill(); g.fillStyle = "#111"; g.fillRect(cx - scale * 0.34, cy - scale * 0.5, scale * 0.68, scale * 0.1); g.fillStyle = "#e05"; g.fillRect(cx - scale * 0.34, cy - scale * 0.5, scale * 0.68 * (e.hp / e.hpMax), scale * 0.1); if (selected === e.id) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(cx - scale * 0.4, cy - scale * 0.4, scale * 0.8, scale * 0.8); } }
    const cur = view.combat?.current;
    for (const c of Object.values<any>(view.chars)) { if (c.status === "dead") continue; const i = Math.max(0, players.indexOf(c.owner)); drawCharacter(g, (c.pos.x + 0.5) * scale, (c.pos.y + 0.62) * scale, scale, c.appearance as Look, RING[i % RING.length], c.status === "down"); if (cur === c.id) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(c.pos.x * scale + 1, c.pos.y * scale + 1, scale - 2, scale - 2); } }
  }, [view, size, scale, off, selected, players]);

  const cellAt = (e: React.PointerEvent): Cell => { const r = ref.current!.getBoundingClientRect(); return { x: Math.floor((e.clientX - r.left - off.x) / scale), y: Math.floor((e.clientY - r.top - off.y) / scale) }; };
  const hitAt = (c: Cell): Hit => {
    for (const e of view.enemies) if (e.pos.x === c.x && e.pos.y === c.y) return { kind: "enemy", id: e.id };
    for (const ch of Object.values<any>(view.chars)) if (ch.pos.x === c.x && ch.pos.y === c.y && ch.status !== "dead") return { kind: "char", id: ch.id };
    for (const n of view.npcs) if (n.pos.x === c.x && n.pos.y === c.y) return { kind: "npc", id: n.id };
    for (const o of view.objects) if (o.pos.x === c.x && o.pos.y === c.y) return { kind: "object", id: o.id };
    return { kind: "cell" };
  };
  const zoom = (f: number) => { const ns = Math.min(64, Math.max(14, scale * f)); const cx = size.w / 2, cy = size.h / 2; setOff((o) => ({ x: cx - ((cx - o.x) / scale) * ns, y: cy - ((cy - o.y) / scale) * ns })); setScale(ns); };

  return (
    <div ref={wrap} style={{ position: "relative", width: "100%", height, touchAction: "none", borderRadius: 10, overflow: "hidden", border: "1px solid #4a3828" }}>
      <canvas ref={ref} role="img" aria-label={`Mapa: ${view.map.name}`} style={{ width: size.w, height: size.h, display: "block" }}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true; if (d.moved) setOff({ x: d.ox + dx, y: d.oy + dy }); }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && !d.moved) { const c = cellAt(e); if (c.x >= 0 && c.y >= 0 && c.x < view.map.w && c.y < view.map.h) onTap(c, hitAt(c)); } }}
        onWheel={(e) => zoom(e.deltaY < 0 ? 1.15 : 0.87)} />
      <div style={{ position: "absolute", right: 8, top: 8, display: "flex", gap: 6 }}>
        <button className="ghost" aria-label="Aproximar" onClick={() => zoom(1.25)} style={{ minHeight: 36, padding: "2px 12px" }}>+</button>
        <button className="ghost" aria-label="Afastar" onClick={() => zoom(0.8)} style={{ minHeight: 36, padding: "2px 12px" }}>−</button>
        <button className="ghost" aria-label="Centralizar no meu personagem" onClick={() => center()} style={{ minHeight: 36, padding: "2px 12px" }}>⌖</button>
      </div>
    </div>
  );
}
