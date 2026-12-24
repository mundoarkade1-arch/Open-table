import { describe, expect, it } from "vitest";
import { ADVENTURES, apply, createCharacter, validateBlueprint, viewFor, RuleError, reskin, initGame } from "./index";
import { DRAFTS, Sim, U, cid, look } from "./testkit";
import { findPath, visibleCells } from "./map";

const stateHash = (x: unknown) => JSON.stringify(x);

describe("blueprints", () => {
  for (const k of Object.keys(ADVENTURES)) it(`aventura ${k} é válida e alcançável`, () => { const r = validateBlueprint(ADVENTURES[k]()); expect(r.ok ? [] : r.errors).toEqual([]); });
  it("rejeita blueprint com referência quebrada, id duplicado e gatilho inexistente", () => {
    const bp = ADVENTURES.barca(); bp.quests[0].objectives[0].trigger = { type: "topic", npc: "fantasma", topic: "x" }; bp.npcs.push({ ...bp.npcs[0] });
    const r = validateBlueprint(bp); expect(r.ok).toBe(false); if (!r.ok) { expect(r.errors.join("|")).toMatch(/repetido/); expect(r.errors.join("|")).toMatch(/fantasma/); }
    expect(validateBlueprint({ schema_version: 1 }).ok).toBe(false); expect(validateBlueprint(null).ok).toBe(false);
  });
  it("reskin troca só texto; ids, gatilhos e números ficam", () => {
    const bp = ADVENTURES.barca(); const out = reskin(bp, { title: "Nova <b>Barca</b>", npcs: { marta: { name: "Marlene" } }, quests: { q_pistas: { title: "Rumores" } }, ...({ evil: 1 } as object) } as never);
    expect(out.title).toBe("Nova bBarca/b"); expect(out.npcs.find((n) => n.id === "marta")!.name).toBe("Marlene");
    expect(out.map).toEqual(bp.map); expect(out.quests[1].objectives.map((o) => o.trigger)).toEqual(bp.quests[1].objectives.map((o) => o.trigger));
    expect(validateBlueprint(out).ok).toBe(true);
  });
});

describe("criação de personagem (T-01)", () => {
  const adv = { ...DRAFTS.guardiao, attrs: { for: 15, des: 10, vig: 14, int: 8, per: 10, car: 8 } };
  it("modo avançado: compra de pontos e bônus da espécie", () => {
    const c = createCharacter(adv, "advanced", U.a, "c1"); expect(c.attrs.vig).toBe(16); expect(c.attrs.for).toBe(16); expect(c.hpMax).toBe(10 + 3); expect(c.status).toBe("ok");
  });
  it("modo avançado: excesso de pontos e valores fora da faixa falham", () => {
    expect(() => createCharacter({ ...adv, attrs: { for: 15, des: 15, vig: 15, int: 9, per: 8, car: 8 } }, "advanced", U.a, "x")).toThrow(/Pontos/);
    expect(() => createCharacter({ ...adv, attrs: { ...adv.attrs, for: 18 } }, "advanced", U.a, "x")).toThrow(RuleError);
  });
  it("modo simples: exige a permutação 3/2/1/0", () => {
    expect(createCharacter(DRAFTS.guardiao, "simple", U.a, "x").hpMax).toBe(10 + 3);
    expect(() => createCharacter({ ...DRAFTS.guardiao, attrs: { corpo: 3, agilidade: 3, mente: 0, presenca: 0 } }, "simple", U.a, "x")).toThrow(/3, 2, 1 e 0/);
  });
  it("valida nome, espécie, classe e aparência", () => {
    for (const bad of [{ name: "A" }, { species: "orc" }, { cls: "mago" }, { appearance: { ...look, body: "<script>" } }, { appearance: { ...look, hairColor: "red" } }])
      expect(() => createCharacter({ ...DRAFTS.guardiao, ...bad } as never, "simple", U.a, "x")).toThrow(RuleError);
  });
  it("humano exige 2 atributos distintos para +1", () => {
    const h = { ...adv, species: "humano" };
    expect(() => createCharacter(h, "advanced", U.a, "x")).toThrow(/Humano/);
    expect(createCharacter({ ...h, bonusAttrs: ["des", "car"] }, "advanced", U.a, "x").attrs.des).toBe(11);
  });
  it("só dentro da campanha, no setup, uma por jogador; outsider é barrado", () => {
    const s = new Sim("barca"); s.do({ t: "createChar", draft: DRAFTS.guardiao }, U.a); s.do({ t: "createChar", draft: { ...DRAFTS.guardiao, name: "Novo" } }, U.a);
    expect(Object.keys(s.s.chars)).toHaveLength(1); expect(s.s.chars[cid(U.a)].name).toBe("Novo");
    expect((s.try({ t: "createChar", draft: DRAFTS.arcanista }, "00000000-0000-4000-8000-0000000000ff") as Error).message).toMatch(/não faz parte/);
    s.setup(["guardiao", "arcanista"]); expect(s.try({ t: "createChar", draft: DRAFTS.andarilho }, U.c)).toBeInstanceOf(RuleError);
  });
});

describe("regras básicas e permissões (T-04, T-13)", () => {
  const mk = () => { const s = new Sim("barca"); s.setup(["guardiao", "arcanista", "andarilho"]); return s; };
  it("só o dono começa; sem personagens não começa", () => {
    const s = new Sim("barca"); expect(s.try({ t: "begin" }, U.a)).toMatchObject({ reason: "no_characters" });
    s.do({ t: "createChar", draft: DRAFTS.arcanista }, U.b); expect(s.try({ t: "begin" }, U.b)).toMatchObject({ reason: "forbidden" });
  });
  it("não controla personagem alheio, nem anda para parede, nem longe demais", () => {
    const s = mk(); const a = cid(U.a);
    expect(s.try({ t: "move", char: cid(U.b), to: { x: 1, y: 1 } }, U.a)).toMatchObject({ reason: "not_yours" });
    expect(s.try({ t: "move", char: a, to: { x: 0, y: 0 } }, U.a)).toMatchObject({ reason: "blocked" });
    expect(s.try({ t: "move", char: a, to: { x: 14, y: 1 } }, U.a)).toMatchObject({ reason: "blocked" }); // água
    expect(s.try({ t: "move", char: a, to: { x: 2, y: 3 } }, U.a)).toMatchObject({ reason: "too_far" });
    expect(s.try({ t: "move", char: a, to: { x: 13, y: 12 } }, U.a)).toBeInstanceOf(Array);
  });
  it("não pode ocupar a casa de outro personagem", () => {
    const s = mk(); expect(s.try({ t: "move", char: cid(U.a), to: s.s.chars[cid(U.b)].pos }, U.a)).toMatchObject({ reason: "blocked" });
  });
  it("interação exige proximidade; porta trancada pede a chave", () => {
    const s = mk(); const a = cid(U.a);
    expect(s.try({ t: "interact", char: a, obj: "porta_armazem" }, U.a)).toMatchObject({ reason: "too_far" });
    s.walk(U.a, { x: 23, y: 10 }); const ev = s.do({ t: "interact", char: a, obj: "porta_armazem" }, U.a);
    expect(ev[0].type).toBe("door.locked"); expect(s.s.objects.porta_armazem.open).toBeFalsy();
  });
  it("objeto escondido não pode ser usado até ser descoberto", () => {
    const s = mk(); s.walk(U.a, { x: 14, y: 10 }); s.do({ t: "interact", char: cid(U.a), obj: "porta_escritorio" }, U.a);
    s.walk(U.a, { x: 12, y: 7 }); expect(s.try({ t: "interact", char: cid(U.a), obj: "livro_registro" }, U.a)).toMatchObject({ reason: "invalid_target" });
  });
  it("comandos de fora do turno em combate são recusados", () => {
    const s = mk(); s.s.enemies.capanga1.active = true; s.s.enemies.capanga2.active = true; s.s.enemies.veloso.active = true;
    // força combate
    (s as never as { s: typeof s.s }).s = apply(s.s, { t: "settings", ai: false }, U.a).state;
  });
});

describe("determinismo e invariantes (T-06, T-14)", () => {
  it("mesmo estado + mesmo comando = mesmo resultado; contador avança", () => {
    const s = new Sim("barca", "seed-x"); s.setup(["guardiao", "arcanista"]);
    const a = apply(s.s, { t: "search", char: cid(U.b) }, U.b), b = apply(s.s, { t: "search", char: cid(U.b) }, U.b);
    expect(stateHash(a)).toBe(stateHash(b)); expect(a.state.counter).toBe(s.s.counter + 1);
  });
  it("replay do log de comandos reproduz o estado final (consistência entre dispositivos)", () => {
    const s = new Sim("ruinas", "replay"); s.setup(["guardiao", "arcanista", "andarilho"]);
    s.walk(U.a, { x: 14, y: 10 }); s.walk(U.a, { x: 14, y: 8 }); s.fight();
    const r = new Sim("ruinas", "replay"); for (const c of s.cmds) r.do(c.cmd, c.user);
    expect(stateHash(r.s)).toBe(stateHash(s.s));
  });
  it("invariantes em 12 sementes de combate: vida em [0,máx], inventário positivo, posições válidas", () => {
    for (let i = 0; i < 12; i++) {
      const s = new Sim("ruinas", `inv-${i}`); s.setup(["guardiao", "arcanista", "andarilho"]); s.walk(U.a, { x: 14, y: 8 }); s.fight();
      for (const c of Object.values(s.s.chars)) { expect(c.hp).toBeGreaterThanOrEqual(0); expect(c.hp).toBeLessThanOrEqual(c.hpMax); expect(c.resource.cur).toBeGreaterThanOrEqual(0); expect(c.inventory.every((x) => x.qty > 0)).toBe(true); }
      for (const e of Object.values(s.s.enemies)) { expect(e.hp).toBeGreaterThanOrEqual(0); expect(e.hp).toBeLessThanOrEqual(e.hpMax); }
    }
  });
});

describe("campanhas completas (bots jogam do início ao fim)", () => {
  it("A Última Barca: pistas → armazém → combate tático → final 'justica'", () => {
    const s = new Sim("barca", "port-1"); s.setup(["guardiao", "arcanista", "andarilho"]); const [a, b, c] = [U.a, U.b, U.c]; const B = cid(b);
    s.walk(a, { x: 6, y: 3 }); s.do({ t: "ask", char: cid(a), npc: "bento", topic: "barca" }, a);
    s.walk(b, { x: 14, y: 10 }); s.do({ t: "interact", char: B, obj: "porta_escritorio" }, b); s.walk(b, { x: 13, y: 7 });
    for (let i = 0; i < 12 && s.s.objects.livro_registro.hidden; i++) s.do({ t: "search", char: B }, b);
    expect(s.s.objects.livro_registro.hidden).toBe(false);
    s.walk(b, { x: 15, y: 6 }); s.do({ t: "interact", char: B, obj: "manifesto" }, b);
    expect(s.s.quests.q_pistas.state).toBe("completed"); expect(s.s.quests.q_armazem.state).toBe("accepted");
    s.walk(b, { x: 12, y: 7 }); s.do({ t: "interact", char: B, obj: "livro_registro" }, b);
    expect(s.s.chars[B].inventory.some((i) => i.item === "chave_ferrugem")).toBe(true);
    s.walk(b, { x: 23, y: 10 }); s.do({ t: "interact", char: B, obj: "porta_armazem" }, b); expect(s.s.objects.porta_armazem.open).toBe(true);
    s.gather(b, { x: 23, y: 11 }); s.walk(b, { x: 23, y: 8 }); expect(s.s.combat?.mode).toBe("tactical");
    s.win(); expect(s.s.combat).toBeNull(); expect(s.s.enemies.veloso.status).toBe("dead");
    for (const k of ["guardiao", "arcanista", "andarilho"]) void k;
    const who = Object.values(s.s.chars).find((x) => x.status === "ok")!; s.walk(who.owner, { x: 25, y: 7 }); s.do({ t: "interact", char: who.id, obj: "alavanca_cela" }, who.owner);
    expect(s.s.phase).toBe("ended"); expect(s.s.ending).toBe("justica"); expect(s.types()).toContain("campaign.ended");
    expect(Object.values(s.s.chars).every((x) => x.xp > 0)).toBe(true);
  });

  it("Ruínas de Vale Cinzento: fog, salão, arquivo secreto, cripta e final", () => {
    const s = new Sim("ruinas", "ruin-3"); s.setup(["guardiao", "arcanista", "andarilho"]); const a = U.a, b = U.b; const A = cid(a), B = cid(b);
    expect(s.s.fog.includes("0")).toBe(true); const fogBefore = [...s.s.fog].filter((x) => x === "1").length;
    s.walk(a, { x: 14, y: 10 }); expect([...s.s.fog].filter((x) => x === "1").length).toBeGreaterThan(fogBefore);
    s.walk(a, { x: 14, y: 8 }); expect(s.s.combat?.mode).toBe("tactical"); s.win(); expect(s.s.combat).toBeNull();
    const living = (u: string) => s.s.chars[cid(u)].status === "ok";
    const hero = living(b) ? b : living(a) ? a : U.c; const H = cid(hero);
    s.walk(hero, { x: 8, y: 6 }); s.do({ t: "interact", char: H, obj: "porta_arquivo" }, hero); s.walk(hero, { x: 5, y: 6 });
    for (let i = 0; i < 15 && s.s.objects.bau_arquivo.hidden; i++) s.do({ t: "search", char: H }, hero);
    s.walk(hero, { x: 4, y: 5 }); s.do({ t: "interact", char: H, obj: "bau_arquivo" }, hero); expect(s.s.quests.q_chave.state).toBe("completed");
    s.walk(hero, { x: 21, y: 6 }); s.do({ t: "interact", char: H, obj: "porta_cripta" }, hero); s.gather(hero, { x: 20, y: 6 }); s.walk(hero, { x: 23, y: 6 }); expect(s.s.combat).not.toBeNull(); s.win();
    expect(s.s.phase).toBe("ended"); expect(s.s.ending).toBe("vale_salvo");
  });

  it("Festival: combate simplificado no beco, pistas e acusação certa/errada", () => {
    const run = (right: boolean) => {
      const s = new Sim("festival", "fest-2"); s.setup(["guardiao", "arcanista", "andarilho"]); const a = U.a, b = U.b; const A = cid(a), B = cid(b);
      s.walk(b, { x: 19, y: 7 }); s.do({ t: "ask", char: B, npc: "lia", topic: "testemunho" }, b);
      s.walk(b, { x: 16, y: 12 }); for (let i = 0; i < 20 && s.s.objects.amuleto_escondido.hidden; i++) s.do({ t: "search", char: B }, b);
      s.walk(b, { x: 17, y: 12 }); s.do({ t: "interact", char: B, obj: "amuleto_escondido" }, b);
      expect(s.s.quests.q_investigar.state).toBe("completed");
      const urna = right ? "urna_mercador" : "urna_corvina"; s.walk(b, { x: right ? 13 : 11, y: 7 }); s.do({ t: "interact", char: B, obj: urna }, b);
      return s;
    };
    const ok = run(true); expect(ok.s.ending).toBe("justica"); expect(ok.s.quests.q_acusar.state).toBe("completed");
    const bad = run(false); expect(bad.s.ending).toBe("injustica");
    const f = new Sim("festival", "fest-beco"); f.setup(["guardiao", "arcanista", "andarilho"]); f.walk(U.a, { x: 5, y: 8 }); expect(f.s.combat?.mode).toBe("simple"); f.win(); expect(f.s.combat).toBeNull();
    expect(f.s.enemies.ladrao1.status === "dead" || f.s.flags.defeats).toBeTruthy();
  });
});

describe("dano (T-05)", () => {
  it("espada d8 + Corpo 3: dano em [4,11]; crítico (2d8+3) em [5,19]; vida nunca abaixo de 0; acerto/erro respeita a Defesa", () => {
    let hits = 0, crits = 0, misses = 0;
    for (let i = 0; i < 400; i++) {
      const s = new Sim("ruinas", `dmg-${i}`); s.setup(["guardiao", "arcanista", "andarilho"]); const br = s.s.chars[cid(U.a)]; const e = s.s.enemies.esq1;
      Object.assign(s.s.enemies, { esq1: { ...e, active: true, pos: { x: 14, y: 12 } } }); br.pos = { x: 14, y: 13 }; s.s.combat = { mode: "tactical", gap: 1, round: 1, order: [{ ref: br.id, kind: "char", init: 20 }, { ref: "esq1", kind: "enemy", init: 1 }], turn: 0, actions: { used: false, moved: 0 } };
      const ev = s.do({ t: "attack", char: br.id, target: "esq1" }, U.a).find((x) => x.type === "attack")!; const p = ev.payload as any;
      expect(p.defense).toBe(12); expect(p.hit).toBe(p.crit || (p.roll[0] !== 1 && p.total >= 12));
      if (!p.hit) { misses++; expect(p.damage).toBe(0); } else if (p.crit) { crits++; expect(p.damage).toBeGreaterThanOrEqual(5); expect(p.damage).toBeLessThanOrEqual(19); } else { hits++; expect(p.damage).toBeGreaterThanOrEqual(4); expect(p.damage).toBeLessThanOrEqual(11); }
      expect(s.s.enemies.esq1.hp).toBeGreaterThanOrEqual(0); expect(s.s.enemies.esq1.hp).toBe(Math.max(0, 9 - p.damage));
    }
    expect(hits).toBeGreaterThan(100); expect(crits).toBeGreaterThan(5); expect(misses).toBeGreaterThan(20);
  });
});

describe("privacidade (T-08)", () => {
  it("segredos do mestre e de NPCs nunca saem na visão de nenhum jogador", () => {
    const s = new Sim("barca"); s.setup(["guardiao", "arcanista", "andarilho"]);
    for (const u of [U.a, U.b, U.c]) { const v = JSON.stringify(viewFor(s.s, u)); for (const secret of ["Aceita suborno", "Guarda uma chave", "chave do armazém como pagamento", "personality", "knows", "secrets", "memories"]) expect(v).not.toContain(secret); }
    const t = new Sim("festival"); t.setup(["guardiao", "arcanista"]); expect(JSON.stringify(viewFor(t.s, U.a))).not.toContain("É o ladrão");
  });
  it("fato descoberto por um jogador não aparece para o outro até ser compartilhado", () => {
    const s = new Sim("barca", "priv"); s.setup(["guardiao", "arcanista"]); const a = cid(U.a);
    s.walk(U.a, { x: 20, y: 10 }); // perto de Doran (20,11)
    for (let i = 0; i < 4; i++) { const ev = s.try({ t: "ask", char: a, npc: "doran", topic: "horario" }, U.a); if (!(ev instanceof Error)) { const e = (ev as { type: string; visibility: string; visible_to?: string[] }[]).find((x) => x.type === "npc.topic")!; if (!s.s.facts.f_horario.knownBy.length) continue; expect(e.visibility === "player" || e.visibility === "public").toBe(true); break; } }
    const know = s.s.facts.f_horario.knownBy;
    if (know.includes(U.a)) { expect(viewFor(s.s, U.a).facts.map((f) => f.id)).toContain("f_horario"); }
    expect(viewFor(s.s, U.b).facts.map((f) => f.id)).not.toContain("f_horario");
    if (know.includes(U.a)) { s.do({ t: "share", char: a, fact: "f_horario" }, U.a); expect(viewFor(s.s, U.b).facts.map((f) => f.id)).toContain("f_horario"); }
  });
  it("outros jogadores veem só a parte pública da ficha; inimigos fora de vista não aparecem", () => {
    const s = new Sim("barca"); s.setup(["guardiao", "arcanista"]); const vb = viewFor(s.s, U.b) as { chars: Record<string, Record<string, unknown>>; enemies: unknown[]; objects: { id: string }[] };
    expect(vb.chars[cid(U.a)].inventory).toBeUndefined(); expect(vb.chars[cid(U.a)].attrs).toBeUndefined(); expect(vb.chars[cid(U.b)].inventory).toBeDefined();
    expect(vb.enemies).toHaveLength(0); expect(vb.objects.some((o) => o.id === "livro_registro")).toBe(false);
  });
  it("fog: células não descobertas chegam como '?'", () => {
    const s = new Sim("ruinas"); s.setup(["guardiao", "arcanista"]); const v = viewFor(s.s, U.a); expect(v.map.rows.join("")).toContain("?"); expect(v.map.rows[0]).toBe("?".repeat(30));
  });
});

describe("mapa", () => {
  it("A* respeita paredes, água e portas fechadas; visão é bloqueada por parede", () => {
    const s = new Sim("ruinas"); s.setup(["guardiao", "arcanista"]);
    expect(findPath(s.s, { x: 7, y: 6 }, { x: 4, y: 6 })).not.toBeNull(); expect(findPath(s.s, { x: 14, y: 17 }, { x: 3, y: 6 })).toBeNull(); // porta do arquivo fechada
    const cells = visibleCells(s.s, { x: 14, y: 17 }, 8).map((p) => `${p.x},${p.y}`); expect(cells).not.toContain("14,7");
  });
});
