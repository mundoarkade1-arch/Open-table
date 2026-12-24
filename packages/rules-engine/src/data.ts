// Dados de regra — PROPOSTA (docs/GAME_RULES.md), sem playtest. Nomes e números originais.
export const ADV_ATTRS = ["for", "des", "vig", "int", "per", "car"] as const;
export const SIMPLE_ATTRS = ["corpo", "agilidade", "mente", "presenca"] as const;
// atributo avançado → chave equivalente no modo simplificado
export const SIMPLE_MAP: Record<string, string> = { for: "corpo", vig: "corpo", des: "agilidade", int: "mente", per: "mente", car: "presenca" };

export const SPECIES: Record<string, { name: string; bonus: Record<string, number>; trait: string; vision: number }> = {
  humano: { name: "Humano", bonus: {}, trait: "Versátil: +1 em dois atributos à escolha e 1 perícia extra", vision: 6 },
  silvano: { name: "Silvano", bonus: { des: 2, per: 1 }, trait: "Visão em penumbra (+2 de alcance de visão)", vision: 8 },
  montanhes: { name: "Montanhês", bonus: { vig: 2, for: 1 }, trait: "Resistência a veneno", vision: 6 },
  brumoso: { name: "Brumoso", bonus: { int: 2, car: 1 }, trait: "Passo curto: move 3 casas sem provocar, 1×/descanso", vision: 6 },
};

export const CLASSES: Record<string, { name: string; hitDie: number; resource: "folego" | "mana"; skills: string[]; powers: string[]; start: { item: string; equipped?: boolean }[]; role: string }> = {
  guardiao: { name: "Guardião", hitDie: 10, resource: "folego", skills: ["atletismo", "intimidacao", "sobrevivencia"], powers: ["postura_firme"], role: "Defesa e linha de frente", start: [{ item: "espada", equipped: true }, { item: "escudo", equipped: true }, { item: "cota", equipped: true }, { item: "pocao_cura", equipped: false }] },
  lamina: { name: "Lâmina", hitDie: 8, resource: "folego", skills: ["furtividade", "acrobacia", "investigacao"], powers: ["golpe_preciso"], role: "Dano e furtividade", start: [{ item: "espada_curta", equipped: true }, { item: "arco_curto", equipped: false }, { item: "couro", equipped: true }, { item: "pocao_cura", equipped: false }] },
  arcanista: { name: "Arcanista", hitDie: 6, resource: "mana", skills: ["conhecimento", "investigacao", "oficios"], powers: ["faisca", "veu_de_nevoa", "pulso_curativo", "rajada"], role: "Poder ofensivo e utilidade", start: [{ item: "cajado", equipped: true }, { item: "pocao_cura", equipped: false }] },
  andarilho: { name: "Andarilho", hitDie: 8, resource: "mana", skills: ["medicina", "sobrevivencia", "intuicao"], powers: ["primeiros_socorros", "pulso_curativo"], role: "Cura e exploração", start: [{ item: "bordao", equipped: true }, { item: "couro", equipped: true }, { item: "pocao_cura", equipped: false }, { item: "pocao_cura", equipped: false }] },
};

export const SKILLS: Record<string, string> = {
  atletismo: "for", acrobacia: "des", furtividade: "des", oficios: "int", conhecimento: "int", investigacao: "per",
  sobrevivencia: "per", intuicao: "per", persuasao: "car", enganacao: "car", intimidacao: "car", medicina: "int",
};

export interface ItemDef { name: string; kind: "weapon" | "armor" | "shield" | "consumable" | "misc"; dmg?: string; stat?: "for" | "des"; ranged?: boolean; range?: number; ac?: number; dexCap?: number; heavy?: boolean; heal?: string; value: number }
export const ITEMS: Record<string, ItemDef> = {
  espada: { name: "Espada", kind: "weapon", dmg: "d8", stat: "for", value: 150000 },
  espada_curta: { name: "Espada curta", kind: "weapon", dmg: "d6", stat: "des", value: 50000 },
  machado_grande: { name: "Machado grande", kind: "weapon", dmg: "d10", stat: "for", value: 300000 },
  arco_curto: { name: "Arco curto", kind: "weapon", dmg: "d6", stat: "des", ranged: true, range: 6, value: 80000 },
  cajado: { name: "Cajado", kind: "weapon", dmg: "d6", stat: "for", value: 5000 },
  bordao: { name: "Bordão", kind: "weapon", dmg: "d6", stat: "for", value: 2000 },
  adaga: { name: "Adaga", kind: "weapon", dmg: "d4", stat: "des", value: 20000 },
  couro: { name: "Armadura de couro", kind: "armor", ac: 2, value: 100000 },
  cota: { name: "Cota de malha", kind: "armor", ac: 4, dexCap: 2, value: 400000 },
  placas: { name: "Armadura de placas", kind: "armor", ac: 6, dexCap: 0, heavy: true, value: 1500000 },
  escudo: { name: "Escudo", kind: "shield", ac: 1, value: 50000 },
  pocao_cura: { name: "Poção de cura", kind: "consumable", heal: "2d4+2", value: 5000 },
  tocha: { name: "Tocha", kind: "misc", value: 100 },
  chave_ferrugem: { name: "Chave enferrujada", kind: "misc", value: 0 },
  amuleto: { name: "Amuleto de bronze", kind: "misc", value: 3000 },
  mapa_antigo: { name: "Mapa antigo", kind: "misc", value: 0 },
  convite_mascara: { name: "Convite com selo dourado", kind: "misc", value: 0 },
};

export interface PowerDef { name: string; cost: number; kind: "attack" | "heal" | "buff"; dmg?: string; heal?: string; range: number; stat: "int" | "per" | "for" | "des"; self?: boolean; cond?: string; classes: string[] }
export const POWERS: Record<string, PowerDef> = {
  faisca: { name: "Faísca", cost: 1, kind: "attack", dmg: "d8", range: 6, stat: "int", classes: ["arcanista"] },
  rajada: { name: "Rajada arcana", cost: 2, kind: "attack", dmg: "2d6", range: 5, stat: "int", classes: ["arcanista"] },
  veu_de_nevoa: { name: "Véu de névoa", cost: 2, kind: "buff", range: 4, stat: "int", cond: "protegido", classes: ["arcanista"] },
  pulso_curativo: { name: "Pulso curativo", cost: 2, kind: "heal", heal: "d6", range: 4, stat: "int", classes: ["arcanista", "andarilho"] },
  primeiros_socorros: { name: "Primeiros socorros", cost: 1, kind: "heal", heal: "d6", range: 1, stat: "int", classes: ["andarilho"] },
  postura_firme: { name: "Postura firme", cost: 1, kind: "buff", range: 0, stat: "for", self: true, cond: "protegido", classes: ["guardiao"] },
  golpe_preciso: { name: "Golpe preciso", cost: 1, kind: "attack", dmg: "d6", range: 1, stat: "des", classes: ["lamina"] },
};

export const XP_TABLE = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000];
export const profBonus = (lvl: number) => (lvl <= 4 ? 2 : lvl <= 8 ? 3 : 4);
export const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const COND_TEXT: Record<string, string> = { caido: "Caído", atordoado: "Atordoado", envenenado: "Envenenado", cego: "Cego", amedrontado: "Amedrontado", agarrado: "Agarrado", protegido: "Protegido", sangrando: "Sangrando", ajudado: "Ajudado", esquivando: "Esquivando" };
export const COPPER = { silver: 100, gold: 10000 };
