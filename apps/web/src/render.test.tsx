// Renderiza as telas no servidor com visões reais do motor: pega erros de execução (propriedade ausente, vazamento de segredo na tela).
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { viewFor } from "../../../packages/rules-engine/src/index";
import { Sim, U, cid } from "../../../packages/rules-engine/src/testkit";
import CharCreator from "./CharCreator";
import { CombatBar, Log, Party, Setup, Sheet } from "./Game";
import MapCanvas from "./MapCanvas";

const noop = () => {}; const TABS = ["Ficha", "Inventário", "Habilidades", "Missões", "Histórico", "Ações"];
const sheet = (v: any, tab: string, ai = true) => renderToString(<Sheet v={v} me={v.chars[v.myChar]} send={noop} freeText={noop} aiOn={ai} busy={false} events={[]} sel={null} setSel={noop} onTap={noop} initialTab={tab} />);

describe("telas (renderização com dados reais)", () => {
  it("criação de personagem e sala de preparação, nos dois modos", () => {
    for (const mode of ["simple", "advanced"] as const) expect(renderToString(<CharCreator mode={mode} busy={false} error="" onCreate={noop} />)).toContain("Criar personagem");
    const s = new Sim("barca"); s.do({ t: "createChar", draft: { name: "Brenn", species: "humano", cls: "guardiao", attrs: { corpo: 3, agilidade: 1, mente: 0, presenca: 2 }, appearance: { body: "b1", hair: "h1", hairColor: "#2a1a10", outfit: "o1", accessory: "a1" }, backstory: "" } }, U.a);
    const v: any = viewFor(s.s, U.a); const html = renderToString(<Setup v={v} me={v.chars[v.myChar]} busy={false} err="" onCreate={noop} onBegin={noop} onSettings={noop} />);
    expect(html).toContain("A Última Barca"); expect(html).toContain("Começar aventura");
  });
  it("ficha: todas as abas em exploração e em combate; nada de segredo na tela", () => {
    const s = new Sim("barca", "ui-1"); s.setup(["guardiao", "arcanista", "andarilho"]);
    for (const tab of TABS) { const html = sheet(viewFor(s.s, U.b), tab); expect(html).toContain("Lyra"); expect(html).not.toContain("Aceita suborno"); }
    s.walk(U.a, { x: 20, y: 10 }); expect(sheet(viewFor(s.s, U.a), "Ações")).toContain("Doran");
    const t = new Sim("ruinas", "ui-2"); t.setup(["guardiao", "arcanista", "andarilho"]); t.walk(U.a, { x: 14, y: 8 }); expect(t.s.combat).not.toBeNull();
    const v: any = viewFor(t.s, U.a); for (const tab of TABS) sheet(v, tab);
    expect(sheet(v, "Ações")).toContain("Atacar"); expect(renderToString(<CombatBar v={v} />)).toContain("rodada"); expect(renderToString(<Party v={v} />)).toContain("Brenn");
  });
  it("combate simplificado mostra a distância; sem IA não oferece texto livre", () => {
    const f = new Sim("festival", "ui-3"); f.setup(["guardiao", "arcanista", "andarilho"]); f.walk(U.a, { x: 5, y: 8 }); expect(f.s.combat?.mode).toBe("simple");
    const v: any = viewFor(f.s, U.a); const html = sheet(v, "Ações", false); expect(html).toContain("Distância"); expect(html).not.toContain("Falar com o mestre");
    expect(sheet(viewFor(f.s, U.b), "Ações", true)).toContain("Falar com o mestre");
  });
  it("mapa e registro renderizam; o registro descreve eventos em português", () => {
    const s = new Sim("ruinas", "ui-4"); s.setup(["guardiao", "arcanista"]); const v: any = viewFor(s.s, U.a);
    expect(renderToString(<MapCanvas view={v} onTap={noop} />)).toContain("canvas");
    const events = s.log.map((e, i) => ({ seq: i + 1, type: e.type, payload: e.payload })); expect(renderToString(<Log events={events} />)).toContain("A aventura começa");
    expect(cid(U.a)).toBe(v.myChar);
  });
});
