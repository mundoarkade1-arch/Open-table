import { viewFor } from "./game";
import type { GameState } from "./types";

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export interface MemoryItem { kind: "fato" | "cronica" | "missao" | "npc" | "narracao"; text: string; score: number }

/** Busca por palavras-chave só no que o jogador PODE saber (visão filtrada). Sem embeddings no MVP. */
export function searchMemory(s: GameState, user: string, q: string, limit = 8): MemoryItem[] {
  const v = viewFor(s, user); const words = norm(q).split(/[^a-z0-9]+/).filter((w) => w.length >= 3); if (!words.length) return [];
  const pool: Omit<MemoryItem, "score">[] = [
    ...v.facts.map((f) => ({ kind: "fato" as const, text: f.text })), ...v.chronicle.map((c) => ({ kind: "cronica" as const, text: c })),
    ...v.quests.map((x) => ({ kind: "missao" as const, text: `${x.title}: ${x.text}` })), ...v.npcs.map((n) => ({ kind: "npc" as const, text: `${n.name} (${n.role}): ${n.publicInfo}` })),
    ...s.narr.map((n) => ({ kind: "narracao" as const, text: n })),
  ];
  return pool.map((i, idx) => ({ ...i, score: words.reduce((a, w) => a + (norm(i.text).includes(w) ? 1 : 0), 0) + (i.kind === "cronica" ? 0.01 * idx : 0) })).filter((i) => i.score >= 1).sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Resumo de sessão sem IA: contagens e marcos, tudo vindo do estado. */
export function templateSummary(s: GameState, publicLines: string[]): string {
  const done = Object.values(s.quests).filter((q) => q.state === "completed").map((q) => q.title);
  const act = Object.values(s.quests).filter((q) => ["accepted", "in_progress"].includes(q.state)).map((q) => q.title);
  const chars = Object.values(s.chars).map((c) => `${c.name} (nível ${c.level}, vida ${c.hp}/${c.hpMax})`).join("; ");
  const dead = Object.values(s.enemies).filter((e) => e.status === "dead").length;
  return [`Dia ${s.day}. Grupo: ${chars || "sem personagens"}.`, done.length ? `Missões concluídas: ${done.join(", ")}.` : "", act.length ? `Em andamento: ${act.join(", ")}.` : "", dead ? `Inimigos derrotados: ${dead}.` : "", ...publicLines.slice(-3)].filter(Boolean).join(" ");
}

/** Estado → estado: grava narração e resumos (memória em camadas: narrações recentes e crônica). */
export function addNarration(s0: GameState, text: string, category: string, source: "ia" | "modelo") {
  const s = structuredClone(s0); s.narr = [...s.narr, text].slice(-6);
  return { state: s, events: [{ type: "narration", payload: { category, text, source }, visibility: "public" as const }] };
}
export function addChronicle(s0: GameState, text: string) {
  const s = structuredClone(s0); s.chronicle = [...s.chronicle, text.slice(0, 1200)].slice(-40);
  return { state: s, events: [{ type: "session.summary", payload: { text: text.slice(0, 1200), day: s.day }, visibility: "public" as const }] };
}
