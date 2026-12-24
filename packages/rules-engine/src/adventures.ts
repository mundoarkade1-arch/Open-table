import type { Blueprint } from "./blueprint";
import type { MapDef } from "./types";

class Grid {
  g: string[][];
  constructor(public w: number, public h: number, fill = "#") { this.g = Array.from({ length: h }, () => Array(w).fill(fill)); }
  rect(x1: number, y1: number, x2: number, y2: number, ch: string) { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) this.g[y][x] = ch; return this; }
  set(x: number, y: number, ch: string) { this.g[y][x] = ch; return this; }
  rows() { return this.g.map((r) => r.join("")); }
}
const map = (id: string, name: string, g: Grid, areas: MapDef["areas"], spawn: MapDef["spawn"]): MapDef => ({ id, name, w: g.w, h: g.h, rows: g.rows(), areas, spawn });

// ===== 1. A Última Barca (mistério no porto) =====
function porto(): Blueprint {
  const g = new Grid(30, 16, "#");
  g.rect(1, 1, 28, 2, "~").rect(1, 3, 28, 4, ".").rect(1, 10, 28, 11, ".").rect(1, 12, 28, 14, ",").rect(1, 5, 28, 9, ".");
  for (const [x1, x2] of [[2, 8], [11, 17], [20, 26]]) { g.rect(x1, 5, x2, 9, "#").rect(x1 + 1, 6, x2 - 1, 8, "."); }
  g.set(5, 9, ".").set(14, 9, ".").set(23, 9, ".");
  g.rect(24, 6, 25, 8, ","); // porão dentro do armazém (grama = piso de terra)
  const m = map("porto", "Porto de Vila Salgada", g, [
    { id: "cais", name: "O Cais", x1: 1, y1: 3, x2: 28, y2: 4 }, { id: "taverna", name: "Taverna do Anzol", x1: 3, y1: 6, x2: 7, y2: 8 },
    { id: "escritorio", name: "Escritório da Companhia", x1: 12, y1: 6, x2: 16, y2: 8 }, { id: "armazem3", name: "Armazém 3", x1: 21, y1: 6, x2: 25, y2: 8 }, { id: "rua", name: "Rua do Porto", x1: 1, y1: 10, x2: 28, y2: 11 },
  ], [{ x: 13, y: 11 }, { x: 14, y: 11 }, { x: 15, y: 11 }, { x: 16, y: 11 }]);
  return {
    schema_version: 1, id: "barca", title: "A Última Barca", tone: "mistério",
    premise: "Em Vila Salgada, trabalhadores do cais somem nas noites sem lua. Todos falam de uma barca sem luzes que parte do Armazém 3. A guarda diz que está tudo sob controle, mas o Armador Veloso paga caro por silêncio. Descubram a verdade antes da próxima noite sem lua.",
    map: m,
    npcs: [
      { id: "bento", name: "Bento, o pescador", role: "pescador do cais", personality: "calado e supersticioso", voice: "fala baixo, olha para o mar", pos: { x: 6, y: 4 }, publicInfo: "Pescador velho que dorme no cais.", secrets: [], knows: ["f_barca"], greeting: "— Não gosto de falar à luz do dia, forasteiro. Mas o mar viu coisas.", topics: [{ id: "barca", label: "A barca sem luzes", fact: "f_barca", ok: "— Toda noite sem lua, uma barca negra encosta no Armazém 3. Sem lanterna, sem voz. Só o ranger dos remos.", shared: true, once: true }] },
      { id: "marta", name: "Marta, a taverneira", role: "dona da Taverna do Anzol", personality: "esperta, desconfia de estranhos", voice: "direta, bem-humorada", pos: { x: 5, y: 7 }, publicInfo: "Dona da taverna; conhece todo mundo.", secrets: ["Guarda uma chave do armazém como pagamento de uma dívida"], knows: ["f_prata"], greeting: "— Sentem-se, sentem-se! O que vai ser? E nada de briga, a madeira é cara.", topics: [{ id: "prata", label: "Quem anda gastando prata?", fact: "f_prata", check: { skill: "persuasao", dc: 12 }, ok: "— Os homens do Veloso. Bebem e pagam em prata nova, e nunca perguntam de onde vem o peixe.", fail: "— Prata? Eu aceito qualquer moeda, moço. Não olho a cara delas.", once: true }, { id: "chave", label: "Pedir a chave do Armazém 3", check: { skill: "persuasao", dc: 14 }, ok: "— Fica entre nós... Um capanga deixou isso em penhor. Mas não me deixem na mão.", fail: "— Chave? Que chave? Nunca vi.", once: true }] },
      { id: "doran", name: "Doran, o guarda", role: "guarda do cais", personality: "cansado, leal à guarda", voice: "frases curtas, olhar duro", pos: { x: 20, y: 11 }, publicInfo: "Guarda do porto, faz ronda na rua.", secrets: ["Aceita suborno em prata"], knows: ["f_horario"], greeting: "— Circulando. Sem confusão no meu turno.", topics: [{ id: "horario", label: "Sobre as noites sem lua", fact: "f_horario", check: { skill: "intimidacao", dc: 13 }, ok: "— Tá bom, tá bom. Me mandam ficar longe do cais depois da meia-noite. Ordem do escritório da Companhia.", fail: "— Não tenho nada a dizer.", once: true }] },
    ],
    enemies: [
      { id: "capanga1", template: "capanga", pos: { x: 22, y: 7 } }, { id: "capanga2", template: "capanga", pos: { x: 24, y: 7 } }, { id: "veloso", template: "veloso", pos: { x: 24, y: 6 } },
    ],
    objects: [
      { id: "porta_taverna", kind: "door", pos: { x: 5, y: 9 } }, { id: "porta_escritorio", kind: "door", pos: { x: 14, y: 9 } },
      { id: "porta_armazem", kind: "door", pos: { x: 23, y: 9 }, locked: true, key: "chave_ferrugem" },
      { id: "livro_registro", kind: "chest", pos: { x: 12, y: 6 }, hidden: true, revealDc: 12, loot: [{ item: "chave_ferrugem", qty: 1 }], copper: 2000, text: "Gaveta secreta" },
      { id: "manifesto", kind: "note", pos: { x: 16, y: 6 }, text: "Manifestos de carga: 'peixe salgado' chega vazio e parte pesado toda noite sem lua. A assinatura é de Veloso." },
      { id: "alavanca_cela", kind: "lever", pos: { x: 25, y: 8 }, sets: "prisioneiros_livres" },
    ],
    quests: [
      { id: "q_pistas", title: "Rumores do cais", publicText: "Descubra o que se sabe sobre os desaparecimentos.", xp: 150, objectives: [
        { id: "o_bento", text: "Ouça o pescador Bento sobre a barca", trigger: { type: "topic", npc: "bento", topic: "barca" }, visible: true },
        { id: "o_manifesto", text: "Leia o manifesto no escritório da Companhia", trigger: { type: "interact", obj: "manifesto" }, visible: true },
      ] },
      { id: "q_armazem", title: "O Armazém 3", publicText: "Entre no Armazém 3, derrote quem estiver lá e liberte os desaparecidos.", requires: ["q_pistas"], xp: 400, rewardCopper: 15000, setsFlags: ["fim_justica"], objectives: [
        { id: "o_entrar", text: "Entrar no Armazém 3", trigger: { type: "enter_area", area: "armazem3" }, visible: true },
        { id: "o_veloso", text: "Derrotar o Armador Veloso", trigger: { type: "enemy_defeated", enemy: "veloso" }, visible: true },
        { id: "o_cela", text: "Abrir a cela dos desaparecidos", trigger: { type: "interact", obj: "alavanca_cela" }, visible: true },
      ] },
    ],
    events: [{ id: "emboscada", when: { type: "enter_area", area: "armazem3" }, effects: [{ type: "say", text: "Passos pesados ecoam entre os caixotes. Vocês não estão sozinhos." }, { type: "start_combat", enemies: ["capanga1", "capanga2", "veloso"], mode: "tactical" }] }],
    facts: [{ id: "f_barca", text: "Uma barca sem luzes encosta no Armazém 3 nas noites sem lua.", vis: "public" }, { id: "f_prata", text: "Os homens de Veloso pagam tudo com prata nova.", vis: "public" }, { id: "f_horario", text: "A guarda foi mandada ficar longe do cais depois da meia-noite, por ordem da Companhia.", vis: "public" }],
    endings: [{ id: "justica", flag: "fim_justica", text: "Os desaparecidos voltam para casa e o Armador Veloso é levado em correntes. Vila Salgada dorme em paz... por enquanto." }],
  };
}

// ===== 2. Ruínas de Vale Cinzento (exploração, fog of war) =====
function ruinas(): Blueprint {
  const g = new Grid(30, 20, "#");
  g.rect(11, 15, 18, 18, ".").rect(14, 9, 15, 14, ".").rect(8, 4, 21, 8, ".").rect(2, 4, 6, 8, ".").set(7, 6, ".").rect(23, 3, 27, 9, ".").set(22, 6, ".");
  g.rect(9, 5, 10, 5, ",");
  const m = map("ruinas", "Ruínas de Vale Cinzento", g, [
    { id: "entrada", name: "Entrada", x1: 11, y1: 15, x2: 18, y2: 18 }, { id: "corredor", name: "Corredor de pedra", x1: 14, y1: 9, x2: 15, y2: 14 },
    { id: "salao", name: "Salão dos Ossos", x1: 8, y1: 4, x2: 21, y2: 8 }, { id: "arquivo", name: "Arquivo esquecido", x1: 2, y1: 4, x2: 6, y2: 8 }, { id: "cripta", name: "Cripta", x1: 23, y1: 3, x2: 27, y2: 9 },
  ], [{ x: 13, y: 17 }, { x: 14, y: 17 }, { x: 15, y: 17 }, { x: 16, y: 17 }]);
  return {
    schema_version: 1, id: "ruinas", title: "Ruínas de Vale Cinzento", tone: "aventura sombria",
    premise: "Uma antiga fortaleza afundou em Vale Cinzento, e algo lá embaixo faz os mortos caminharem. A arqueóloga Ilva precisa que alguém recupere a chave da cripta e quebre o selo do Guardião Cinzento antes que a névoa chegue à aldeia.",
    map: m,
    npcs: [{ id: "ilva", name: "Ilva, a arqueóloga", role: "pesquisadora", personality: "curiosa e nervosa", voice: "fala rápido, muda de assunto", pos: { x: 13, y: 16 }, publicInfo: "Estuda as ruínas há anos.", secrets: [], knows: ["f_ruina", "f_chave"], greeting: "— Finalmente! Não toquem em nada sem me avisar... Quer dizer, toquem em tudo, mas com cuidado.", topics: [
      { id: "ruina", label: "O que são estas ruínas?", fact: "f_ruina", ok: "— Uma fortaleza selada por seus próprios defensores. O Guardião Cinzento ainda vigia a cripta.", shared: true, once: true },
      { id: "chave", label: "Como entrar na cripta?", fact: "f_chave", check: { skill: "conhecimento", dc: 10 }, ok: "— A porta tem fechadura de ferro. A chave deve estar escondida no arquivo, a oeste do salão. Procurem com calma.", fail: "— Hm... os mapas estão molhados. Tentem de novo mais tarde.", shared: true }] }],
    enemies: [{ id: "esq1", template: "esqueleto", pos: { x: 12, y: 6 } }, { id: "esq2", template: "esqueleto", pos: { x: 17, y: 5 } }, { id: "guardiao", template: "guardiao_cinzento", pos: { x: 26, y: 6 } }, { id: "esq3", template: "esqueleto", pos: { x: 25, y: 4 } }],
    objects: [
      { id: "porta_arquivo", kind: "door", pos: { x: 7, y: 6 } }, { id: "porta_cripta", kind: "door", pos: { x: 22, y: 6 }, locked: true, key: "chave_ferrugem" },
      { id: "bau_arquivo", kind: "chest", pos: { x: 3, y: 5 }, hidden: true, revealDc: 11, loot: [{ item: "chave_ferrugem", qty: 1 }, { item: "pocao_cura", qty: 1 }] },
      { id: "diario", kind: "note", pos: { x: 5, y: 7 }, text: "'O Guardião só cai se vencermos o último golpe... mas nós o selamos por medo.'" },
      { id: "bau_salao", kind: "chest", pos: { x: 20, y: 8 }, loot: [{ item: "amuleto", qty: 1 }], copper: 3000 },
    ],
    quests: [
      { id: "q_chave", title: "A chave perdida", publicText: "Encontre a chave da cripta no Arquivo.", xp: 150, objectives: [{ id: "o_chave", text: "Obter a chave enferrujada", trigger: { type: "item_acquired", item: "chave_ferrugem" }, visible: true }] },
      { id: "q_cripta", title: "O Guardião Cinzento", publicText: "Entre na cripta e destrua o Guardião.", requires: ["q_chave"], xp: 450, rewardCopper: 20000, setsFlags: ["fim_vale"], objectives: [
        { id: "o_cripta", text: "Entrar na cripta", trigger: { type: "enter_area", area: "cripta" }, visible: true }, { id: "o_guardiao", text: "Derrotar o Guardião Cinzento", trigger: { type: "enemy_defeated", enemy: "guardiao" }, visible: true }] },
    ],
    events: [
      { id: "emboscada_salao", when: { type: "enter_area", area: "salao" }, effects: [{ type: "say", text: "Ossos se erguem do chão do salão, rangendo." }, { type: "start_combat", enemies: ["esq1", "esq2"], mode: "tactical" }] },
      { id: "boss", when: { type: "enter_area", area: "cripta" }, effects: [{ type: "say", text: "O Guardião Cinzento abre os olhos de pedra." }, { type: "start_combat", enemies: ["guardiao", "esq3"], mode: "tactical" }] },
    ],
    facts: [{ id: "f_ruina", text: "A fortaleza foi selada pelos próprios defensores; o Guardião Cinzento vigia a cripta.", vis: "public" }, { id: "f_chave", text: "A chave da cripta está escondida no arquivo, a oeste do salão.", vis: "public" }],
    endings: [{ id: "vale_salvo", flag: "fim_vale", text: "O Guardião desaba em pó e a névoa recua. Vale Cinzento respira outra vez, e a aldeia ganha heróis." }],
  };
}

// ===== 3. O Festival das Máscaras (intriga social; combate simplificado opcional) =====
function festival(): Blueprint {
  const g = new Grid(28, 16, "#");
  g.rect(1, 1, 26, 14, ".").rect(1, 1, 26, 2, ",").rect(1, 13, 26, 14, ",");
  g.rect(1, 3, 6, 12, "#").rect(2, 4, 5, 11, ".").rect(6, 7, 6, 8, "."); // beco (oeste): sala estreita com saída em x=6
  g.rect(20, 5, 26, 10, "#").rect(21, 6, 25, 9, ".").set(20, 7, "."); // palco coberto (leste)
  const m = map("festival", "Praça das Máscaras", g, [
    { id: "praca", name: "Praça Central", x1: 7, y1: 3, x2: 19, y2: 12 }, { id: "beco", name: "Beco dos Ladrões", x1: 2, y1: 4, x2: 5, y2: 11 }, { id: "palco", name: "Palco", x1: 21, y1: 6, x2: 25, y2: 9 }, { id: "barracas", name: "Barracas", x1: 8, y1: 13, x2: 19, y2: 14 },
  ], [{ x: 12, y: 8 }, { x: 13, y: 8 }, { x: 12, y: 9 }, { x: 13, y: 9 }]);
  return {
    schema_version: 1, id: "festival", title: "O Festival das Máscaras", tone: "intriga",
    premise: "Durante o Festival das Máscaras, o Amuleto de Bronze da cidade sumiu do palco. O mestre de cerimônias promete uma recompensa. Todos usam máscaras, todos têm algo a esconder. Descubram o ladrão e acusem a pessoa certa na urna da praça.",
    map: m,
    npcs: [
      { id: "lia", name: "Lia, a musicista", role: "musicista do palco", personality: "tímida, observadora", voice: "voz suave, hesita", pos: { x: 21, y: 7 }, publicInfo: "Toca alaúde no palco principal.", secrets: [], knows: ["f_testemunha"], greeting: "— Ah... oi. Estou tentando não errar as notas, desculpe.", topics: [{ id: "testemunho", label: "Você viu alguma coisa no palco?", fact: "f_testemunha", ok: "— Vi um homem de máscara dourada mexer na caixa do amuleto. Ele tinha um anel com selo de balança.", once: true }] },
      { id: "teodoro", name: "Teodoro, o mercador", role: "mercador de máscaras", personality: "simpático demais", voice: "fala muito, ri alto", pos: { x: 15, y: 12 }, publicInfo: "Vende máscaras nas barracas.", secrets: ["É o ladrão: escondeu o amuleto atrás da barraca"], knows: ["f_compra"], greeting: "— Máscaras! Máscaras para todos os gostos e todos os segredos!", topics: [{ id: "compra", label: "Perguntar sobre o anel de balança", fact: "f_compra", check: { skill: "intuicao", dc: 13 }, ok: "— Anel? Eu... quer dizer, todo mercador usa balança, não é? (Ele esconde a mão e transpira.)", fail: "— Um anel? Vendo máscaras, meu amigo, não joias!", once: true }] },
      { id: "corvina", name: "Lady Corvina", role: "nobre mascarada", personality: "altiva, reservada", voice: "fala pausada, cortante", pos: { x: 10, y: 5 }, publicInfo: "Nobre da cidade, patrocinadora do festival.", secrets: ["Estava num encontro secreto durante o roubo"], knows: ["f_alibi"], greeting: "— Espero que o seu assunto seja breve. Tenho convidados.", topics: [{ id: "alibi", label: "Onde estava na hora do roubo?", fact: "f_alibi", check: { skill: "persuasao", dc: 14 }, ok: "— Num encontro que prefiro manter privado... com o cavalariço da casa Ferraz. Chame-o de testemunha, se for preciso.", fail: "— Isso não é da sua conta.", once: true }] },
      { id: "heitor", name: "Heitor, o guarda", role: "guarda do festival", personality: "sério, prestativo", voice: "objetivo", pos: { x: 8, y: 9 }, publicInfo: "Guarda de plantão.", secrets: [], knows: ["f_horario"], greeting: "— Mantenham a ordem. Se virem algo suspeito, avisem.", topics: [{ id: "horario", label: "A que horas sumiu o amuleto?", fact: "f_horario", ok: "— Entre o primeiro e o segundo sino. Eu vigiava a praça; só as barracas estavam fora de vista.", shared: true, once: true }] },
    ],
    enemies: [{ id: "ladrao1", template: "ladrao", pos: { x: 3, y: 6 } }, { id: "ladrao2", template: "ladrao", pos: { x: 4, y: 9 } }],
    objects: [
      { id: "amuleto_escondido", kind: "chest", pos: { x: 17, y: 13 }, hidden: true, revealDc: 14, loot: [{ item: "amuleto", qty: 1 }] },
      { id: "urna_mercador", kind: "lever", pos: { x: 13, y: 6 }, sets: "acusa_mercador" }, { id: "urna_corvina", kind: "lever", pos: { x: 11, y: 6 }, sets: "acusa_corvina" },
      { id: "cartaz", kind: "note", pos: { x: 9, y: 11 }, text: "Cartaz: 'O Amuleto de Bronze protege a cidade. Recompensa: 100 de prata a quem o devolver.'" },
    ],
    quests: [
      { id: "q_investigar", title: "Quem levou o amuleto?", publicText: "Colete pistas pela praça.", xp: 200, objectives: [
        { id: "o_lia", text: "Ouça o testemunho da musicista Lia", trigger: { type: "topic", npc: "lia", topic: "testemunho" }, visible: true },
        { id: "o_amuleto", text: "Encontre o amuleto escondido", trigger: { type: "item_acquired", item: "amuleto" }, visible: true }] },
      { id: "q_acusar", title: "A acusação", publicText: "Acuse o culpado na urna da praça.", requires: ["q_investigar"], xp: 300, objectives: [{ id: "o_acusar", text: "Acusar Teodoro, o mercador", trigger: { type: "flag", flag: "acusa_mercador" }, visible: true }] },
    ],
    events: [{ id: "assalto_beco", when: { type: "enter_area", area: "beco" }, effects: [{ type: "say", text: "Dois vultos saem das sombras do beco, de facas à mostra." }, { type: "start_combat", enemies: ["ladrao1", "ladrao2"], mode: "simple" }] }],
    facts: [{ id: "f_testemunha", text: "Lia viu um homem de máscara dourada, com anel de selo de balança, mexer na caixa do amuleto.", vis: "public" }, { id: "f_compra", text: "Teodoro reagiu mal à pergunta sobre o anel de balança.", vis: "public" }, { id: "f_alibi", text: "Lady Corvina tem um álibi: estava com o cavalariço da casa Ferraz.", vis: "public" }, { id: "f_horario", text: "O amuleto sumiu entre o primeiro e o segundo sino; só as barracas estavam fora de vista.", vis: "public" }],
    endings: [{ id: "justica", flag: "acusa_mercador", text: "Teodoro é desmascarado e o amuleto volta ao palco. O festival continua, e as máscaras agora escondem menos." }, { id: "injustica", flag: "acusa_corvina", text: "Lady Corvina, humilhada, deixa a cidade, e o verdadeiro ladrão escapa com o amuleto. O festival acaba em silêncio." }],
  };
}

export const ADVENTURES: Record<string, () => Blueprint> = { barca: porto, ruinas, festival };
export const ADVENTURE_INFO = [
  { id: "barca", title: "A Última Barca", tone: "mistério", blurb: "Desaparecimentos no cais e uma barca sem luzes. Investigação e um confronto final." },
  { id: "ruinas", title: "Ruínas de Vale Cinzento", tone: "aventura sombria", blurb: "Explore ruínas na escuridão, ache a chave e enfrente o Guardião." },
  { id: "festival", title: "O Festival das Máscaras", tone: "intriga", blurb: "Quem roubou o amuleto? Conversas, pistas e uma acusação. Poucas lutas." },
];
