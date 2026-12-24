// Personagens em camadas desenhadas em canvas (assets provisórios, sem arquivos externos).
export const SKIN = ["#f1c9a5", "#c98f66", "#8d5a3c", "#5a3a28"];
export const HAIR_STYLES = ["curto", "espetado", "longo", "careca"];
export const OUTFITS = ["#8a3b2b", "#2f5d8a", "#3d7a4a", "#6b3f8a"];
export const ACCESSORIES = ["nenhum", "chapéu", "cachecol", "amuleto"];
export const HAIR_COLORS = ["#2a1a10", "#6b3f1d", "#c9a14a", "#d8d8d8", "#a33a2b", "#2f5d8a"];
export const RING = ["#d9a441", "#5a7fd6", "#5f9e5a", "#c15fd0"];
export const code = (prefix: string, i: number) => `${prefix}${i + 1}`;
export const idx = (c: string) => Math.max(0, parseInt(c.slice(1), 10) - 1 || 0);

export interface Look { body: string; hair: string; hairColor: string; outfit: string; accessory: string }
export function drawCharacter(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, look: Look, ring?: string, down = false) {
  const skin = SKIN[idx(look.body) % SKIN.length], outfit = OUTFITS[idx(look.outfit) % OUTFITS.length], hs = HAIR_STYLES[idx(look.hair) % HAIR_STYLES.length], acc = ACCESSORIES[idx(look.accessory) % ACCESSORIES.length];
  ctx.save(); ctx.globalAlpha = down ? 0.5 : 1;
  if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = Math.max(2, s * 0.1); ctx.beginPath(); ctx.arc(cx, cy, s * 0.48, 0, 7); ctx.stroke(); }
  ctx.fillStyle = outfit; ctx.beginPath(); ctx.roundRect(cx - s * 0.28, cy - s * 0.02, s * 0.56, s * 0.42, s * 0.1); ctx.fill();            // corpo/roupa
  if (acc === "cachecol") { ctx.fillStyle = "#d9a441"; ctx.fillRect(cx - s * 0.22, cy - s * 0.04, s * 0.44, s * 0.1); }
  if (acc === "amuleto") { ctx.fillStyle = "#d9a441"; ctx.beginPath(); ctx.arc(cx, cy + s * 0.14, s * 0.06, 0, 7); ctx.fill(); }
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(cx, cy - s * 0.14, s * 0.22, 0, 7); ctx.fill();                                           // rosto
  ctx.fillStyle = look.hairColor;
  if (hs === "curto") { ctx.beginPath(); ctx.arc(cx, cy - s * 0.2, s * 0.23, Math.PI, 0); ctx.fill(); }
  else if (hs === "espetado") { for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * s * 0.09 - s * 0.05, cy - s * 0.3); ctx.lineTo(cx + i * s * 0.09, cy - s * 0.46); ctx.lineTo(cx + i * s * 0.09 + s * 0.05, cy - s * 0.3); ctx.fill(); } }
  else if (hs === "longo") { ctx.beginPath(); ctx.arc(cx, cy - s * 0.2, s * 0.24, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - s * 0.24, cy - s * 0.2, s * 0.08, s * 0.34); ctx.fillRect(cx + s * 0.16, cy - s * 0.2, s * 0.08, s * 0.34); }
  if (acc === "chapéu") { ctx.fillStyle = "#4a3828"; ctx.fillRect(cx - s * 0.3, cy - s * 0.3, s * 0.6, s * 0.07); ctx.fillRect(cx - s * 0.16, cy - s * 0.46, s * 0.32, s * 0.18); }
  ctx.fillStyle = "#1b1410"; ctx.fillRect(cx - s * 0.09, cy - s * 0.15, s * 0.04, s * 0.04); ctx.fillRect(cx + s * 0.05, cy - s * 0.15, s * 0.04, s * 0.04);
  ctx.restore();
}
