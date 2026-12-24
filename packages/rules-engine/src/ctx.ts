import type { Rng, Roll } from "./rng";
import type { Ev, GameState, Trigger, Vis } from "./types";

export interface Ctx { s: GameState; rng: Rng; ev: Ev[]; sig: Trigger[]; user: string }
export function emit(c: Ctx, type: string, payload: Record<string, unknown>, vis: Vis = "public", actor?: string, visible_to?: string[]) {
  c.ev.push({ type, actor, payload, visibility: vis, visible_to });
}
export const roll = (c: Ctx, spec: string): Roll => c.rng.next(spec);
export const signal = (c: Ctx, t: Trigger) => c.sig.push(t);
