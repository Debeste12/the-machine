// THE MACHINE // PAGINA START VAN DE CONSOLE (features 103, 104 en 143): F1 of F2. Sinds feature 143 rustig: acht dingen in gewone taal (wat jij vaak gebruikt
// komt vooraan), de rest per onderwerp of via zoeken, en rechts de paar schakelaars die je vaak nodig hebt. Klik = meteen doen. Indeling en teksten: core/panel.js.
(function () {
  "use strict";
  const UI = window.MachineUI, P = MachineCore.panel, N = UI.north, E = N.E, KEY = "machine.tried"; let tried = store.get(KEY, {}); if (!tried || typeof tried !== "object") tried = {};
  const typed = UI.typed; UI.typed = t => { const w = String(t).trim().split(/\s+/)[0].toLowerCase(), c = ALIAS[w] || w; if (c.startsWith("/") && currentRole() === "ADMIN" && !decoyActive) { tried[c] = (+tried[c] || 0) + 1; store.set(KEY, tried); } if (typed) return typed(t); };
  const s = (k, d) => (store.get(k, null) || {}).on === undefined ? d : store.get(k, null).on === true, flag = k => store.get(k, false) === true;
  // [commando, naam, staat het aan?]
  const SW = [["/cards", "ARRIVAL CARDS", () => s("machine.cards", true)], ["/nod", "NOD OR SHAKE TO ANSWER", () => UI.nod.on()], ["/contact", "CONTACT ON MY PHONE", () => !!UI.contact && UI.contact.on(), 1], ["/nearby", "PUBLIC CAMERAS NEARBY", () => s("machine.nearby", false)], ["/vigil", "VIGIL WHEN NOBODY IS HERE", () => s("machine.vigil", false)], ["/approach", "SOMEONE IS COMING", () => s("machine.approach", false)], ["/tamper", "CAMERA SABOTAGE ALARM", () => UI.tamperOn()], ["/autodefense", "AUTOMATIC DEFENSE", () => autoDefenseOn], ["/trace", "REMEMBER UNKNOWN FACES", () => flag("machine.traceon")],
    ["/noise", "NOISE LOG", () => s("machine.noise", false), 1], ["/knock", "SECRET KNOCK", () => s("machine.knock", false), 1], ["/typist", "TYPING RHYTHM", () => s("machine.typist", false), 1], ["/covert", "COVERT CHANNEL", () => flag("machine.covert"), 1]];
  const BASIC = new Set(["/cards", "/contact", "/nearby", "/vigil", "/tamper"]);          // vijf is genoeg, anders wordt het weer druk
  // een schakelaar kan een eigen pagina hebben: UI.subs.X = { cmd, link(), title(), html(), click(knop), hold() } (ui/contact.js). Alleen te zien als je alleen bent
  // hold: je houdt je telefoon voor je gezicht om een code te scannen. Dan ziet ze je even niet, en blijft de pagina nog een minuut staan zolang er niemand bij komt
  let aloneAt = 0; const held = () => { const x = tp && (UI.subs || {})[tp], l = deskFaces() || []; return !!x && !!x.hold && !decoyActive && Date.now() - aloneAt < 60000 && l.length < 2 && !l.some(f => f.person && f.type !== "ADMIN") && x.hold(); };
  const subs = () => alone() ? UI.subs || {} : {}, subOf = c => Object.keys(subs()).find(k => UI.subs[k].cmd === c);
  UI.switches = c => { const x = SW.find(x => x[0] === c); return x ? !!x[2]() : null; };      // ook voor ui/talk.js
  // deze doen meteen iets groots: alleen klaarzetten, Enter druk je zelf
  const ASK = new Set(["/admin", "/autodefense", "/lock", "/seal", "/import", "/export", "/train", "/sudo_admin", "/password", "/rescan"]), fill = t => { const i = $("in"); i.value = t; i.focus(); };
  // wat er nu loopt: [tekst, commando om te openen of te stoppen, knop]
  function running() {
    const l = [], f = UI.focus.db().cur, w = UI.screen.state(), r = UI.remind.db().list.length, g = new Set(UI.guard.db().list.map(x => x.name)).size, x = (store.get("machine.wire", null) || { list: [] }).list.length, t = UI.head.cfg().tilt, c = UI.capsule.list().filter(x => !x.opened).length;
    if (f) l.push([`FOCUS // ${Math.ceil((f.need - f.done) / 60000)} MIN TO GO`, "/focus stop", "STOP"]); if (w) l.push([`WATCHING SCREEN "${w.name.toUpperCase()}"`, "/screen off", "STOP"]); if (r) l.push([`${r} REMINDER${r === 1 ? "" : "S"}`, "/remind", "SHOW"]); if (g) l.push([`GUARDING ${g} OBJECT${g === 1 ? "" : "S"}`, "/guard", "SHOW"]); if (x) l.push([`${x} TRIPWIRE${x === 1 ? "" : "S"}`, "/wire", "SHOW"]); if (t.left || t.right) l.push(["SILENT SIGNAL WITH YOUR HEAD", "/tilt", "SHOW"]); if (c) l.push([`${c} CLOSED TIME CAPSULE${c === 1 ? "" : "S"}`, "/capsule", "SHOW"]); return l;
  }
  /* ---------- pagina START van de console ---------- */
  let all = false, tp = null, find = "", hits = [], note = "", at = -1, was = "";
  const nl = () => lang === "nl", y = (e, n) => nl() ? n : e, admin = () => currentRole() === "ADMIN" && !decoyActive, alone = () => admin() && N.nobodyElse(), name = t => nl() ? P.TOPICS[t] : t;
  const listFor = () => UI.palette.commands(currentRole()).filter(x => !["/help", "/clear", "/exit", "/reboot"].includes(x.name));
  // alleen de schakelaars die je vaak nodig hebt; de rest achter "meer"
  function switchesHtml() {
    const sw = SW.filter(x => alone() || !x[3]), few = sw.filter(x => all || BASIC.has(x[0]) || SW.indexOf(x) === at), rest = sw.length - few.length, run = running();
    return `<h3>${y("ON OR OFF", "AAN OF UIT")}</h3>${few.map(x => { const on = x[2](), i = SW.indexOf(x); return `<button class="sw${on ? " on" : ""}" role="switch" aria-checked="${on}" data-ui="sw" data-i="${i}"><i></i><span>${x[1]}</span></button>${on && subOf(x[0]) ? `<button class="lk pg" data-ui="topic" data-c="${subOf(x[0])}">${E(UI.subs[subOf(x[0])].link())} &gt;</button>` : ""}${note && at === i ? `<div class="no">${E(note)}</div>` : ""}`; }).join("")}${rest ? `<button class="lk" data-ui="all">+ ${rest} ${y("MORE", "MEER")}</button>` : ""}${run.length ? `<h3>${y("RUNNING NOW", "BEZIG MET")}</h3>${run.map(x => `<div class="run"><span>${E(x[0])}</span><button data-ui="run" data-c="${E(x[1])}">${x[2]}</button></div>`).join("")}` : ""}`;
  }
  const cell = x => { const m = P.MAIN[x.name]; return `<b${x.kind === "SECRET" ? ` class="sc"` : ""}>${E(m ? m[nl() ? 1 : 0] : x.name)}</b><span>${E(x.more)}${m ? ` <u>${E(x.name)}</u>` : ""}</span>`; };
  const rows = l => l.map(x => `<button class="ft" data-ui="use" data-c="${E(x.name)}">${cell(x)}</button>`).join("");
  // zoeken: zelfde als Ctrl+K (ui/palette.js), dus ook mensen, notities, herinneringen en gewone woorden. Enter = het eerste
  const isCmd = x => x.kind === "COMMAND" || x.kind === "SECRET", named = x => x.kind === "SUBJECT" || x.kind === "PAGE";
  const hitRows = l => l.map((x, i) => `<button class="ft" data-ui="hit" data-i="${i}"${isCmd(x) ? ` data-c="${E(x.name)}">${cell(x)}` : `><b${x.color ? ` style="color:${x.color}"` : ""}>${E(named(x) ? x.name : x.kind)}</b><span>${E(named(x) ? x.more : x.name)} <u>${E(x.side || (named(x) ? "" : x.more) || "")}</u></span>`}</button>`).join("");
  function body(list) {
    const t = find.trim(), groups = P.groups(list, {}), g = groups.find(g => g.title === tp), sub = subs()[tp] || held() && UI.subs[tp];
    if (t) { hits = UI.palette.search(currentRole(), t, 25); return hitRows(hits) || `<div class="no">${y("NOTHING FOUND", "NIETS GEVONDEN")}</div>`; }
    if (sub) return `<button class="lk" data-ui="home">&lt; ${y("BACK", "TERUG")}</button><h3>${E(sub.title())}</h3>${sub.html()}`;
    if (g) return `<button class="lk" data-ui="home">&lt; ${y("BACK", "TERUG")}</button><h3>${name(g.title)}</h3>${rows(g.items)}`;
    return `<div class="tl">${P.top(admin() ? tried : {}, list.map(x => x.name)).map(c => `<button data-ui="main" data-c="${c}">${E(P.MAIN[c][nl() ? 1 : 0])}</button>`).join("")}</div>${admin() ? `<div class="no">${y("OR JUST TYPE IT ON THE RIGHT: i'm going to bed, watch my bag", "OF TYP HET GEWOON RECHTS: ik ga slapen, let op mijn tas")}</div>` : ""}<h3>${y("EVERYTHING ELSE", "AL HET ANDERE")}</h3><div class="tp">${groups.map(g => `<button class="lk" data-ui="topic" data-c="${E(g.title)}">${name(g.title)}</button>`).join("")}</div>`;
  }
  const again = sel => { renderConsole(false); const b = sel && document.querySelector("#cStart " + sel); if (b) b.focus(); };
  UI.pages.START = {
    html: () => `<div id="cStart"${admin() ? "" : ` class="one"`}><div><input id="cStartQ" data-keep="1" placeholder="${y("search everything", "zoek in alles")}" autocomplete="off" spellcheck="false" value="${E(find)}">${body(listFor())}</div>${admin() ? `<div>${switchesHtml()}</div>` : ""}</div>`,
    async click(b) {
      const a = b.dataset.ui, c = b.dataset.c;
      if (a === "all") { all = true; setTimeout(() => again(".sw"), 0); return; } if (a === "sub") { const x = subs()[tp]; if (x) { await x.click(b); if (cOpen && cTab === "START") again(`[data-a="${b.dataset.a}"]`); } return; }
      if (a === "topic" || a === "home") { tp = a === "topic" ? c : null; find = ""; setTimeout(() => { again(a === "topic" ? '[data-ui="home"]' : '[data-ui="topic"]'); $("cBody").scrollTop = 0; }, 0); return; } if (busy || pendingSecret) return;
      if (a === "sw") { const i = +b.dataset.i, x = SW[i], on = !x[2](); b.disabled = true; await submit(`${x[0]} ${on ? "on" : "off"}`); at = i; note = x[2]() === on ? "" : $("out").lastElementChild ? $("out").lastElementChild.innerText.trim() : "THAT DID NOT WORK"; if (cOpen && cTab === "START") again(`[data-i="${i}"]`); return; }
      if (a === "hit") { const x = hits[+b.dataset.i]; if (!x) return; if (isCmd(x)) { closeConsole(); find = ""; } return isCmd(x) && ASK.has(x.name) ? fill(x.name + " ") : x.run(); }
      const x = listFor().find(x => x.name === c), o = a === "main" && P.MAIN[c][2] || {}; closeConsole(); find = ""; if (a === "run") return submit(c); if (!x) return; if (o.fill) return fill(o.fill[nl() ? 1 : 0]); if (o.go || a === "main") return submit(o.go || c); if (ASK.has(c)) fill(c + " "); else x.run();
    },
  };
  $("console").addEventListener("input", e => { if (e.target.id === "cStartQ") { find = e.target.value; renderConsole(false); } });
  $("console").addEventListener("keydown", e => { if (e.target.id !== "cStartQ" || e.key !== "Enter") return; const b = document.querySelector("#cStart .ft"); if (find.trim() && b) { e.preventDefault(); b.click(); } });
  // gaat er iemand anders zitten of komt er iemand naast je, dan zijn de geheime functies meteen weg
  setInterval(() => { if (alone()) aloneAt = Date.now(); else if (held()) return; const k = `${currentRole()} ${alone()}`; if (k === was) return; was = k; if (cOpen && cTab === "START") { if (!alone()) tp = null; renderConsole(false); } }, 300);      // net weer alleen: wat je dan opent blijft staan
  function open() {
    if (!terminalReady || busy || pendingSecret || N.open || mode === "STANDBY" || UI.cover && UI.cover.up() || document.getElementById("palette")) return; const role = currentRole(); if (CLEARANCE[role] && (CLEARANCE[role].hostile || CLEARANCE[role].escalate)) return;
    if (!mayRun(role, "/console")) { submit("/help"); return; } open0();               // wie de console niet mag, krijgt zijn (korte) lijst in de terminal
  }
  function open0() { tp = null; find = ""; at = -1; note = ""; all = false; openConsole("START", currentRole()); }
  // meteen naar de pagina van een schakelaar
  function page(k) { if (!subs()[k] || N.open) return; open0(); tp = k; again(); }
  // /help: kort. /help 3 of /help secret = één onderwerp, /help all = alles. Een ander dan de ADMIN krijgt gewoon de (korte) lijst van wat die mag
  UI.help = args => {
    if (currentRole() !== "ADMIN" || cOpen || decoyActive) return false; const a = (args || []).join(" ").trim(), nl = lang === "nl"; if (/^(all|alles)$/i.test(a)) return false; const t = a ? P.topic(a) : null; if (!t) { for (const [x, k] of P.short(nl)) print(x, k); return true; }
    const g = P.groups(UI.palette.commands("ADMIN"), {}).find(g => g.title === t); print(nl ? P.TOPICS[t] : t, "ok"); for (const x of g ? g.items : []) print(`  ${x.name.padEnd(14)} ${x.more}`, "machine"); return true;
  };
  document.addEventListener("keydown", e => { if (e.key !== "F1") return; e.preventDefault(); if (cOpen && cTab === "START") closeConsole(); else open(); });
  UI.panel = { open, page, held, tried: () => tried };
})();
