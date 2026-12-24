import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import QRCode from "qrcode";
import { supabase, configured } from "./supabase";
import { api, ApiError } from "./api";
import Game from "./Game";

type Room = { id: string; name: string; invite_code: string; status: string; owner_id: string; max_players: number };
type Member = { user_id: string; role: string; profiles: { display_name: string } | null };
type Campaign = { id: string; title: string; mode: string } | null;

const codeFromUrl = () => /^\/j\/([A-Za-z0-9]{4,12})\/?$/.exec(location.pathname)?.[1]?.toUpperCase() ?? null;
const msg = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : "Algo deu errado.");

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener("online", on); addEventListener("offline", off);
    return () => { data.subscription.unsubscribe(); removeEventListener("online", on); removeEventListener("offline", off); };
  }, []);

  if (!configured) return <div className="wrap"><h1>Open Table</h1><p className="err">Configuração ausente: defina VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY e VITE_API_URL (veja .env.example).</p></div>;
  if (session === undefined) return <div className="wrap"><p className="muted">Carregando…</p></div>;

  return (
    <>
      {!online && <div className="offline" role="status">Sem conexão. Reconectando…</div>}
      <div className="wrap wide">
        <h1>Open Table</h1>
        {!session ? <Login /> : roomId ? <Lobby roomId={roomId} userId={session.user.id} onLeave={() => setRoomId(null)} /> : <Home onOpen={setRoomId} />}
        {session && <p className="muted"><button className="ghost" onClick={() => supabase.auth.signOut()}>Sair</button></p>}
      </div>
    </>
  );
}

function Login() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (signup: boolean) => {
    setBusy(true); setErr(""); setInfo("");
    const { data, error } = signup ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr(error.message.includes("Invalid login") ? "E-mail ou senha incorretos." : error.message);
    else if (signup && !data.session) setInfo("Conta criada. Confirme o e-mail que enviamos e depois entre.");
  };
  return (
    <div className="card" role="form" aria-label="Entrar">
      {codeFromUrl() && <p>Você foi convidado para a mesa <strong>{codeFromUrl()}</strong>. Entre para participar.</p>}
      <label htmlFor="em">E-mail</label><input id="em" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="pw">Senha (mínimo 8 caracteres)</label><input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {err && <p className="err" role="alert">{err}</p>}{info && <p className="muted" role="status">{info}</p>}
      <div className="row" style={{ marginTop: 14 }}>
        <button disabled={busy || !email || password.length < 8} onClick={() => go(false)}>Entrar</button>
        <button className="ghost" disabled={busy || !email || password.length < 8} onClick={() => go(true)}>Criar conta</button>
      </div>
    </div>
  );
}

function Home({ onOpen }: { onOpen: (id: string) => void }) {
  const [rooms, setRooms] = useState<Room[]>([]); const [name, setName] = useState(""); const [code, setCode] = useState(codeFromUrl() ?? "");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from("rooms").select("id,name,invite_code,status,owner_id,max_players").order("created_at", { ascending: false });
    setRooms((data as Room[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const join = useCallback(async (c: string) => {
    setBusy(true); setErr("");
    try {
      const r = await api<{ room_id: string }>("/v1/rooms/join", { body: { invite_code: c } });
      history.replaceState(null, "", "/"); onOpen(r.room_id);
    } catch (e) {
      // já estava na sala: só abre
      if (e instanceof ApiError && e.code === "duplicate") { const { data } = await supabase.from("rooms").select("id").eq("invite_code", c.toUpperCase()).maybeSingle(); if (data) { history.replaceState(null, "", "/"); return onOpen(data.id); } }
      setErr(msg(e));
    } finally { setBusy(false); }
  }, [onOpen]);

  useEffect(() => { const c = codeFromUrl(); if (c) join(c); }, [join]); // link/QR de convite entra sozinho

  const create = async () => {
    setBusy(true); setErr("");
    try { const r = await api<{ room_id: string }>("/v1/rooms", { body: { name, max_players: 4 } }); onOpen(r.room_id); }
    catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="card"><h2>Criar mesa</h2>
        <label htmlFor="rn">Nome da mesa</label><input id="rn" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <p><button disabled={busy || !name.trim()} onClick={create}>Criar sala</button></p></div>
      <div className="card"><h2>Entrar com código</h2>
        <label htmlFor="cd">Código de convite</label><input id="cd" value={code} maxLength={6} autoCapitalize="characters" onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <p><button disabled={busy || code.length < 6} onClick={() => join(code)}>Entrar</button></p></div>
      {err && <p className="err" role="alert">{err}</p>}
      {rooms.length > 0 && <div className="card"><h2>Minhas mesas</h2><ul className="members">{rooms.map((r) => <li key={r.id}><span>{r.name} <span className="muted">({r.status === "lobby" ? "aguardando" : "em jogo"})</span></span><button className="ghost" onClick={() => onOpen(r.id)}>Abrir</button></li>)}</ul></div>}
    </>
  );
}

function Lobby({ roomId, userId, onLeave }: { roomId: string; userId: string; onLeave: () => void }) {
  const [room, setRoom] = useState<Room | null>(null); const [members, setMembers] = useState<Member[]>([]); const [camp, setCamp] = useState<Campaign>(null);
  const [qr, setQr] = useState(""); const [adv, setAdv] = useState("barca"); const [mode, setMode] = useState("simple"); const [desc, setDesc] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [advs, setAdvs] = useState<{ adventures: { id: string; title: string; tone: string; blurb: string }[]; ai: boolean }>({ adventures: [], ai: false });
  useEffect(() => { api<typeof advs>("/v1/adventures").then(setAdvs).catch(() => {}); }, []);

  const load = useCallback(async () => {
    const [r, m, c] = await Promise.all([
      supabase.from("rooms").select("id,name,invite_code,status,owner_id,max_players").eq("id", roomId).maybeSingle(),
      supabase.from("room_members").select("user_id,role,profiles(display_name)").eq("room_id", roomId).order("joined_at"),
      supabase.from("campaigns").select("id,title,mode").eq("room_id", roomId).maybeSingle(),
    ]);
    if (r.data) setRoom(r.data as Room); setMembers((m.data as unknown as Member[]) ?? []); setCamp((c.data as Campaign) ?? null);
  }, [roomId]);

  useEffect(() => {
    load();
    const ch = supabase.channel(`room:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "campaigns", filter: `room_id=eq.${roomId}` }, load)
      .subscribe((s) => { if (s === "SUBSCRIBED") load(); }); // ao (re)conectar, busca o estado atual
    const vis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); supabase.removeChannel(ch); };
  }, [roomId, load]);

  const joinUrl = room ? `${location.origin}/j/${room.invite_code}` : "";
  useEffect(() => { if (joinUrl) QRCode.toDataURL(joinUrl, { margin: 1, width: 440 }).then(setQr); }, [joinUrl]);

  if (!room) return <p className="muted">Carregando a mesa…</p>;
  const isOwner = room.owner_id === userId;
  if (camp) return <Game campaignId={camp.id} aiOn={advs.ai} onLeave={onLeave} />;

  const start = async () => {
    setBusy(true); setErr("");
    try { await api("/v1/campaigns", { body: { room_id: room.id, adventure: adv, mode, description: desc || undefined }, idempotencyKey: crypto.randomUUID() }); await load(); }
    catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <button className="ghost" onClick={onLeave}>← Voltar</button>
      <div className="card"><h2>{room.name}</h2>
        {!camp && <><p className="muted">Compartilhe o código ou o QR. Jogadores abrem no celular.</p>
          <div className="code" aria-label="Código de convite">{room.invite_code}</div>
          {qr && <img className="qr" src={qr} alt={`QR Code para entrar na mesa ${room.invite_code}`} />}
          <p className="muted" style={{ textAlign: "center", wordBreak: "break-all" }}>{joinUrl}</p></>}
      </div>
      <div className="card"><h3>Jogadores ({members.length}/{room.max_players})</h3>
        <ul className="members">{members.map((m) => <li key={m.user_id}><span>{m.profiles?.display_name ?? "jogador"}{m.user_id === userId && " (você)"}</span>{m.role === "owner" && <span className="badge">mestre da mesa</span>}</li>)}</ul></div>
      {isOwner ? <div className="card"><h3>Escolher a aventura</h3>
          {advs.adventures.map((a) => <label key={a.id} className="card" style={{ display: "block", borderColor: adv === a.id ? "#d9a441" : undefined }}><input type="radio" name="adv" style={{ width: "auto", minHeight: 0, marginRight: 8 }} checked={adv === a.id} onChange={() => setAdv(a.id)} /><strong>{a.title}</strong> <span className="badge">{a.tone}</span><div className="muted">{a.blurb}</div></label>)}
          {advs.ai && <><label className="card" style={{ display: "block", borderColor: adv === "ai" ? "#d9a441" : undefined }}><input type="radio" name="adv" style={{ width: "auto", minHeight: 0, marginRight: 8 }} checked={adv === "ai"} onChange={() => setAdv("ai")} /><strong>Criada pela IA</strong><div className="muted">A IA reescreve o enredo sobre uma estrutura segura.</div></label>
            <label className="card" style={{ display: "block", borderColor: adv === "custom" ? "#d9a441" : undefined }}><input type="radio" name="adv" style={{ width: "auto", minHeight: 0, marginRight: 8 }} checked={adv === "custom"} onChange={() => setAdv("custom")} /><strong>Personalizada</strong><div className="muted">Descreva o que você quer.</div></label>
            {(adv === "ai" || adv === "custom") && <><label htmlFor="ds">{adv === "custom" ? "Descreva a campanha" : "Tema ou tom (opcional)"}</label><input id="ds" value={desc} maxLength={600} onChange={(e) => setDesc(e.target.value)} /></>}</>}
          <label htmlFor="md">Modo de regras</label><select id="md" value={mode} onChange={(e) => setMode(e.target.value)}><option value="simple">Simplificado (para iniciantes)</option><option value="advanced">Avançado</option></select>
          {members.length < 2 && <p className="muted">É preciso ao menos 2 jogadores na sala.</p>}
          {err && <p className="err" role="alert">{err}</p>}
          <p><button disabled={busy || members.length < 2} onClick={start}>Iniciar campanha</button></p></div>
        : <p className="muted">Aguardando o dono da sala iniciar a campanha…</p>}
    </>
  );
}
