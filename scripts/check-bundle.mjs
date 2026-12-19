// Falha se o bundle contiver JWT com role service_role, ou nomes de segredos do servidor.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2] ?? "apps/web/dist";
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(js|html|css|json|map|webmanifest)$/.test(f) && files.push(p); } })(dir);
let bad = 0, kb = 0;
for (const f of files) {
  const t = readFileSync(f, "utf8"); kb += t.length / 1024;
  for (const m of t.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)) {
    try { if (JSON.parse(Buffer.from(m[1], "base64url").toString()).role === "service_role") { console.error(`CHAVE DE SERVIÇO em ${f}`); bad++; } } catch {}
  }
  if (/SUPABASE_SERVICE_KEY|service_role/.test(t)) { console.error(`referência a segredo de servidor em ${f}`); bad++; }
}
console.log(`${files.length} arquivos, ${kb.toFixed(0)} KB (texto) verificados`);
process.exit(bad ? 1 : 0);
