import { COND_TEXT, ITEMS, POWERS } from "./data";
import type { Ev, GameState } from "./types";

type P = Record<string, any>;
const sig = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** Linha mecânica (resultado verdadeiro do servidor) em português. Vazia = não aparece no registro. */
export function describe(e: { type: string; payload: P }): string {
  const p = e.payload;
  switch (e.type) {
    case "adventure.began": return `A aventura começa: ${p.title}.`;
    case "char.created": return `${p.name} entra na mesa.`;
    case "move.applied": return `${p.name} se move (${(p.path as unknown[]).length} casa${(p.path as unknown[]).length === 1 ? "" : "s"}).`;
    case "area.entered": return p.name ? `Local: ${p.name}.` : "";
    case "attack": return p.hit
      ? `${p.name} ${p.power ? "usa " + (POWERS[p.power]?.name ?? p.weapon) : "ataca"} ${p.targetName}: ${p.total} contra Defesa ${p.defense}, ${p.crit ? "acerto crítico" : "acerto"}.`
      : `${p.name} ${p.power ? "usa " + (POWERS[p.power]?.name ?? p.weapon) : "ataca"} ${p.targetName}: ${p.total} contra Defesa ${p.defense}, erra.`;
    case "damage": return `${p.name} perde ${p.amount} de vida (${p.hp}/${p.hpMax}).`;
    case "heal": return `${p.name} recupera ${p.amount} de vida (${p.hp}/${p.hpMax}).`;
    case "buff": return `${p.name} fica ${String(p.label ?? p.condition).toLowerCase()} (${p.power}).`;
    case "dodge": return `${p.name} se esquiva.`;
    case "help": return `${p.name} ajuda ${p.targetName}.`;
    case "enemy.moved": return p.path ? `${p.name} avança.` : p.gap !== undefined ? `${p.name} se aproxima.` : "";
    case "enemy.appeared": return `${p.name} aparece.`;
    case "enemy.defeated": return `${p.name} é derrotado.`;
    case "char.down": return `${p.name} cai inconsciente.`;
    case "char.dead": return `${p.name} morreu.`;
    case "death.save": return `${p.name} tenta resistir (d20: ${p.roll}): ${({ ok: "sucesso", fail: "falha", stable: "estabiliza", dead: "morre", revive: "se levanta" } as P)[p.result]}.`;
    case "combat.started": return `Combate (${p.mode === "tactical" ? "tático" : "simplificado"})! Ordem: ${(p.order as P[]).map((o) => o.name).join(", ")}.`;
    case "combat.won": return `Vitória! ${p.each} XP para cada herói.`;
    case "party.defeated": return "O grupo foi derrotado.";
    case "party.retreat": return String(p.text);
    case "turn.started": return `Vez de ${p.name} (rodada ${p.round}).`;
    case "turn.skipped": return "Turno pulado pelo dono da sala.";
    case "gap.changed": return `${p.name} muda a distância: ${["corpo a corpo", "perto", "longe"][p.gap]}.`;
    case "level.up": return `${p.name} sobe para o nível ${p.level} (vida máx. ${p.hpMax}).`;
    case "door.opened": return `${p.name} abre uma porta.`;
    case "door.locked": return `${p.name} tenta abrir, mas está trancado.`;
    case "chest.opened": return `${p.name} abre um baú: ${[...(p.items as P[]).map((i) => `${i.qty}× ${i.name}`), p.copper ? `${p.copper} cobre` : ""].filter(Boolean).join(", ") || "vazio"}.`;
    case "lever.pulled": return `${p.name} aciona uma alavanca.`;
    case "note.read": return `${p.name} lê: “${p.text}”`;
    case "object.revealed": return `${p.name} descobre algo escondido!`;
    case "search": return `${p.name} procura (d20: ${p.roll}, total ${p.total}).`;
    case "npc.greeting": return `${p.name}: “${p.text}”`;
    case "npc.topic": return `${p.name}: “${p.text}”${p.roll ? ` [${p.roll.skill} ${p.roll.total} vs CD ${p.roll.dc}: ${p.success ? "sucesso" : "falha"}]` : ""}`;
    case "npc.nothing_new": return `${p.name} não tem mais nada a dizer sobre isso.`;
    case "fact.shared": return `${p.name} compartilha: ${p.text}`;
    case "check": return `${p.name} testa ${p.skill}: ${p.total} contra CD ${p.dc}, ${p.success ? "sucesso" : "falha"}.`;
    case "rest": return `${p.name} faz um descanso ${p.kind === "long" ? "longo" : "curto"}.`;
    case "day.advanced": return `Amanhece: dia ${p.day}.`;
    case "equip": return `${p.name} equipa ${p.itemName}.`;
    case "quest.objective": return `Objetivo cumprido: ${p.text}`;
    case "quest.updated": return p.state === "completed" ? `Missão concluída: ${p.title}.` : p.state === "failed" ? `Missão falhou: ${p.title}.` : p.state === "accepted" ? `Nova missão: ${p.title}.` : "";
    case "world.say": return String(p.text);
    case "campaign.ended": return String(p.text);
    case "settings.changed": return "";
    case "narration": return "";
    default: return "";
  }
}

export type NarrCategory = "combate" | "dialogo" | "ambiente" | "evento" | "consequencia" | "resultado";
const PRIORITY = ["campaign.ended", "combat.won", "party.defeated", "char.down", "enemy.defeated", "quest.updated", "combat.started", "npc.topic", "npc.greeting", "chest.opened", "object.revealed", "door.opened", "area.entered", "adventure.began", "level.up", "lever.pulled", "note.read"];
export const narratable = (events: { type: string; payload: P }[]) => events.some((e) => PRIORITY.includes(e.type) && !(e.type === "area.entered" && !e.payload.name) && !(e.type === "quest.updated" && e.payload.state === "accepted" && events.length > 1));
const CAT: Record<string, NarrCategory> = { "campaign.ended": "evento", "combat.won": "evento", "party.defeated": "evento", "char.down": "combate", "enemy.defeated": "combate", "combat.started": "combate", "npc.topic": "dialogo", "npc.greeting": "dialogo", "quest.updated": "evento", "chest.opened": "consequencia", "object.revealed": "consequencia", "door.opened": "consequencia", "area.entered": "ambiente", "adventure.began": "ambiente", "level.up": "evento", "lever.pulled": "consequencia", "note.read": "consequencia" };
export const CATEGORY_LIMIT: Record<NarrCategory, number> = { combate: 280, dialogo: 380, ambiente: 600, evento: 1000, consequencia: 300, resultado: 140 };

/** Narração por modelos fixos (modo sem IA e fallback). */
export function templateNarration(events: { type: string; payload: P }[], s?: GameState): { category: NarrCategory; text: string } | null {
  const e = PRIORITY.map((t) => events.find((x) => x.type === t && !(t === "quest.updated" && x.payload.state === "accepted"))).find(Boolean);
  if (!e) return null; const p = e.payload; const category = CAT[e.type];
  const t: Record<string, string> = {
    "adventure.began": s ? `${s.premise}` : String(p.premise ?? ""),
    "area.entered": `O grupo chega a ${p.name}.`,
    "door.opened": `A porta cede com um rangido e revela o que há além.`,
    "chest.opened": `A tampa se abre e o conteúdo é recolhido pelo grupo.`,
    "object.revealed": `Algo antes escondido agora está à vista.`,
    "lever.pulled": `Engrenagens estalam em algum lugar, e o mecanismo responde.`,
    "note.read": `As palavras gastas do bilhete ficam na memória do grupo.`,
    "combat.started": `As armas saem das bainhas. O combate começa!`,
    "enemy.defeated": `${p.name} tomba e não se levanta mais.`,
    "char.down": `${p.name} desaba, a consciência se esvaindo.`,
    "combat.won": `O silêncio volta depois da luta. O grupo respira e conta o que restou.`,
    "party.defeated": `A escuridão cobre o grupo... mas ainda não é o fim.`,
    "level.up": `${p.name} sente a experiência se transformar em força.`,
    "npc.topic": String(p.text), "npc.greeting": String(p.text),
    "quest.updated": p.state === "completed" ? `Uma etapa importante termina: ${p.title}.` : `${p.title} muda de rumo.`,
    "campaign.ended": String(p.text),
  };
  const text = t[e.type]; return text ? { category, text } : null;
}

/** Fatos verdadeiros entregues à IA: só eventos públicos, já em texto. */
export function factsFor(events: Ev[]): string { return events.filter((e) => e.visibility === "public").map((e) => describe(e)).filter(Boolean).join("\n"); }
export const COND = COND_TEXT; export const ITEM = ITEMS; export { sig };
