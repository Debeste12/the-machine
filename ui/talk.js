// THE MACHINE // GEWOON PRATEN (feature 132): "ik ga slapen, let op mijn tas" en zij zet zelf de juiste functies aan. Zinnen begrijpen: core/talk.js.
// - Onder elke zin staat welke commando's ze gebruikte en of het lukte (ze kijkt na of een schakelaar echt om is). /talk show off = zonder die lijst.
// - Wat ze voor "ik ga weg", "ik ga slapen" of "er komt bezoek" aanzette, zet ze terug als je er weer bent. Wat al aan stond of wat jij daarna veranderde, blijft zo.
// - Kent ze een zin niet, dan mag Gemma meedenken. Dat voorstel voert ze pas uit na jouw "ja" (alleen iets laten zien mag meteen), en daarna onthoudt ze de zin.
// - Zinnen die maar één ding kunnen betekenen gaan voor alles (147, core/direct.js): "dossier van kade", "onthoud dat kade van koffie houdt", "stuur kade een bericht",
//   "dit is sam", en alles wat op de knoppen van START staat. Mist er iets, dan vraagt ze dat.
// - Alleen voor de ADMIN. Geheime functies alleen als er niemand naast je zit.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, T = C.talk, N = UI.north, KEY = "machine.talk", MAX = 60, ASK_MS = 45000, GONE = 3 * 60000;
  if (simActive || decoyActive) return;
  let db = store.get(KEY, null); if (!db || typeof db !== "object" || Array.isArray(db)) db = {}; if (!Array.isArray(db.learned)) db.learned = [];
  if (db.scene && !(Number.isFinite(db.scene.at) && Array.isArray(db.scene.undo) && db.scene.undo.every(x => x && typeof x.c === "string" && Array.isArray(x.u)))) delete db.scene;
  const save = () => { db.learned = db.learned.slice(-MAX); store.set(KEY, db); }, nlOf = () => lang === "nl", up = s => String(s).toUpperCase();
  let gone = 0;                                                         // sinds wanneer je weg bent

  const SAY = {
    night: ["GOOD NIGHT. I KEEP WATCH.", "WELTERUSTEN. IK HOUD DE WACHT."], away: ["GO AHEAD. I KEEP WATCH.", "GA MAAR. IK HOUD DE WACHT."], guests: ["I WILL BEHAVE.", "IK HOUD ME NETJES."], back: ["WELCOME BACK.", "WELKOM TERUG."],
    used: ["COMMANDS I USED:", "GEBRUIKTE COMMANDO'S:"], was: ["WAS ALREADY SO", "STOND AL ZO"], fail: ["DID NOT WORK", "LUKTE NIET"], alone: ["NOT EVERYTHING // THE REST WHEN YOU ARE ALONE", "NIET ALLES // DE REST ALS JE ALLEEN BENT"], sure: ["SHALL I DO THIS?   (yes / no)", "ZAL IK DIT DOEN?   (ja / nee)"],
    no: ["LEAVING IT AS IT IS.", "IK LAAT HET ZO."], left: ["I DID NOT UNDERSTAND THIS PART", "DIT STUK BEGREEP IK NIET"], undone: ["EVERYTHING AS IT WAS.", "ALLES WEER ZOALS HET WAS."], nothing: ["THERE IS NOTHING TO UNDO.", "ER IS NIETS OM TERUG TE ZETTEN."], think: ["LET ME THINK...", "EVEN DENKEN..."], kept: ["NEXT TIME I KNOW THIS SENTENCE   (/talk)", "DEZE ZIN KEN IK VOORTAAN   (/talk)"], found: ["THERE IT IS.", "IK ZIE HET."],
  };
  const say = (k, nl) => SAY[k][nl ? 1 : 0];

  /* ---------- hoe staat het nu ---------- */
  const vig = () => { const c = UI.vigil && UI.vigil.cfg(); return c ? `${c.on ? "on" : "off"}${c.dark ? " dark" : ""}` : null; };
  const base = c => c.split(" ")[0], arg = c => c.slice(base(c).length + 1), named = c => (resolvePerson(arg(c).replace(/ off$/, "").split(" ")) || {}).p;
  function state(c) {
    const b = base(c); if (b === "/vigil") return vig(); if (b === "/mode") return mode; if (b === "/lang") return lang; if (b === "/focus") return UI.focus.busy() ? "on" : "off";
    if (b === "/guard") { const n = arg(c).replace(/^(add|off) /, "").toLowerCase(); return UI.guard.db().list.some(x => x.name.toLowerCase() === n) ? "on" : "off"; }
    if (b === "/watch") { const p = named(c); return p && (store.get("machine.watch", null) || { ids: {} }).ids[p.id] ? "on" : "off"; }
    if (b === "/night") return UI.nightMode(); const s = UI.switches(b); return s == null ? null : s ? "on" : "off";
  }
  // is het al zo? null = geen schakelaar, gewoon doen
  function done(c) {
    const s = state(c), a = arg(c); if (s == null) return null; const b = base(c);
    if (b === "/vigil") return a === "on" ? s.startsWith("on") : a === "off" ? s.startsWith("off") : a === "dark" ? s === "on dark" : a === "light" ? s === "on" : null;
    if (b === "/mode") return s === (MODE_ALIAS[a] || up(a)); if (b === "/lang") return s === a; if (b === "/guard") return s === (/^add /.test(a) ? "on" : "off"); if (b === "/watch") return s === (/ off$/.test(a) ? "off" : "on");
    if (b === "/focus") return a === "stop" ? s === "off" : null; return /^(on|off|auto)$/.test(a) ? s === a : null;
  }
  // welke commando's zetten het terug naar hoe het was
  function inverse(c, was) {
    const b = base(c), a = arg(c); if (b === "/vigil") return [...(/dark/.test(was) ? [] : / ?dark$/.test(vig() || "") ? ["/vigil light"] : []), ...(was.startsWith("off") ? ["/vigil off"] : was === "on dark" ? ["/vigil dark"] : ["/vigil on"])];
    if (b === "/mode") return [`/mode ${was.toLowerCase()}`]; if (b === "/lang") return [`/lang ${was}`]; if (b === "/focus") return was === "off" ? ["/focus stop"] : []; if (b === "/guard") return was === "off" ? [`/guard off ${a.replace(/^add /, "")}`] : []; if (b === "/watch") return [`/watch ${a.replace(/ off$/, "")}${was === "off" ? " off" : ""}`]; return [`${b} ${was}`];
  }

  /* ---------- uitvoeren ---------- */
  // schakelaars zwijgen: haar eigen regel zegt genoeg. Wat ze anders in de terminal had gezet, komt terug als het misgaat
  async function quiet(c) {
    const p = window.print, h = window.hudMessage, out = []; window.print = (t, k) => { const d = document.createElement("div"), s = document.createElement("span"); s.textContent = String(t == null ? "" : t); d.appendChild(s); out.push([s, k]); return s; }; window.hudMessage = () => {};
    try { await command(c); } finally { window.print = p; window.hudMessage = h; } return out.map(([s, k]) => [s.textContent.trim(), k]).filter(([t]) => t && !/^ACCESS GRANTED/.test(t));
  }
  const LOUD = new Set(["/guard", "/nearby", "/knock", "/watch", "/focus"]);      // deze vragen of vertellen onderweg iets
  // zolang ze bezig is kun je niets nieuws insturen, behalve wat een commando zelf aan je vraagt
  async function open(c) { busy = false; try { await command(c); } finally { busy = true; } }
  const lock = f => async (...a) => { const b = busy; busy = true; try { return await f(...a); } finally { busy = b; } };
  const run = lock((steps, nl, o) => work(steps, nl, o || {}));
  // één regel per gebruikt commando
  function line(mark, c, note, cls, nl) { const w = T.what(c, nl); print(`  ${mark} ${(HOOK("echo", c) || c).padEnd(18)} ${up(w)}${note ? `${w ? " // " : ""}${note}` : ""}`, cls).classList.add("tkC"); }
  async function work(steps, nl, o) {
    const undo = [], show = db.show !== false, alone = N.nobodyElse(), secret = c => !!N.secrets[base(c)] || ["/covert", "/guard", "/typist", "/knock", "/cover"].includes(base(c)), rows = []; let held = false, bad = 0;
    // eerst het voorwerp aanwijzen: daar heb je je handen voor nodig
    const list = steps.slice().sort((a, b) => !!b.thing - !!a.thing);
    for (const s of list) {
      const c = s.c, hide = secret(c) && !alone; if (hide && (s.alone || secret(c)) && base(c) !== "/cover") { held = true; continue; }
      HOOK("typed", c); if (c === "/cover") { await open(c); return { undo, bad }; }                                              // niets meer in beeld zetten
      if (done(c) === true && !/^\/focus/.test(c)) { rows.push(["=", c, say("was", nl), "sys"]); continue; }
      const was = state(c), sw = was != null;
      if (!sw) { if (show) line(">", c, "", "ok", nl); await open(c); continue; }                                                       // laat zelf iets zien
      let out = [], ok = null; const auto = s.thing && UI.guard.auto(s.thing); if (auto) out = [[`${say("found", nl)} ${auto}`, "ok"]]; else if (LOUD.has(base(c))) await open(c); else out = await quiet(c);
      ok = base(c) === "/focus" ? UI.focus.busy() === !/ stop$/.test(c) : done(c); if (ok === false) { bad++; const e = out.filter(([, k]) => k === "err" || k === "warn").at(-1); rows.push(["X", c, `${say("fail", nl)}${e ? ": " + up(e[0]).slice(0, 140) : ""}`, "err"]); continue; }
      rows.push(["+", c, auto ? out[0][0] : "", "ok"]); undo.push({ c, s: state(c), u: inverse(c, was) });
    }
    nl = nlOf();                                                                                   // "praat nederlands" zet /lang om: dan is haar antwoord ook meteen Nederlands
    if (rows.length && (show || bad)) { print(say("used", nl), "machine"); for (const r of rows) if (show || r[0] === "X") line(...r, nl); } else if (rows.length && !o.scene) print("OK", "ok");
    if (held) print(say("alone", nl), "warn"); if (undo.length && !o.back) UI.undoable([undo.map(x => x.c).join(" + "), undo.map(x => x.c).join(" + ")], nl => unscene(undo, nl)); return { undo, bad };
  }
  // terugzetten, van achter naar voren. Heb je het zelf al veranderd, dan blijft ze eraf
  async function revert(undo, nl) { const steps = []; for (const x of undo.slice().reverse()) if (state(x.c) === x.s) for (const u of x.u) steps.push({ c: u }); if (!steps.length) return false; await run(steps, nl, { back: true }); return true; }
  // hoorde het bij "ik ga slapen", dan is dat hiermee ook voorbij
  async function unscene(undo, nl) { if (db.scene && JSON.stringify(db.scene.undo) === JSON.stringify(undo)) { delete db.scene; save(); } const r = await revert(undo, nl); if (r) await typeOut(say("undone", nl)); return r ? "said" : false; }

  /* ---------- plannen ---------- */
  const perform = lock(async (plan, nl) => {
    if (plan.undo) await UI.undo.back(nl);
    if (plan.back) await back(nl);
    if (plan.scene) await typeOut(say(plan.scene, nl));
    if (plan.steps.length) {
      const old = db.scene, r = await run(plan.steps, nl, { scene: plan.scene });
      // al iets aan het bewaken (eerst weg, toen slapen): de oudste stand telt
      if (plan.scene) { db.scene = { id: plan.scene, at: old ? old.at : Date.now(), undo: [...(old ? old.undo.map(x => { const y = r.undo.find(y => base(y.c) === base(x.c)); return y ? { ...x, c: y.c, s: y.s } : x; }) : []), ...r.undo.filter(y => !old || !old.undo.some(x => base(x.c) === base(y.c)))] }; gone = 0; save(); }
    }
  });
  const back = lock(async nl => {
    const s = db.scene; delete db.scene; save(); closeCard(); await typeOut(say("back", nl)); if (s && s.undo.length) await revert(s.undo, nl); if (s && s.id === "guests") return;
    if (UI.today && UI.today.due() && N.adminAlone()) { if (db.show !== false) line(">", "/today", "", "ok", nl); await open("/today"); return; }                     // eerste keer vandaag: de dagstart zegt meer dan alleen de terugblik
    const h = s ? Math.min(72, Math.max(.25, (Date.now() - s.at) / 36e5)) : 8, c = `/recap ${+h.toFixed(2)}`; if (db.show !== false) line(">", c, "", "ok", nl); HOOK("typed", c); await open(c);
  });

  /* ---------- eerst vragen ---------- */
  let card = null; const closeCard = () => { if (card && UI.card.state() === card) UI.card.close(); card = null; };
  function ask(steps, nl, go, learn) {
    print(say("sure", nl), "warn"); const lose = []; for (const s of steps) { line("?", s.c, "", "warn", nl); const l = UI.loses && UI.loses(s.c, nl); if (l) { lose.push(l); print(`    ${l}`, "warn"); } }
    UI.ask.open({ talk: 1, nl, ms: ASK_MS, may: () => db.off !== true && N.trusted(), title: nl ? "ZAL IK DIT DOEN?" : "SHALL I DO THIS?", name: steps.map(s => s.c).join("  "), sub: lose.join(" "), no: lock(() => typeOut(say("no", nl))),
      yes: lock(async () => { if (learn) { db.learned = db.learned.filter(l => l.t !== learn.t); db.learned.push(learn); save(); } await go(); if (learn) print(say("kept", nl), "sys"); }) });
  }

  /* ---------- Gemma ---------- */
  const gemma = lock(async (text, x, nl) => {
    if (!model) return null; const c = new AbortController(), t = setTimeout(() => c.abort(), 20000), el = print(say("think", nl), "sys");
    const call = format => fetch(OLLAMA + "/api/chat", { method: "POST", signal: c.signal, body: JSON.stringify({ model, stream: false, format, options: { temperature: 0, num_predict: 160 }, messages: [{ role: "user", content: T.question(text, x) }] }) });
    try { let r = await call(T.SCHEMA); if (r.status === 400) r = await call("json"); if (!r.ok) return null; const l = T.check(JSON.parse((await r.json()).message.content).do, x); return l.length ? l : null; } catch { return null; } finally { clearTimeout(t); (el.closest("#out > *") || el).remove(); }      // een oudere Ollama kent geen vast formaat
  });
  // voorstel van Gemma: kijken mag meteen, de rest na "ja"
  async function propose(l, text, nl) { const learn = { t: T.bare(T.norm(text)), l: l.map(s => ({ cmd: s.cmd, arg: s.arg })) }; if (l.every(s => s.view)) { await run(l, nl); return; } ask(l, nl, () => run(l, nl), learn); }

  const context = () => { const pub = HOOK("pubCams") || []; return { people: people.map(p => ({ id: p.id, name: p.name || pName(p), admin: p.type === "ADMIN" })), scene: db.scene && db.scene.id, learned: db.learned, cams: [...feeds.map(f => ({ num: f.num, name: T.norm(camKey(f.tag).replace(/_/g, " ")), desk: f === deskFeed(), main: f === mainFeed })), ...pub.map(p => ({ num: p.num, name: T.norm(camKey(p.tag).replace(/_/g, " ")) }))] }; };
  /* ---------- zinnen die maar één ding kunnen betekenen (147) ---------- */
  const y = (nl, e, n) => nl ? n : e, mine = () => db.off !== true && N.trusted(), warn = t => { print(t, "warn"); return true; }, clock = (t, nl) => `${N.day(t) === "TODAY" ? y(nl, "TODAY", "VANDAAG") : N.day(t)} ${N.hm(t)}`;
  const known = () => ({ ...context(), now: Date.now(), notes: id => (memory[id] && memory[id].notes || []).map(n => n.text), stranger: !!tagTarget(), file: dossierOf && dossierOf.id });
  // ze mist nog iets: dat vraagt ze, en de volgende regel is het antwoord. f geeft false als het toch over iets anders ging
  function need(nl, q, f, o) { print(q, "warn"); UI.ask.open({ nl, talk: 1, ms: 120000, may: mine, ...o, text: async l => { if (T.answer(l) === "no") { print(say("no", nl), "machine"); return true; } return await f(l.trim()) !== false; } }); return true; }
  const names = nl => people.filter(p => p.type !== "ADMIN").slice(0, 6).map(p => pName(p)).join(", ") || y(nl, "NOBODY YET", "NOG NIEMAND"), act = (nl, ...c) => run(c.map(c => ({ c })), nl).then(() => true);
  // "stuur kade een bericht": wie, en dan wat. De tekst zelf komt niet in beeld
  function message(p, nl) {
    if (p) return need(nl, y(nl, `WHAT SHOULD I TELL ${up(p.name)}?`, `WAT MOET IK TEGEN ${up(p.name)} ZEGGEN?`), l => act(nl, `/drop ${p.name} ${l}`), { hush: true });
    return need(nl, y(nl, "FOR WHOM?", "VOOR WIE?"), l => { const q = T.context(l, known()).person(l.replace(/^(?:voor|for|aan|to) /i, "")); if (q && !q.admin) return message(q, nl); if (l.split(/\s+/).length > 3) return false; warn(`${y(nl, "I DO NOT KNOW", "DIE KEN IK NIET:")} ${up(l)} // ${y(nl, "I KNOW", "IK KEN")}: ${names(nl)}`); return message(null, nl); });
  }
  // "heeft kade mijn bericht gelezen?"
  function read(p, nl) {
    const d = UI.drops.state().list.filter(d => !p || d.to === p.id).sort((a, b) => b.nr - a.nr)[0]; if (!d) return warn(y(nl, `YOU LEFT NO MESSAGE${p ? ` FOR ${up(p.name)}` : ""}`, `ER IS GEEN BERICHT${p ? ` VOOR ${up(p.name)}` : ""}`));
    const n = d.toName, at = clock(d.closedAt || d.at, nl), seen = UI.dropproof && UI.dropproof.list().find(r => r.nr === d.nr), skip = seen && seen.status === "UNREAD";
    const t = d.state === "waiting" ? y(nl, `NOT YET. ${n} GETS IT WHEN ALONE AT THE DESK. I KEEP IT UNTIL ${clock(d.exp, nl)}`, `NOG NIET. ${n} KRIJGT HET ALS DIE ALLEEN ACHTER HET BUREAU ZIT. IK BEWAAR HET TOT ${clock(d.exp, nl)}`) : d.state === "expired" ? y(nl, `NO. IT EXPIRED ${at}`, `NEE. HET IS VERLOPEN ${at}`) : d.state === "revoked" ? y(nl, `NO. YOU WITHDREW IT ${at}`, `NEE. JE HEBT HET INGETROKKEN ${at}`) : skip ? y(nl, `NO. ${n} CLOSED IT WITHOUT READING ${at}`, `NEE. ${n} KLIKTE HET ONGELEZEN WEG ${at}`) : y(nl, `YES. ${n} READ IT ${at}`, `JA. ${n} LAS HET ${at}`);
    print(t, d.state === "delivered" && !skip ? "ok" : "warn"); if (seen && seen.shots && seen.shots.length) print(`  /drop ${d.nr} proof`, "sys"); return true;
  }
  // "dit is sam": het gezicht dat ze nog niet kent opslaan, na jouw ja
  function meet(p, nl) {
    if (!tagTarget()) return warn(y(nl, `I SEE NOBODY I DO NOT KNOW. LET THAT PERSON SIT NEXT TO YOU AND SAY: this is ${p.name || "sam"}`, `IK ZIE NIEMAND DIE IK NIET KEN. LAAT DIE PERSOON NAAST JE ZITTEN EN ZEG: dit is ${p.name || "sam"}`));
    if (p.p) return warn(y(nl, `I ALREADY KNOW A ${up(p.p.name)} // SOMEONE ELSE? THEN USE ANOTHER NAME. THE SAME PERSON? /rescan ${p.p.name} WHEN THAT PERSON IS ALONE IN VIEW`, `IK KEN AL EEN ${up(p.p.name)} // IS DIT IEMAND ANDERS? KIES DAN EEN ANDERE NAAM. DEZELFDE? /rescan ${p.p.name} ALS DIE ALLEEN IN BEELD IS`));
    if (!p.name) return need(nl, y(nl, "WHAT IS THAT PERSON'S NAME?", "HOE HEET DIE PERSOON?"), l => { const n = l.replace(/^(?:dit is|dat is|hij heet|zij heet|this is|that is|his name is|her name is)\s+/i, "").replace(/[.!]+$/, ""); if (!/^[\p{L}][\p{L}\d' -]{0,29}$/u.test(n) || n.split(/\s+/).length > 3) return false; return meet({ ...p, name: n, p: T.context(n, known()).person(n) }, nl); });
    const type = p.type || "friendly", q = y(nl, `SAVE THIS FACE AS ${up(p.name)} (${up(type)})?`, `DIT GEZICHT OPSLAAN ALS ${up(p.name)} (${up(type)})?`); print(`${q}   ${y(nl, "(yes / no)", "(ja / nee)")}`, "warn");
    UI.ask.open({ talk: 1, nl, may: mine, title: y(nl, "SAVE THIS FACE?", "DIT GEZICHT OPSLAAN?"), name: p.name, sub: up(type), no: () => print(say("no", nl), "machine"), yes: lock(async () => {
      await open(`/tag ${type} ${p.name}`); const q = people.find(q => q.name.toLowerCase() === p.name.toLowerCase()), a = people.find(q => q.type === "ADMIN"); if (q && a && p.kin) await open(`/link ${q.name} + ${a.name} ${p.kin}`); }) }); return true;
  }
  // "is er iemand in de gang?": wat die camera nu ziet, met het beeld erbij
  function look(n, nl) {
    const f = feeds.find(f => f.num === n); if (!f) return act(nl, `/cams ${n}`); const main = f === mainFeed, v = f.vid, l = main ? faces.filter(x => !x.ghost) : f.hitsAt && Date.now() - f.hitsAt < 5000 ? f.hits || [] : [], who = [...new Set(l.filter(x => x.person).map(x => x.person))], un = Math.max(l.length, main ? bodies.filter(b => performance.now() - b.seen < 1500).length : 0) - l.filter(x => x.person).length;
    print(`${N.cam(f.tag)} // ${[...who.map(p => p.type === "ADMIN" ? y(nl, "YOU", "JIJ") : pName(p)), un > 0 ? `${un} ${y(nl, un === 1 ? "STRANGER" : "STRANGERS", un === 1 ? "ONBEKENDE" : "ONBEKENDEN")}` : ""].filter(Boolean).join(" + ") || y(nl, "I SEE NOBODY THERE NOW", "IK ZIE DAAR NU NIEMAND")}`, "ok");
    if (v && v.videoWidth) try { const c = document.createElement("canvas"); c.width = 320; c.height = Math.round(320 * v.videoHeight / v.videoWidth); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); N.photos([c.toDataURL("image/jpeg", .7)]); } catch {} return true;
  }
  function shut(what, nl) {
    if (what !== "console" && dossierOf) closeDossier(); else if (what !== "file" && cOpen) closeConsole(); else if (N.open) HOOK("closeModal"); else return warn(y(nl, "THERE IS NOTHING OPEN", "ER STAAT NIETS OPEN")); print("OK", "ok"); return true;
  }
  // late = niemand anders wist het antwoord
  async function direct(text, role, late) {
    const p = T.direct(text, { ...known(), late }), nl = nlOf(); if (!p) return false; const d = new Date();
    if (p.steps) { const sure = p.steps.filter(s => s.sure); if (sure.length) ask(sure, nl, () => run(sure, nl)); else await run(p.steps, nl); return true; }
    if (p.say === "time") { print(`${N.hm(+d)} // ${up(d.toLocaleDateString(nl ? "nl-NL" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}`, "ok"); return true; }
    if (p.say === "howadd") return warn(y(nl, "LET THAT PERSON SIT NEXT TO YOU AND SAY: this is sam", "LAAT DIE PERSOON NAAST JE ZITTEN EN ZEG: dit is sam"));
    if (p.ask === "remind") return !!prev && prev(nl ? "zet een herinnering" : "set a reminder", role);
    if (p.ask === "where") return need(nl, y(nl, "WHAT DID YOU LOSE?", "WAT BEN JE KWIJT?"), l => l.split(/\s+/).length > 5 ? false : act(nl, `/where ${l.replace(/^(?:mijn|m'n|de|het|my|the)\s+/i, "")}`));
    if (p.ask === "note") return p.p ? need(nl, p.p.admin ? y(nl, "WHAT SHOULD I WRITE DOWN?", "WAT MOET IK OPSCHRIJVEN?") : y(nl, `WHAT SHOULD I WRITE DOWN ABOUT ${up(p.p.name)}?`, `WAT MOET IK OPSCHRIJVEN OVER ${up(p.p.name)}?`), l => act(nl, `/note ${p.p.name} ${l}`)) : false;
    return p.ask === "drop" ? message(p.p, nl) : p.id === "read" ? read(p.p, nl) : p.id === "meet" ? meet(p, nl) : p.id === "whocam" ? look(p.cam, nl) : p.id === "close" ? shut(p.what, nl) : false;
  }
  // de tekst van een bericht blijft ook uit beeld als je het gewoon zegt
  const DOTS = "\u2022".repeat(8), echo = UI.echo; UI.echo = t => {
    const r = echo ? echo(t) : undefined, s = String(t || ""); if (r !== undefined || s.startsWith("/") || !mine()) return r; const q = UI.ask && UI.ask.state(); if (q && q.hush && !T.answer(s)) return DOTS;
    const p = T.direct(s, known()) || T.parse(s, context()), c = p && (p.steps || []).find(x => /^\/drop \S+ \S/.test(x.c)), who = c && people.filter(p => c.c.slice(6).toLowerCase().startsWith(p.name.toLowerCase() + " ")).sort((a, b) => b.name.length - a.name.length)[0], i = who ? s.toLowerCase().indexOf(who.name.toLowerCase()) : -1; return i < 0 ? r : `${s.slice(0, i + who.name.length)} ${DOTS}`;
  };

  const prev = UI.say;
  UI.say = async (text, role) => {
    if (mine() && await direct(text, role)) return true; if (prev && await prev(text, role)) return true; if (!mine()) return false; if (await direct(text, role, true)) return true;
    const x = context(), nl = nlOf(), plan = T.parse(text, x);
    if (!plan) { const l = T.asks(text) ? await gemma(text, x, nl) : null; if (!l) return false; await propose(l, text, nl); return true; }
    if (plan.known) { await run(plan.steps, nl); return true; }
    const sure = plan.steps.filter(s => s.sure), rest = (plan.rest || []).join(", ");
    await perform({ ...plan, steps: plan.steps.filter(s => !s.sure) }, nl); if (UI.cover && UI.cover.up()) return true;
    if (rest) { const l = T.asks(rest) ? await gemma(rest, x, nl) : null; if (l && !sure.length) { await propose(l, rest, nl); return true; } print(`${say("left", nl)}: "${up(rest)}"`, "warn"); }
    if (sure.length) ask(sure, nl, () => run(sure, nl)); return true;
  };

  /* ---------- je bent terug ---------- */
  setInterval(() => {
    const s = db.scene; if (!s || !terminalReady || mode === "STANDBY") return; const here = adminOnDesk(), now = Date.now(); if (!here) { if (!gone) gone = now; return; } const away = gone && now - gone; if (!away) return; if (away < GONE || !s.undo.length) { gone = 0; return; }
    if (UI.today && UI.today.due()) { gone = 0; return; }                      // de dagstart heeft er zelf een knop voor
    if (busy || N.open || !N.nobodyElse() || UI.card.state()) return; gone = 0; const nl = lang === "nl", c = card = { title: nl ? "JE BENT TERUG" : "YOU ARE BACK", name: nl ? "ALLES TERUGZETTEN?" : "SET EVERYTHING BACK?", sub: s.undo.map(x => x.c).join("  "), yesText: nl ? "JA" : "YES", noText: nl ? "NEE" : "NO", ms: 60000, yes: () => { if (card === c) card = null; if (!busy && db.scene) back(nl); }, no: () => { if (card === c) card = null; } }; UI.card.push(c);
  }, 1000);

  UI.commands["/talk"] = async args => {
    const a = (args[0] || "").toLowerCase(), b = (args[1] || "").toLowerCase(), nr = +b; if (!N.trusted()) { N.unknownCommand(); return; }
    if (/^(on|aan|off|uit)$/.test(a)) { db.off = /^(off|uit)$/.test(a); save(); print(db.off ? "OFF // I ONLY LISTEN TO COMMANDS NOW" : "ON // JUST SAY WHAT YOU WANT", "ok"); return; }
    if (/^(show|toon)$/.test(a) && /^(on|aan|off|uit)$/.test(b)) { db.show = /^(on|aan)$/.test(b); save(); print(db.show ? "I SHOW WHICH COMMANDS I USE" : "I NO LONGER SHOW WHICH COMMANDS I USE // ONLY WHEN SOMETHING FAILS", "ok"); return; }
    if (/^(forget|vergeet)$/.test(a)) { if (!db.learned[nr - 1]) { print("USAGE: /talk forget <nr>", "warn"); return; } db.learned.splice(nr - 1, 1); save(); print("FORGOTTEN", "ok"); return; }
    if (a) { print("USAGE: /talk on|off | show on|off | forget <nr>", "warn"); return; }
    print(`JUST TALK // ${db.off ? "OFF" : "ON"} // SHOWING COMMANDS ${db.show === false ? "OFF" : "ON"}   (/talk on|off | show on|off | forget <nr>)`, "ok");
    for (const t of lang === "nl" ? ["ik ga slapen, let op mijn tas", "ik ga 45 minuten wiskunde leren", "er komt zo bezoek", "laat me weten als kade er is", "zet dat terug"] : ["i'm going to bed, watch my bag", "i'm going to study math for 45 minutes", "friends are coming over", "let me know when kade arrives", "undo that"]) print("  " + t, "machine");
    if (db.learned.length) print("SENTENCES I LEARNED:", "ok"); db.learned.forEach((l, i) => print(`  ${i + 1}  "${l.t}"  >  ${l.l.map(s => `${s.cmd} ${s.arg}`.trim()).join(" + ")}`, "machine"));
  };
  // na herladen weet ze de losse stappen niet meer, wel wat bij "ik ga slapen" hoorde
  const undoScene = async nl => !!db.scene && await unscene(db.scene.undo, nl) === "said";
  UI.talk = { back, db: () => db, asked: () => { const q = UI.ask.state(); return q && q.talk ? q : null; }, away: ms => { gone = Date.now() - ms; }, state, inverse, quiet, undoScene };
})();
