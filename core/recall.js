// THE MACHINE // TERUGKIJKEN (feature 129): wanneer is een beeld het bewaren waard, wat stond erop, en welk beeld hoort bij een gewone vraag?
// - Alleen echte veranderingen: er komt of gaat iemand, iemand doet lang iets anders, of er staat ineens iets wat er niet stond (een pakje bij de deur).
// - Gemma schrijft in het Engels op wat ze ziet. Vragen mogen in het Nederlands: deze lijst zet de woorden om, een onbekend woord vraagt ze aan Gemma.
// moment: { id, ts, cam, why: WHO | MOVE | SCENE, who: [pid], n: aantal mensen, d: null | { people: [{ looks, wears, carries, does }], things: [], scene } }
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, KEEP = 14 * U.DAY, MAX = 3000, W = 32, H = 24, CELL = 20, EMPTY = .012, MOVED = .35, CALM = 3;

  /* ---------- wanneer bewaren ---------- */
  // deel van de vakjes dat echt veranderde; een lamp die alles even lichter maakt telt niet
  function diff(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += b[i] - a[i]; const m = s / a.length; let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(b[i] - a[i] - m) > CELL) n++; return { part: n / a.length, light: Math.abs(m) }; }
  // st: onthouden per camera. o: { px: grijswaarden W x H, sig: wie er in beeld is ("" = niemand), own: alleen ADMIN } elke 2 s -> reden om te bewaren of null
  function gate(st, o, now) {
    const copy = () => Uint8Array.from(o.px), since = now - (st.at || 0), prev = st.prev; st.same = st.sig === o.sig ? (st.same || 0) + 1 : 0; st.sig = o.sig; st.prev = copy(); let why = null;
    if (o.sig) {
      st.calm = 0; if (st.same < 1) return null;                                 // twee keer achter elkaar dezelfde mensen: geen flits
      if (o.sig !== st.saved) { if (since >= 15000) why = "WHO"; } else if (since >= (o.own ? 20 : 5) * U.MIN && diff(st.ref, o.px).part >= MOVED) why = "MOVE";
      if (why) { st.saved = o.sig; st.ref = copy(); }
    } else {
      if (st.same > 14) st.saved = "";                                           // een halve minuut niemand: dezelfde persoon daarna is een nieuw bezoek
      const still = prev && diff(prev, o.px).part < EMPTY / 2; st.calm = still ? (st.calm || 0) + 1 : 0; if (st.calm < CALM || st.same < CALM) return null;
      if (!st.empty) { st.empty = copy(); return null; } const d = diff(st.empty, o.px); if (d.light > 30) { st.empty = copy(); return null; }                  // licht aan of uit
      if (d.part >= EMPTY && since >= U.MIN) { why = "SCENE"; st.empty = copy(); }
    }
    if (why) st.at = now; return why;
  }

  /* ---------- wat Gemma moet zeggen ---------- */
  const LOOK = "This is one photo from a home security camera. Describe only what you can really see. Never guess names. If something is unclear, leave it out. Answer in English, short phrases separated by commas. " +
    "For each person: looks (hair, beard, glasses, hat), wears (each piece of clothing with its color), carries (what they hold or carry, empty if nothing), does (what they are doing). things: noticeable objects with color, at most 8. scene: one short sentence.";
  const str = { type: "string" }, SCHEMA = { type: "object", properties: { people: { type: "array", items: { type: "object", properties: { looks: str, wears: str, carries: str, does: str }, required: ["looks", "wears", "carries", "does"] } }, things: { type: "array", items: str }, scene: str }, required: ["people", "things", "scene"] };
  const NONE = /^(no|none|nothing|empty|n\/?a|unknown|unclear|not visible|-+)\b.*$/i, txt = (v, n) => { const s = String(Array.isArray(v) ? v.join(", ") : v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n); return NONE.test(s) ? "" : s; };
  function clean(j) {
    if (!j || typeof j !== "object" || Array.isArray(j) || !("people" in j || "things" in j || "scene" in j)) return null;
    return { people: (Array.isArray(j.people) ? j.people : []).slice(0, 6).filter(p => p && typeof p === "object").map(p => ({ looks: txt(p.looks, 120), wears: txt(p.wears, 160), carries: txt(p.carries, 100), does: txt(p.does, 100) })), things: (Array.isArray(j.things) ? j.things : []).slice(0, 8).map(t => txt(t, 50)).filter(Boolean), scene: txt(j.scene, 200) };
  }

  /* ---------- woorden ---------- */
  // "engels = nederlands": alles op een regel betekent voor het zoeken hetzelfde
  const COLORS = "red|maroon|burgundy=rood|rode;blue|navy|denim=blauw|blauwe;green|olive=groen|groene;yellow=geel|gele;black|dark=zwart|zwarte|donker|donkere;white=wit|witte;gray|grey=grijs|grijze;brown|tan|beige=bruin|bruine;orange=oranje;pink=roze;purple|violet=paars|paarse";
  const THINGS = "package|parcel|box|cardboard box|carton=pakket|pakketje|pakje|doos|doosje|bezorging;bag|backpack|handbag|tote|rucksack|suitcase|duffel=tas|tasje|rugzak|rugtas|boodschappentas|handtas|koffer;jacket|coat|parka|windbreaker|raincoat=jas|jasje|winterjas|regenjas;sweater|hoodie|sweatshirt|pullover|jumper=trui|hoodie|vest;shirt|t-shirt|tee|blouse|polo=shirt|t-shirt|overhemd|blouse;trousers|pants|jeans|slacks=broek|spijkerbroek;shorts=korte broek;dress|skirt=jurk|rok;suit|blazer=pak|kostuum|colbert;hat|cap|beanie|hood=pet|muts|hoed|capuchon;glasses|sunglasses|spectacles=bril|zonnebril;beard|moustache|mustache|stubble=baard|snor;mask|balaclava=masker|mondkapje|bivakmuts;scarf=sjaal;gloves=handschoenen;helmet=helm;uniform|vest=uniform|hesje;shoes|sneakers|boots=schoenen|laarzen;" +
    "dog|puppy=hond|hondje;cat|kitten=kat|poes;bird=vogel;bicycle|bike=fiets;car|vehicle|van=auto|busje|bestelbus;scooter|moped|motorcycle=scooter|brommer|motor;phone|smartphone|cellphone|mobile=telefoon|mobiel|mobieltje;laptop|computer|keyboard=laptop|computer|toetsenbord;paper|document|letter|envelope|mail=papier|papieren|brief|envelop|post;book|notebook=boek|schrift;bottle=fles|flesje;cup|mug|glass=mok|kop|kopje|beker|glas;food|plate|sandwich|snack|pizza|meal=eten|bord|broodje|pizza;flowers|bouquet|plant=bloemen|boeket|plant;umbrella=paraplu;keys|key=sleutel|sleutels;tool|tools|hammer|screwdriver|drill|ladder=gereedschap|hamer|schroevendraaier|boor|ladder;gift|present|wrapped=cadeau|cadeautje;broom|vacuum|vacuuming|cleaning|mopping=stofzuiger|stofzuigen|schoonmaken|bezem|dweil;camera=camera;headphones|earphones|headset|earbuds=koptelefoon|oortjes;guitar=gitaar;ball=bal;" +
    "eating=at|aten|eten|gegeten;drinking=dronk|drinken|drinkt;sleeping|asleep=sliep|slapen|slaapt;reading=las|lezen|leest;running=rende|rennen|rent;dancing=danste|dansen|danst;child|kid|boy|girl|toddler|baby=kind|kinderen|kindje|jongen|meisje|baby;woman|female|lady=vrouw|dame;man|male|guy=man|meneer;blond|blonde=blond|blonde;bald=kaal|kale;long hair=lang haar;tie=stropdas;curtain|curtains=gordijn|gordijnen;chair|stool=stoel;door=deur;window=raam";
  const parse = s => s.split(";").map(l => { const [en, nl] = l.split("="); return { en: en.split("|"), nl: (nl || "").split("|") }; }), COL = parse(COLORS).map(x => ({ ...x, color: true })), GROUPS = [...COL, ...parse(THINGS)];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), has = (s, w) => new RegExp(`(^|[^a-z])${esc(w)}(?:s|es)?($|[^a-z])`).test(s);
  const STOP = new Set(("a an the of in on at to by with and or my your his her their our this that these those there here it is was were are be been has have had did do does i you he she we they me us who when where what which how time last first ever any some someone somebody anyone anybody person people man's one else see saw seen show find search look looking for came come comes walk walked walking past pass passed wearing wore wear holding held hold carrying carried carry bring brought brings leave left put stand stood standing sit sat photo photos picture pictures image camera moment moments please machine again before after " +
    "een de het en of in op aan bij met zonder van voor naar door langs over uit om mijn jouw je jij zijn haar hun ons deze dit die dat er hier daar is was waren ben bent wordt werd heeft heb hebt had hadden deed doet ik hij zij ze we wij mij me wie wanneer waar wat welke hoe laat laatst laatste eerst eerste ooit iemand iets niemand nog al ook wel niet persoon mensen mens gezien zag zien laten laat zoek zoeken vind vinden toon kwam kwamen komt komen gekomen liep liepen lopen loopt gelopen droeg droegen dragen draagt gedragen hield vast vasthield houden stond stonden staan zat zaten zitten bracht brengen gebracht legde neer neerzette zette foto foto's beeld beelden keer").split(" "));
  const TIME = /\b(day before yesterday|eergisteren|yesterday|gisteren|today|vandaag|tonight|vanavond|vannacht|last night|this (morning|afternoon|evening|week)|vanochtend|vanmorgen|vanmiddag|deze week|(last|past|vorige|afgelopen|laatste) (\d+ )?(week|night|nacht|hours?|uur|uren|days?|dag|dagen|minutes?|minuten)|(sun|mon|tues|wednes|thurs|fri|satur)days?|(zon|maan|dins|woens|donder|vrij|zater)dag|ochtend|middag|avond|morning|afternoon|evening|night|nacht)\b/g;
  // vraag -> { kind: "find" | "wear" | "what", pid, span, terms: [{ en, color }], rest: [woorden die ze niet kent] } of null (gaat ergens anders over)
  function ask(text, o) {
    const q = " " + String(text || "").toLowerCase().replace(/[?!.,"“”]+/g, " ").replace(/\s+/g, " ").trim() + " "; if (q.length < 5 || q.length > 170) return null;
    const ppl = C.query.findPeople(q, o.people), p = ppl.length === 1 ? ppl[0] : null, self = !p && /\b(ik|i)\b/.test(q) && o.me ? o.people.find(x => x.id === o.me) : null, span = C.answer.span(q, o.now), base = { pid: (p || self || {}).id || null, span: span && { from: span.from, to: span.to }, terms: [], rest: [] };
    if (!o.free) {
      if (/\b(waarom|why|moet|should|kun|kan|can|could|zou|would|wil|want|maak|make|schrijf|write|vertel|tell|hoeveel|how many|nu|now)\b/.test(q)) return null;
      if (ppl.length > 1) return null;
      if (/^ (is er|is there|are there|zijn er)\b/.test(q) && !span && !/\b(geweest|gekomen|binnengekomen|langsgekomen|gelopen|gebracht|bezorgd|ooit|been|ever)\b/.test(q)) return null;      // dat gaat over nu
      if (base.pid && /^ (wat|what|welke|which)\b/.test(q) && /\b(aan|droeg|kleren|kleding|wear|wore|wearing|clothes|outfit)\b/.test(q) && !/\baan (het|de)\b/.test(q)) return { ...base, kind: "wear" };
      if (/^ (wat (is|was) er (allemaal )?(gebeurd|te zien)|wat gebeurde er|wat heb je (allemaal )?gezien|what happened|what (did|have) you (see|seen))\b/.test(q.replace(TIME, " ").replace(/\s+/g, " ")) && q.replace(TIME, " ").split(" ").filter(w => w && !STOP.has(w) && !/^(allemaal|gebeurd|gebeurde|happened|te|all)$/.test(w)).length === 0) return { ...base, pid: null, kind: "what" };
      if (!/^ (wie|who|wanneer|when|hoe laat|what time|heb je|heeft|had|did|has|have you|was er|waren er|is er|was there|were there|laat .*zien|show me|show|zoek|find|toon|liep er|kwam er|stond er|lag er)\b/.test(q)) return null;
    }
    let s = q.replace(TIME, " "); for (const x of ppl) s = s.replace(new RegExp(`(^| )${esc(String(x.name || "").toLowerCase())}(?= |$)`, "g"), " "); if (/^ (heb|have|laat|show) /.test(q)) s = s.replace(/ (je|you|me) /g, " ");
    // langste woorden eerst, zodat "korte broek" niet als "broek" telt
    const words = GROUPS.flatMap(x => [...x.nl, ...x.en].map(w => [w, x])).filter(x => x[0]).sort((a, b) => b[0].length - a[0].length), hit = [];
    for (const [w, x] of words) { const m = new RegExp(`(^| )${esc(w)}(?:s|es|en)?(?= |$)`).exec(s); if (!m) continue; hit.push([m.index, x]); s = s.slice(0, m.index) + " ".repeat(m[0].length) + s.slice(m.index + m[0].length); }
    base.terms = [...new Set(hit.sort((a, b) => a[0] - b[0]).map(x => x[1]))].map(x => ({ en: x.en, ...(x.color ? { color: true } : {}) })); base.rest = s.split(" ").filter(w => w.length > 2 && !STOP.has(w));
    if (!base.terms.length && !(base.rest.length && (o.free || / (iemand|someone|somebody|anyone|person|persoon|vrouw|man|woman) (met|with|in|zonder) /.test(q)))) return o.free && (base.pid || base.span) ? { ...base, kind: "what" } : null;
    return { ...base, kind: "find" };
  }

  /* ---------- zoeken ---------- */
  const phrases = d => [...d.people.flatMap(p => [p.looks, p.wears, p.carries, p.does]), ...d.things, d.scene].flatMap(t => String(t || "").toLowerCase().split(/,|;| and | with | holding | carrying | wearing /)).map(s => s.trim()).filter(Boolean);
  const hits = (s, t) => t.en.some(w => has(s, w));
  // staat alles erop? Een kleur hoort bij het woord dat erna komt: "rode jas" is geen zwarte jas naast een rode tas
  function match(d, terms) {
    if (!d || d.fail) return false; const P = phrases(d);
    for (let i = 0; i < terms.length; i++) { const t = terms[i], n = terms[i + 1]; if (t.color && n && !n.color) { if (!P.some(s => hits(s, t) && hits(s, n))) return false; i++; } else if (!P.some(s => hits(s, t))) return false; } return true;
  }
  const within = (l, q) => l.filter(m => (!q.pid || m.who.includes(q.pid)) && (!q.span || m.ts >= q.span.from && m.ts < q.span.to));
  // beelden vlak na elkaar op dezelfde camera zijn één keer, behalve als het om een ander gaat
  const same = (v, m) => { const l = v.list[v.list.length - 1]; return !l.n === !m.n && (!m.who.length || !l.who.length || m.who.some(x => l.who.includes(x))); };
  function visits(l) { const out = []; for (const m of l.slice().sort((a, b) => a.ts - b.ts)) { const v = out.slice().reverse().find(v => v.cam === m.cam); if (v && m.ts - v.to < 10 * U.MIN && same(v, m)) { v.to = m.ts; v.list.push(m); } else out.push({ cam: m.cam, from: m.ts, to: m.ts, list: [m] }); } return out; }
  // wat ze van één persoon weet: alleen beelden waar die alleen op staat, anders is niet zeker wie wat aanhad
  const about = (m, pid) => m && m.d && !m.d.fail && m.d.people.length === 1 && m.who.length === 1 && m.who[0] === pid && m.n <= 1 ? m.d.people[0] : null;
  // draagt iemand op meer dagen hetzelfde bij zich? -> [{ word, days }]
  function repeats(l, pid) {
    const by = {}; for (const m of l) { const a = about(m, pid); if (!a || !a.carries) continue; const s = a.carries.toLowerCase(); for (const x of GROUPS) if (!x.color && hits(s, x)) { const c = COL.find(c => s.split(",").some(f => hits(f, x) && hits(f, c))), k = `${c ? c.en[0] + " " : ""}${x.en[0]}`; (by[k] = by[k] || new Set()).add(U.dayKey(m.ts)); } }
    return Object.entries(by).filter(x => x[1].size >= 2).map(([word, d]) => ({ word: word.toUpperCase(), days: d.size })).sort((a, b) => b.days - a.days);
  }
  // in één regel wat er op staat
  const line = d => !d ? "NOT LOOKED AT YET" : d.fail ? "I COULD NOT MAKE OUT WHAT THIS IS" : [...d.people.map(p => [p.wears, p.carries && "carrying " + p.carries, p.does].filter(Boolean).join(", ")).filter(Boolean), d.people.length ? "" : d.scene || d.things.join(", ")].filter(Boolean).join(" // ").toUpperCase() || "NOTHING SPECIAL";
  const old = (l, now) => { const s = l.slice().sort((a, b) => b.ts - a.ts); return s.filter((m, i) => i >= MAX || now - m.ts > KEEP); };
  const WORDS = { type: "object", properties: { words: { type: "array", items: { type: "array", items: str } } }, required: ["words"] };
  C.recall = { W, H, KEEP, MAX, LOOK, SCHEMA, WORDS, diff, gate, clean, ask, match, within, visits, about, repeats, line, old };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
