// Entrada segura para o NAVEGADOR: só regras públicas e utilitários. NUNCA exporta aventuras (têm segredos de NPCs).
export * from "./data";
export * from "./describe";
export { createCharacter, pointBuyCost, mod, defense, levelFor } from "./character";
export type { CharDraft, Character, Mode, Pos } from "./types";
