import { useEffect, useRef, useState } from "react";
import { CLASSES, POINT_COST, SPECIES, createCharacter, pointBuyCost, type CharDraft } from "@open-table/rules-engine/client";
import { ACCESSORIES, HAIR_COLORS, HAIR_STYLES, OUTFITS, SKIN, code, drawCharacter, idx, type Look } from "./sprite";

const ADV = ["for", "des", "vig", "int", "per", "car"]; const ADV_NAME: Record<string, string> = { for: "Força", des: "Destreza", vig: "Vigor", int: "Intelecto", per: "Percepção", car: "Carisma" };
const SIMPLE = ["corpo", "agilidade", "mente", "presenca"]; const SIMPLE_NAME: Record<string, string> = { corpo: "Corpo", agilidade: "Agilidade", mente: "Mente", presenca: "Presença" };
const STORIES = ["Cresci num porto e aprendi cedo a não confiar em ninguém que sorri demais.", "Fui soldado até um erro que ainda me persegue. Agora procuro redenção.", "Estudei em silêncio e descobri que o mundo é maior que os livros.", "Sou o filho caçula de uma família falida e preciso provar meu valor.", "Perdi minha aldeia numa noite de névoa e jurei descobrir o porquê.", "Viajo para onde o vento levar, e o vento sempre me leva a encrenca."];
const STEPS = ["Espécie", "Classe", "Aparência", "Atributos", "História", "Revisão"];

export default function CharCreator({ mode, onCreate, busy, error }: { mode: "simple" | "advanced"; onCreate: (d: CharDraft) => void; busy: boolean; error: string }) {
  const [step, setStep] = useState(0); const [d, setD] = useState({ name: "", species: "humano", cls: "guardiao", look: { body: "b1", hair: "h1", hairColor: HAIR_COLORS[0], outfit: "o1", accessory: "a1" } as Look, backstory: "", bonus: ["for", "vig"] as string[], powers: [] as string[] });
  const [attrs, setAttrs] = useState<Record<string, number>>(mode === "simple" ? { corpo: 3, agilidade: 2, mente: 1, presenca: 0 } : { for: 10, des: 10, vig: 10, int: 10, per: 10, car: 10 });
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = cv.current; if (!c) return; const g = c.getContext("2d")!; g.clearRect(0, 0, 160, 160); g.fillStyle = "#2a1f18"; g.fillRect(0, 0, 160, 160); drawCharacter(g, 80, 92, 110, d.look); }, [d.look, step]);
  const set = (k: Partial<typeof d>) => setD((x) => ({ ...x, ...k })); const look = (k: Partial<Look>) => set({ look: { ...d.look, ...k } });
  const draft: CharDraft = { name: d.name, species: d.species, cls: d.cls, attrs, appearance: d.look, backstory: d.backstory, bonusAttrs: d.species === "humano" && mode === "advanced" ? d.bonus : undefined, powers: d.cls === "arcanista" ? d.powers.length ? d.powers : undefined : undefined };
  let problem = ""; try { createCharacter(draft, mode, "preview", "preview"); } catch (e) { problem = (e as Error).message; }
  const used = mode === "advanced" ? pointBuyCost(attrs) : 0; const tweak = (a: string, dv: number) => { const v = (attrs[a] ?? 10) + dv; if (v < 8 || v > 15) return; const n = { ...attrs, [a]: v }; if (pointBuyCost(n) <= 27) setAttrs(n); };
  const swap = (a: string, v: number) => { const other = SIMPLE.find((k) => attrs[k] === v)!; setAttrs({ ...attrs, [a]: v, [other]: attrs[a] }); };
  const arcPowers = CLASSES.arcanista.powers;

  return (
    <div className="card">
      <h2>Criar personagem</h2>
      <p className="muted" aria-live="polite">Passo {step + 1} de 6: {STEPS[step]}</p>
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}><canvas ref={cv} width={160} height={160} aria-label="Pré-visualização do personagem" style={{ borderRadius: 10, width: 120, height: 120 }} /><div style={{ flex: 1, minWidth: 180 }}>
        <label htmlFor="nm">Nome</label><input id="nm" value={d.name} maxLength={30} onChange={(e) => set({ name: e.target.value })} /></div></div>

      {step === 0 && <div role="radiogroup" aria-label="Espécie">{Object.entries(SPECIES).map(([k, s]) => <label key={k} className="card" style={{ display: "block", borderColor: d.species === k ? "#d9a441" : undefined }}><input type="radio" name="sp" checked={d.species === k} onChange={() => set({ species: k })} style={{ width: "auto", minHeight: 0, marginRight: 8 }} /><strong>{s.name}</strong><div className="muted">{s.trait}</div></label>)}</div>}
      {step === 1 && <div role="radiogroup" aria-label="Classe">{Object.entries(CLASSES).map(([k, c]) => <label key={k} className="card" style={{ display: "block", borderColor: d.cls === k ? "#d9a441" : undefined }}><input type="radio" name="cl" checked={d.cls === k} onChange={() => set({ cls: k, powers: [] })} style={{ width: "auto", minHeight: 0, marginRight: 8 }} /><strong>{c.name}</strong> — {c.role}<div className="muted">Vida d{c.hitDie} · {c.resource === "mana" ? "Mana" : "Fôlego"}</div></label>)}
        {d.cls === "arcanista" && <p className="muted">Poderes (escolha até 3; vazio = os 3 primeiros): {arcPowers.map((p) => <label key={p} style={{ display: "inline-block", marginRight: 10 }}><input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={d.powers.includes(p)} onChange={(e) => set({ powers: e.target.checked ? [...d.powers, p].slice(0, 3) : d.powers.filter((x) => x !== p) })} /> {p.replace(/_/g, " ")}</label>)}</p>}</div>}
      {step === 2 && <div>
        <Pick label="Pele" n={SKIN.length} cur={idx(d.look.body)} render={(i) => <span style={{ background: SKIN[i], display: "inline-block", width: 22, height: 22, borderRadius: 11 }} />} onPick={(i) => look({ body: code("b", i) })} />
        <Pick label="Cabelo" n={HAIR_STYLES.length} cur={idx(d.look.hair)} render={(i) => HAIR_STYLES[i]} onPick={(i) => look({ hair: code("h", i) })} />
        <Pick label="Cor do cabelo" n={HAIR_COLORS.length} cur={HAIR_COLORS.indexOf(d.look.hairColor)} render={(i) => <span style={{ background: HAIR_COLORS[i], display: "inline-block", width: 22, height: 22, borderRadius: 11 }} />} onPick={(i) => look({ hairColor: HAIR_COLORS[i] })} />
        <Pick label="Roupa" n={OUTFITS.length} cur={idx(d.look.outfit)} render={(i) => <span style={{ background: OUTFITS[i], display: "inline-block", width: 22, height: 22, borderRadius: 4 }} />} onPick={(i) => look({ outfit: code("o", i) })} />
        <Pick label="Acessório" n={ACCESSORIES.length} cur={idx(d.look.accessory)} render={(i) => ACCESSORIES[i]} onPick={(i) => look({ accessory: code("a", i) })} /></div>}
      {step === 3 && (mode === "simple" ? <div><p className="muted">Distribua 3, 2, 1 e 0 entre os atributos.</p>{SIMPLE.map((a) => <div key={a} className="row" style={{ alignItems: "center", margin: "6px 0" }}><span>{SIMPLE_NAME[a]}</span><select aria-label={SIMPLE_NAME[a]} value={attrs[a]} onChange={(e) => swap(a, Number(e.target.value))}>{[3, 2, 1, 0].map((v) => <option key={v}>{v}</option>)}</select></div>)}</div>
        : <div><p className="muted">Pontos usados: {used}/27 (cada atributo de 8 a 15; custo cresce no alto).</p>{ADV.map((a) => <div key={a} className="row" style={{ alignItems: "center", margin: "6px 0" }}><span>{ADV_NAME[a]}</span><span><button className="ghost" aria-label={`Diminuir ${ADV_NAME[a]}`} onClick={() => tweak(a, -1)}>−</button> <strong style={{ margin: "0 10px" }}>{attrs[a]}</strong> <button className="ghost" aria-label={`Aumentar ${ADV_NAME[a]}`} onClick={() => tweak(a, 1)}>+</button> <span className="muted">custo {POINT_COST[attrs[a]]}</span></span></div>)}
          {d.species === "humano" && <p className="muted">Humano: +1 em dois atributos: {ADV.map((a) => <label key={a} style={{ marginRight: 8 }}><input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={d.bonus.includes(a)} onChange={(e) => set({ bonus: e.target.checked ? [...d.bonus, a].slice(-2) : d.bonus.filter((x) => x !== a) })} /> {ADV_NAME[a]}</label>)}</p>}</div>)}
      {step === 4 && <div><label htmlFor="bs">História pessoal</label><textarea id="bs" value={d.backstory} maxLength={800} rows={4} onChange={(e) => set({ backstory: e.target.value })} style={{ width: "100%", background: "#1b1410", color: "inherit", border: "1px solid #6b513a", borderRadius: 8, padding: 10, font: "inherit" }} /><p className="muted">Ou escolha um modelo:</p>{STORIES.map((s) => <button key={s} className="ghost" style={{ display: "block", width: "100%", textAlign: "left", margin: "4px 0" }} onClick={() => set({ backstory: s })}>{s}</button>)}</div>}
      {step === 5 && <div><p><strong>{d.name || "(sem nome)"}</strong> — {SPECIES[d.species].name} {CLASSES[d.cls].name}</p><p className="muted">{d.backstory || "Sem história."}</p>{problem && <p className="err" role="alert">{problem}</p>}{error && <p className="err" role="alert">{error}</p>}</div>}

      {step < 5 && problem && step === 3 && <p className="err">{problem}</p>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Voltar</button>
        {step < 5 ? <button disabled={step === 0 && d.name.trim().length < 2} onClick={() => setStep(step + 1)}>Avançar</button> : <button disabled={busy || !!problem} onClick={() => onCreate(draft)}>Confirmar personagem</button>}
      </div>
    </div>
  );
}
function Pick({ label, n, cur, render, onPick }: { label: string; n: number; cur: number; render: (i: number) => React.ReactNode; onPick: (i: number) => void }) {
  return <div style={{ margin: "8px 0" }}><div className="muted">{label}</div><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{Array.from({ length: n }, (_, i) => <button key={i} className="ghost" aria-pressed={cur === i} aria-label={`${label} ${i + 1}`} style={{ borderColor: cur === i ? "#d9a441" : undefined, minWidth: 44 }} onClick={() => onPick(i)}>{render(i)}</button>)}</div></div>;
}
