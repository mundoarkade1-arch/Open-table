export type Mode = "simple" | "advanced";
export type Vis = "public" | "player" | "gm_only";
export type Pos = { x: number; y: number };

export interface Character {
  id: string; owner: string; name: string; species: string; cls: string; level: number; xp: number;
  attrs: Record<string, number>; hp: number; hpMax: number;
  resource: { kind: "folego" | "mana"; cur: number; max: number };
  skills: string[]; powers: string[];
  inventory: { item: string; qty: number; equipped?: boolean }[]; copper: number;
  conditions: { id: string; turns: number }[];
  appearance: { body: string; hair: string; hairColor: string; outfit: string; accessory: string };
  backstory: string; status: "ok" | "down" | "dead"; deathSaves: { ok: number; fail: number };
  pos: Pos; band: 0 | 1 | 2; usedMove: number;
}
export interface MapObject { id: string; kind: "door" | "chest" | "lever" | "note"; pos: Pos; open?: boolean; locked?: boolean; hidden?: boolean; revealDc?: number; loot?: { item: string; qty: number }[]; copper?: number; text?: string; looted?: boolean; area?: string; key?: string; sets?: string }
export interface Topic { id: string; label: string; fact?: string; check?: { skill: string; dc: number }; ok: string; fail?: string; once?: boolean; shared?: boolean }
export interface Npc { id: string; name: string; role: string; personality: string; voice: string; pos: Pos; publicInfo: string; secrets: string[]; knows: string[]; topics: Topic[]; alive: boolean; attitude: Record<string, number>; memories: string[]; greeting: string }
export interface Enemy { id: string; template: string; name: string; pos: Pos; hp: number; hpMax: number; defense: number; attack: number; damage: string; range: number; speed: number; xp: number; conditions: { id: string; turns: number }[]; band: 0 | 1 | 2; status: "ok" | "dead"; active: boolean; ranged?: boolean }
export interface Fact { id: string; text: string; vis: "public" | "gm_only"; knownBy: string[] }
export interface Objective { id: string; text: string; trigger: Trigger; done: boolean; visible: boolean }
export type Trigger = { type: "enter_area"; area: string } | { type: "talk_to"; npc: string } | { type: "topic"; npc: string; topic: string } | { type: "item_acquired"; item: string } | { type: "enemy_defeated"; enemy: string } | { type: "flag"; flag: string } | { type: "interact"; obj: string };
export interface Quest { id: string; title: string; publicText: string; state: "available" | "accepted" | "in_progress" | "completed" | "failed" | "blocked"; objectives: Objective[]; requires?: string[]; xp: number; rewardCopper?: number; setsFlags?: string[]; failIf?: Trigger }
export interface Effect { type: "start_combat" | "spawn" | "flag" | "say"; enemies?: string[]; mode?: "simple" | "tactical"; flag?: string; text?: string }
export interface GameEvent { id: string; when: Trigger; effects: Effect[]; once: boolean; fired: boolean }
export interface Combat { mode: "simple" | "tactical"; gap: 0 | 1 | 2; round: number; order: { ref: string; kind: "char" | "enemy"; init: number }[]; turn: number; actions: { used: boolean; moved: number } }
export interface MapDef { id: string; name: string; w: number; h: number; rows: string[]; areas: { id: string; name: string; x1: number; y1: number; x2: number; y2: number }[]; spawn: Pos[] }
export interface Player { name: string; role: "owner" | "player" }

export interface GameState {
  v: 1; title: string; premise: string; tone: string; mode: Mode; seed: string; counter: number;
  phase: "setup" | "play" | "ended"; ending?: string; players: Record<string, Player>;
  map: MapDef; fog: string; chars: Record<string, Character>; npcs: Record<string, Npc>; enemies: Record<string, Enemy>;
  objects: Record<string, MapObject>; quests: Record<string, Quest>; events: GameEvent[]; flags: Record<string, boolean>;
  facts: Record<string, Fact>; combat: Combat | null; day: number; chronicle: string[]; settings: { ai: boolean; hardcore: boolean };
  narr: string[]; endings: { id: string; text: string; flag: string }[];
}

export interface Ev { type: string; actor?: string; payload: Record<string, unknown>; visibility: Vis; visible_to?: string[] }
export class RuleError extends Error { constructor(public reason: string, message?: string) { super(message ?? reason); } }

export type Cmd =
  | { t: "createChar"; draft: CharDraft }
  | { t: "begin" }
  | { t: "move"; char: string; to: Pos }
  | { t: "interact"; char: string; obj: string }
  | { t: "search"; char: string }
  | { t: "ask"; char: string; npc: string; topic: string }
  | { t: "attack"; char: string; target: string; weapon?: string }
  | { t: "power"; char: string; power: string; target?: string }
  | { t: "item"; char: string; item: string; target?: string }
  | { t: "equip"; char: string; item: string }
  | { t: "dodge"; char: string }
  | { t: "help"; char: string; target: string }
  | { t: "endTurn"; char: string }
  | { t: "skip"; char: string }
  | { t: "rest"; char: string; kind: "short" | "long" }
  | { t: "check"; char: string; skill: string; dc: number; tag?: string }
  | { t: "settings"; ai?: boolean; hardcore?: boolean }
  | { t: "share"; char: string; fact: string }
  | { t: "end"; ending?: string };

export interface CharDraft {
  name: string; species: string; cls: string; attrs: Record<string, number>; skills?: string[]; powers?: string[]; bonusAttrs?: string[];
  appearance: Character["appearance"]; backstory: string;
}
