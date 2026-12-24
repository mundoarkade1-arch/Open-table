// Garante que nenhum segredo de aventura (NPCs, fatos ocultos) foi empacotado no site.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ADVENTURES } from "../packages/rules-engine/src/adventures";

const dir = process.argv[2] ?? "apps/web/dist"; const files: string[] = [];
(function walk(d: string) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(js|html|json)$/.test(f) && files.push(p); } })(dir);
const text = files.map((f) => readFileSync(f, "utf8")).join("\n");
const needles: string[] = [];
for (const make of Object.values(ADVENTURES)) { const bp = make(); for (const n of bp.npcs) needles.push(...n.secrets); for (const o of bp.objects) if (o.hidden && o.text) needles.push(o.text); needles.push(...bp.premise.slice(0, 40).split("\n")); }
const found = needles.filter((n) => n.length > 12 && text.includes(n));
if (found.length) { console.error("SEGREDOS DE AVENTURA NO BUNDLE:", found); process.exit(1); }
console.log(`ok: nenhum segredo de ${Object.keys(ADVENTURES).length} aventuras em ${files.length} arquivos`);
