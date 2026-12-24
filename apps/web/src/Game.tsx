import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CLASSES, COND_TEXT, ITEMS, POWERS, SPECIES, describe, type CharDraft } from "@open-table/rules-engine/client";
import { supabase } from "./supabase";
import { api, ApiError } from "./api";
import MapCanvas, { type Cell, type Hit } from "./MapCanvas";
import CharCreator from "./CharCreator";
import { speak, stopSpeaking, voiceSupported } from "./voice";

type Ev = { seq: number; type: string; payload: any; actor_ref?: string };
const msg = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado.");
const dist = (a: Cell, b: Cell) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const TABS = ["Ficha", "Inventário", "Habilidades", "Missões", "Histórico", "Ações"] as const;

export default function Game({ campaignId, onLeave, aiOn }: { campaignId: string; onLeave: () => void; aiOn: boolean }) {
  const [data, setData] = useState<{ version: number; view: any } | null>(null); const [events, setEvents] = useState<Ev[]>([]);
  const [layout, setLayout] = useState<"mesa" | "ficha">(() => (sessionStorage.getItem("layout") as "mesa" | "ficha") ?? (window.innerWidth >= 900 ? "mesa" : "ficha"));
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [toast, setToast] = useState<string>(""); const [auto, setAuto] = useState(false); const [sel, setSel] = useState<string | null>(null);
  const last = useRef(0); const lastNarr = useRef(0); const timer = useRef<number | undefined>(undefined); const autoRef = useRef(false); autoRef.current = auto;

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ version: number; view: any; events: Ev[] }>(`/v1/campaigns/${campaignId}/view?since=${last.current}`);
      last.current = r.version; setData({ version: r.version, view: r.view });
      if (r.events.length) {
        setEvents((old) => [...old, ...r.events].slice(-400));
        const narr = r.events.filter((e) => e.type === "narration" && e.seq > lastNarr.current); if (narr.length) { lastNarr.current = narr[narr.length - 1].seq; if (autoRef.current) speak(narr[narr.length - 1].payload.text); }
        const mine = r.events.find((e) => e.type === "check" || (e.type === "attack" && e.payload.actor === r.view.myChar)); if (mine) setToast(diceText(mine)); 
      }
    } catch (e) { setErr(msg(e)); }
  }, [campaignId]);
  const soon = useCallback(() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(refresh, 150); }, [refresh]);

  useEffect(() => {
    refresh();
    const ch = supabase.channel(`game:${campaignId}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "campaigns", filter: `id=eq.${campaignId}` }, soon).subscribe((s) => { if (s === "SUBSCRIBED") refresh(); });
    const vis = () => document.visibilityState === "visible" && refresh(); document.addEventListener("visibilitychange", vis); addEventListener("online", refresh);
    return () => { supabase.removeChannel(ch); document.removeEventListener("visibilitychange", vis); removeEventListener("online", refresh); window.clearTimeout(timer.current); stopSpeaking(); };
  }, [campaignId, refresh, soon]);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(""), 2600); return () => window.clearTimeout(t); }, [toast]);

  const send = useCallback(async (cmd: unknown) => {
    setBusy(true); setErr("");
    try { await api(`/v1/campaigns/${campaignId}/commands`, { body: { cmd }, idempotencyKey: crypto.randomUUID() }); await refresh(); }
    catch (e) { setErr(msg(e)); if (e instanceof ApiError && e.code === "version_conflict") refresh(); } finally { setBusy(false); }
  }, [campaignId, refresh]);
  const freeText = useCallback(async (character_id: string, text: string) => {
    setBusy(true); setErr("");
    try { const r = await api<{ clarify?: string }>(`/v1/campaigns/${campaignId}/actions`, { body: { character_id, text } }); if (r.clarify) setErr(r.clarify); await refresh(); }
    catch (e) { setErr(e instanceof ApiError && e.code === "ai_unavailable" ? "O mestre de IA está indisponível; use os botões de ação." : msg(e)); } finally { setBusy(false); }
  }, [campaignId, refresh]);

  if (!data) return <p className="muted">{err || "Carregando a mesa…"}</p>;
  const v = data.view; const me = v.myChar ? v.chars[v.myChar] : null;
  const setL = (l: "mesa" | "ficha") => { sessionStorage.setItem("layout", l); setLayout(l); };

  const header = <div className="row" style={{ alignItems: "center", marginBottom: 6 }}><button className="ghost" onClick={onLeave}>← Sair da mesa</button><div className="row" style={{ justifyContent: "flex-end" }}><button className={layout === "mesa" ? "" : "ghost"} aria-pressed={layout === "mesa"} onClick={() => setL("mesa")}>Mesa (tela grande)</button><button className={layout === "ficha" ? "" : "ghost"} aria-pressed={layout === "ficha"} onClick={() => setL("ficha")}>Minha ficha</button></div></div>;
  const banner = err && <p className="err" role="alert" onClick={() => setErr("")}>{err}</p>;

  if (v.phase === "setup") return (
    <>{header}{banner}<Setup v={v} me={me} busy={busy} err={err} onCreate={(draft) => send({ t: "createChar", draft })} onBegin={() => send({ t: "begin" })} onSettings={(s) => send({ t: "settings", ...s })} /></>
  );
  if (v.phase === "ended") return <>{header}<div className="card parch"><h2>Fim da campanha</h2><p>{events.slice().reverse().find((e) => e.type === "campaign.ended")?.payload.text ?? "A campanha terminou."}</p></div><Log events={events} />{v.isOwner && <Owner campaignId={campaignId} />}</>;

  const onTap = (c: Cell, hit: Hit) => {
    if (!me || busy) return;
    if (v.combat) {
      if (v.combat.mode === "simple") return; if (v.combat.current !== me.id) { setErr("Aguarde a sua vez."); return; }
      if (hit.kind === "enemy") { setSel(hit.id!); return; }
    }
    if (hit.kind === "object") { if (dist(me.pos, c) <= 1) send({ t: "interact", char: me.id, obj: hit.id }); else send({ t: "move", char: me.id, to: nearest(v, me.pos, c) }); return; }
    if (hit.kind === "npc") { const n = v.npcs.find((x: any) => x.id === hit.id); if (n && dist(me.pos, n.pos) <= 2) setLayout("ficha"); else send({ t: "move", char: me.id, to: nearest(v, me.pos, c) }); return; }
    if (hit.kind === "cell" || hit.kind === "char") send({ t: "move", char: me.id, to: c });
  };

  const narrations = events.filter((e) => e.type === "narration");
  const mesa = (
    <div className="mesa">
      <div><MapCanvas view={v} selected={sel} onTap={onTap} height={Math.max(420, Math.min(640, window.innerHeight - 260))} /><Party v={v} />{v.combat && <CombatBar v={v} />}</div>
      <div className="side">
        <div className="card parch"><h3>Narração</h3><div style={{ maxHeight: 220, overflow: "auto" }} aria-live="polite">{narrations.slice(-4).map((n) => <p key={n.seq}>{n.payload.text} {voiceSupported() && <button className="ghost" style={{ minHeight: 30, padding: "0 8px", color: "#2a1f18" }} aria-label="Ouvir de novo" onClick={() => speak(n.payload.text)}>🔊</button>}</p>)}{!narrations.length && <p className="muted">O mestre ainda não falou.</p>}</div>
          {voiceSupported() ? <label style={{ color: "#2a1f18" }}><input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Ler narrações em voz alta</label> : <p className="muted" style={{ color: "#2a1f18" }}>Voz indisponível neste navegador; o texto fica sempre aqui.</p>}</div>
        <Log events={events} compact />
        {v.isOwner && <Owner campaignId={campaignId} v={v} send={send} />}
      </div>
    </div>
  );

  return <>{header}{banner}{toast && <div className="dice" role="status">{toast}</div>}{layout === "mesa" ? mesa : <Sheet v={v} me={me} send={send} freeText={freeText} aiOn={aiOn && v.settings.ai} busy={busy} events={events} sel={sel} setSel={setSel} onTap={onTap} />}</>;
}

function nearest(v: any, from: Cell, to: Cell): Cell { // alvo vizinho livre (o servidor calcula o caminho)
  const taken = new Set<string>([...Object.values<any>(v.chars).map((c) => `${c.pos.x},${c.pos.y}`), ...v.enemies.map((e: any) => `${e.pos.x},${e.pos.y}`), ...v.npcs.map((n: any) => `${n.pos.x},${n.pos.y}`), ...v.objects.filter((o: any) => o.kind !== "note" && !(o.kind === "door" && o.open)).map((o: any) => `${o.pos.x},${o.pos.y}`)]);
  const cand = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: to.x + dx, y: to.y + dy })).filter((c) => !taken.has(`${c.x},${c.y}`) && v.map.rows[c.y]?.[c.x] && !"#~T ?".includes(v.map.rows[c.y][c.x]));
  return cand.sort((a, b) => dist(from, a) - dist(from, b))[0] ?? to;
}
const diceText = (e: Ev) => e.type === "check" ? `🎲 ${e.payload.die} + ${e.payload.bonus} = ${e.payload.total} (CD ${e.payload.dc}) — ${e.payload.success ? "sucesso" : "falha"}` : `🎲 ${e.payload.total} contra Defesa ${e.payload.defense} — ${e.payload.hit ? `acerto, ${e.payload.damage} de dano` : "erro"}`;

export function Setup({ v, me, busy, err, onCreate, onBegin, onSettings }: { v: any; me: any; busy: boolean; err: string; onCreate: (d: CharDraft) => void; onBegin: () => void; onSettings: (s: { ai?: boolean; hardcore?: boolean }) => void }) {
  const ready = Object.values<any>(v.chars); const names = Object.entries<any>(v.players);
  return (
    <>
      <div className="card parch"><h2>{v.title}</h2><p>{v.premise}</p><p className="muted">Modo {v.mode === "simple" ? "simplificado" : "avançado"} · tom: {v.tone}</p></div>
      <div className="card"><h3>Jogadores</h3><ul className="members">{names.map(([id, p]) => { const c = ready.find((x) => x.owner === id); return <li key={id}><span>{p.name}{id === v.you && " (você)"}</span><span className="muted">{c ? `${c.name} — ${SPECIES[c.species].name} ${CLASSES[c.cls].name}` : "criando personagem…"}</span></li>; })}</ul></div>
      {me ? <div className="card"><p>Seu personagem: <strong>{me.name}</strong>. Para trocar, crie outro abaixo (vale o último, até o início).</p></div> : null}
      <CharCreator mode={v.mode} busy={busy} error={err} onCreate={onCreate} />
      {v.isOwner && <div className="card"><h3>Mestre da mesa</h3><label><input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={v.settings.ai} onChange={(e) => onSettings({ ai: e.target.checked })} /> Usar mestre de IA (se estiver configurado)</label><br /><label><input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={v.settings.hardcore} onChange={(e) => onSettings({ hardcore: e.target.checked })} /> Modo perigoso (morte permanente)</label><p><button disabled={busy || !ready.length} onClick={onBegin}>Começar aventura ({ready.length}/{names.length} prontos)</button></p></div>}
      {!v.isOwner && <p className="muted">Aguardando o dono da sala começar a aventura…</p>}
    </>
  );
}

export function Party({ v }: { v: any }) {
  const players = Object.keys(v.players);
  return <div className="party">{Object.values<any>(v.chars).map((c) => <div key={c.id} className="card" style={{ margin: 0, flex: "1 1 140px", borderColor: v.combat?.current === c.id ? "#fff" : undefined }}><strong>{c.name}</strong> <span className="muted">· {v.players[c.owner]?.name} {players.indexOf(c.owner) >= 0 ? "●" : ""}</span><div className="bar" aria-label={`Vida ${c.hp} de ${c.hpMax}`}><i style={{ width: `${(100 * c.hp) / c.hpMax}%` }} /></div><span className="muted">{c.hp}/{c.hpMax} {c.status === "down" ? "· caído" : ""} {c.conditions.map((k: any) => COND_TEXT[k.id] ?? k.id).join(", ")}</span></div>)}</div>;
}
export function CombatBar({ v }: { v: any }) {
  return <div className="card"><strong>Combate — rodada {v.combat.round}</strong> <span className="muted">({v.combat.mode === "tactical" ? "tático" : `simplificado · distância: ${["corpo a corpo", "perto", "longe"][v.combat.gap]}`})</span><div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>{v.combat.order.map((o: any) => <span key={o.ref} className="badge" style={{ background: v.combat.current === o.ref ? "#d9a441" : undefined, color: v.combat.current === o.ref ? "#1b1410" : undefined }}>{o.name}</span>)}</div></div>;
}
export function Log({ events, compact }: { events: Ev[]; compact?: boolean }) {
  const lines = useMemo(() => events.map((e) => ({ seq: e.seq, t: describe(e) })).filter((l) => l.t), [events]);
  return <div className="card"><h3>Registro</h3><div style={{ maxHeight: compact ? 240 : 360, overflow: "auto", fontSize: ".92rem" }}>{lines.slice(-60).reverse().map((l) => <div key={l.seq} style={{ padding: "2px 0", borderBottom: "1px solid #3a2c20" }}>{l.t}</div>)}{!lines.length && <span className="muted">Nada ainda.</span>}</div></div>;
}
function Owner({ campaignId, v, send }: { campaignId: string; v?: any; send?: (c: unknown) => void }) {
  const [out, setOut] = useState(""); const run = async (fn: () => Promise<string>) => { try { setOut(await fn()); } catch (e) { setOut(msg(e)); } };
  return <div className="card"><h3>Controles do mestre da mesa</h3><div className="row">
    <button className="ghost" onClick={() => run(async () => (await api<{ summary: string }>(`/v1/campaigns/${campaignId}/summarize`, { body: {} })).summary)}>Encerrar sessão e resumir</button>
    {v?.combat && <button className="ghost" onClick={() => send?.({ t: "skip", char: v.combat.current })}>Pular turno</button>}
    <button className="ghost" onClick={() => run(async () => { const r = await api<unknown>(`/v1/campaigns/${campaignId}/export?full=1`); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 1)], { type: "application/json" })); a.download = `campanha-${campaignId.slice(0, 8)}.json`; a.click(); return "Backup baixado (contém spoilers)."; })}>Baixar backup</button></div>{out && <p className="muted">{out}</p>}</div>;
}

export function Sheet({ v, me, send, freeText, aiOn, busy, events, sel, setSel, onTap, initialTab }: any) {
  const [tab, setTab] = useState<(typeof TABS)[number]>(initialTab ?? "Ações"); const [text, setText] = useState("");
  if (!me) return <p className="muted">Você não tem personagem nesta campanha.</p>;
  const myTurn = !v.combat || v.combat.current === me.id; const down = me.status !== "ok";
  const enemies: any[] = v.enemies; const allies = Object.values<any>(v.chars).filter((c) => c.id !== me.id && c.status !== "dead");
  const near = (p: Cell, r: number) => dist(me.pos, p) <= r;
  const inventory = me.inventory as { item: string; qty: number; equipped?: boolean }[];
  return (
    <>
      <div className="card" style={{ margin: "6px 0" }}><strong>{me.name}</strong> · {SPECIES[me.species].name} {CLASSES[me.cls].name} · nível {me.level}
        <div className="bar" aria-label={`Vida ${me.hp} de ${me.hpMax}`}><i style={{ width: `${(100 * me.hp) / me.hpMax}%` }} /></div>
        <span className="muted">Vida {me.hp}/{me.hpMax} · {me.resource.kind === "mana" ? "Mana" : "Fôlego"} {me.resource.cur}/{me.resource.max} · Defesa {me.defense} {down ? "· caído" : ""}</span>
        {v.combat && <p style={{ margin: "6px 0 0" }}><span className="badge">{myTurn ? "É a sua vez" : "Aguarde a sua vez"}</span> {v.combat.mode === "simple" && <span className="muted">Distância: {["corpo a corpo", "perto", "longe"][v.combat.gap]}</span>}</p>}</div>
      <div role="tablist" className="tabs">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "" : "ghost"} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === "Ficha" && <div className="card"><p className="muted">{me.backstory || "Sem história."}</p><table><tbody>{Object.entries<number>(me.attrs).map(([k, val]) => <tr key={k}><td style={{ textTransform: "capitalize" }}>{k}</td><td>{val}</td></tr>)}</tbody></table><p>Perícias: {me.skills.join(", ") || "—"}</p><p>Condições: {me.conditions.map((c: any) => COND_TEXT[c.id] ?? c.id).join(", ") || "nenhuma"}</p><p>Dinheiro: {Math.floor(me.copper / 10000)} ouro, {Math.floor((me.copper % 10000) / 100)} prata, {me.copper % 100} cobre · XP {me.xp}</p></div>}
      {tab === "Inventário" && <div className="card"><ul className="members">{inventory.map((i) => { const d = ITEMS[i.item]; return <li key={i.item}><span>{i.qty}× {d?.name ?? i.item} {i.equipped && <span className="badge">equipado</span>}</span><span>{["weapon", "armor", "shield"].includes(d?.kind) && <button className="ghost" disabled={busy || (!!v.combat && !myTurn)} onClick={() => send({ t: "equip", char: me.id, item: i.item })}>{i.equipped ? "Guardar" : "Equipar"}</button>}{d?.kind === "consumable" && <button className="ghost" disabled={busy || (!!v.combat && !myTurn)} onClick={() => send({ t: "item", char: me.id, item: i.item })}>Usar</button>}</span></li>; })}</ul></div>}
      {tab === "Habilidades" && <div className="card"><ul className="members">{me.powers.map((p: string) => <li key={p}><span><strong>{POWERS[p].name}</strong> <span className="muted">custo {POWERS[p].cost} · alcance {POWERS[p].range}</span></span></li>)}</ul></div>}
      {tab === "Missões" && <div className="card">{v.quests.map((q: any) => <div key={q.id} style={{ margin: "8px 0" }}><strong>{q.title}</strong> <span className="badge">{({ accepted: "aceita", in_progress: "em andamento", completed: "concluída", failed: "falhou", available: "disponível" } as any)[q.state] ?? q.state}</span><div className="muted">{q.text}</div><ul>{q.objectives.map((o: any, i: number) => <li key={i} style={{ textDecoration: o.done ? "line-through" : undefined }}>{o.text}</li>)}</ul></div>)}{v.facts.length > 0 && <><h3>O que você sabe</h3><ul>{v.facts.map((f: any) => <li key={f.id}>{f.text} {!f.shared && <button className="ghost" style={{ minHeight: 30 }} onClick={() => send({ t: "share", char: me.id, fact: f.id })}>Compartilhar</button>}</li>)}</ul></>}</div>}
      {tab === "Histórico" && <Log events={events} />}
      {tab === "Ações" && <div>
        <MapCanvas view={v} selected={sel} onTap={onTap} height={300} />
        {v.combat?.mode === "simple" && myTurn && !down && <div className="card"><p className="muted">Mude a distância (uma vez por turno):</p><div className="row">{[0, 1, 2].filter((g) => Math.abs(g - v.combat.gap) === 1).map((g) => <button key={g} className="ghost" disabled={busy || v.combat.actions.moved >= 1} onClick={() => send({ t: "move", char: me.id, to: { x: g, y: 0 } })}>{g < v.combat.gap ? "Aproximar" : "Afastar"} ({["corpo a corpo", "perto", "longe"][g]})</button>)}</div></div>}
        {v.combat && !down && <div className="card"><h3>Combate</h3>{enemies.map((e) => <div key={e.id} className="row" style={{ alignItems: "center", margin: "4px 0" }}><span>{e.name} <span className="muted">{e.hp}/{e.hpMax}</span></span><span style={{ flex: "none" }}><button disabled={busy || !myTurn || v.combat.actions.used} onClick={() => send({ t: "attack", char: me.id, target: e.id })}>Atacar</button> {me.powers.filter((p: string) => POWERS[p].kind === "attack").map((p: string) => <button key={p} className="ghost" disabled={busy || !myTurn || v.combat.actions.used || me.resource.cur < POWERS[p].cost} onClick={() => send({ t: "power", char: me.id, power: p, target: e.id })}>{POWERS[p].name}</button>)}</span></div>)}
          <div className="row">{me.powers.filter((p: string) => POWERS[p].kind !== "attack").map((p: string) => <button key={p} className="ghost" disabled={busy || !myTurn || v.combat.actions.used || me.resource.cur < POWERS[p].cost} onClick={() => send({ t: "power", char: me.id, power: p, target: POWERS[p].kind === "heal" ? (allies.find((a) => a.hp < a.hpMax)?.id ?? me.id) : me.id })}>{POWERS[p].name}</button>)}<button className="ghost" disabled={busy || !myTurn || v.combat.actions.used} onClick={() => send({ t: "dodge", char: me.id })}>Esquivar</button>{allies.filter((a) => near(a.pos, 1) || v.combat.mode === "simple").slice(0, 2).map((a) => <button key={a.id} className="ghost" disabled={busy || !myTurn || v.combat.actions.used} onClick={() => send({ t: "help", char: me.id, target: a.id })}>Ajudar {a.name}</button>)}<button disabled={busy || !myTurn} onClick={() => send({ t: "endTurn", char: me.id })}>Encerrar turno</button></div></div>}
        {!v.combat && !down && <div className="card"><h3>Por perto</h3>
          {v.objects.filter((o: any) => near(o.pos, 1) && !(o.kind === "door" && o.open) && !o.looted).map((o: any) => <button key={o.id} className="ghost" style={{ margin: 3 }} disabled={busy} onClick={() => send({ t: "interact", char: me.id, obj: o.id })}>{({ door: "Abrir porta", chest: "Abrir baú", lever: "Acionar alavanca", note: "Ler" } as any)[o.kind]}</button>)}
          {v.npcs.filter((n: any) => n.alive && near(n.pos, 2)).map((n: any) => <div key={n.id}><strong>{n.name}</strong> <span className="muted">{n.role}</span><div><button className="ghost" style={{ margin: 3 }} disabled={busy} onClick={() => send({ t: "ask", char: me.id, npc: n.id, topic: "" })}>Cumprimentar</button>{n.topics.map((t: any) => <button key={t.id} className="ghost" style={{ margin: 3 }} disabled={busy || t.used} onClick={() => send({ t: "ask", char: me.id, npc: n.id, topic: t.id })}>{t.label}</button>)}</div></div>)}
          <div className="row" style={{ marginTop: 8 }}><button className="ghost" disabled={busy} onClick={() => send({ t: "search", char: me.id })}>Procurar</button><button className="ghost" disabled={busy} onClick={() => send({ t: "rest", char: me.id, kind: "short" })}>Descanso curto</button><button className="ghost" disabled={busy} onClick={() => send({ t: "rest", char: me.id, kind: "long" })}>Descanso longo</button></div></div>}
        {aiOn && !down && <div className="card"><label htmlFor="ft">Falar com o mestre (ação livre)</label><div className="row"><input id="ft" value={text} maxLength={300} placeholder="Ex.: tento convencer o guarda a me deixar passar" onChange={(e) => setText(e.target.value)} /><button style={{ flex: "none" }} disabled={busy || !text.trim()} onClick={() => { freeText(me.id, text); setText(""); }}>Enviar</button></div></div>}
        {down && <p className="err">Você está caído. Aguarde ajuda ou o fim do combate.</p>}
      </div>}
    </>
  );
}
