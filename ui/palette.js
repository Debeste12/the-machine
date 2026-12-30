// THE MACHINE // ZOEKVENSTER (feature 86): Ctrl+K, typ een paar letters, Enter. Personen, commando's (ook de geheime), pagina's, gebeurtenissen,
// herinneringen en vragen op één plek. Sinds 151 ook je eigen notities, herinneringen, berichten, regels en zaken, en gewone woorden ("slapen").
// START in de console (ui/panel.js) zoekt met dezelfde functie. Toont alleen wat je rol mag. Rekenwerk en woordenlijst: core/find.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, N = UI.north, E = N.E, KEY = "machine.palette", nl = () => lang === "nl", others = {}, known = {}; for (const [a, c] of Object.entries(ALIAS)) (others[c] = others[c] || []).push(a.slice(1)); let el = null, list = [], sel = 0, recent = store.get(KEY, []); if (!Array.isArray(recent)) recent = [];
  // gewone woorden bij een commando: de lijst in core/find.js, de andere namen die het heeft, en de tekst op de knop in START (in beide talen)
  const wordsFor = (c, old) => known[c] || (known[c] = C.find.words(c, [...(others[c] || []), ...(old ? [old.slice(1), ...(others[old] || [])] : []), ...(C.panel.MAIN[c] || []).slice(0, 2)]));
  // deze staan alleen in de hulp van de console: wel te vinden, niet in de lijsten van START. Van de pagina's weet ze ook gewone woorden
  const CONSOLE = ["/link", "/unlink", "/case"], PAGE = { TIMELINE: "/timeline", NETWORK: "/network", MAP: "/map", CASES: "/cases" };
  const consoleLines = role => L().helpConsole.split("\n").filter(l => CONSOLE.some(c => l.startsWith(c + " ") && mayRun(role, c))).map(l => l.replace(/^(\/\S+) \* /, "$1 "));
  function commandsFor(role, all) {
    const out = new Map(); for (const line of [...helpFor(role, true).split("\n"), ...(all ? consoleLines(role) : [])]) { const m = /^(\/[a-z_]+)((?: \S+)*?)(?: {2,}| (?=[a-z]{3,} [a-z]))(.*)$/.exec(line); if (m && !out.has(m[1])) out.set(m[1], { args: m[2].trim(), what: m[3].trim().replace(/^[^\[\]]{1,24}\]\s+/, "").replace(/^(?:[<\[]\S+[>\]]\s+)+/, "") }); }
    if (role === "ADMIN" && N.nobodyElse() && !decoyActive) for (const [c, what] of Object.entries(N.secrets)) if (!out.has(c)) out.set(c, { args: "", what, secret: true });
    const B = C.bundle, sub = c => B.parts(c, nl()).filter(x => !PROTECTED.includes(x.old) || mayRun(role, x.old));
    return [...out].filter(([c]) => !B.hidden(c)).flatMap(([c, x]) => [[c, x], ...sub(c).map(y => [y.name, { args: "", what: y.what, secret: x.secret, old: y.old }])]).map(([c, x]) => ({ id: c, kind: x.secret ? "SECRET" : "COMMAND", name: c, more: x.what, words: wordsFor(c, x.old), need: /^</.test(x.args), run: () => /^</.test(x.args) ? fill(c + " ") : submit(c) }));
  }
  const fill = t => { const i = $("in"); i.value = t; i.focus(); i.dispatchEvent(new Event("input")); };
  // je eigen dingen: op een woord uit de tekst, of op de naam erbij. Zit er iemand naast je, dan telt die naam niet mee: wie dan "kade" typt, wil niet dat je notities over
  // Kade in beeld komen. Dat er een bericht klaarligt staat er dan ook niet. Wat er in een bericht staat komt hier nooit, ook niet als je het goed raadt
  function mine(role) {
    const l = [], quiet = N.nobodyElse(), may = c => mayRun(role, c), sp = speaker(), me = sp && sp.person, at = t => `${N.day(t)} ${N.hm(t)}`, own = (kind, name, who, side, run) => l.push({ kind, name, words: quiet ? who : "", side, exact: 1, run });
    if (may("/note") && may("/dossier")) for (const p of people) if (mayViewFile(role, p)) for (const n of mem(p).notes) own("NOTE", n.text, pName(p), `${pName(p)} // ${at(n.ts)}`, () => submit("/dossier " + p.name));
    if (may("/remind")) for (const x of UI.remind.db().list) { const p = x.pid && personById(x.pid), n = p ? pName(p) : ""; own("REMINDER", x.text, n, x.due ? "OPEN NOW" : x.at ? at(x.at) : p ? `WHEN ${n} ARRIVES` : "WHEN YOU ARE BACK", () => submit("/remind")); }
    if (quiet && C.drops.maySend(role)) for (const d of C.drops.openList(UI.drops.state(), me ? me.name : "", role)) own("MESSAGE", `MESSAGE FOR ${d.toName}`, "", "NOT READ YET", () => submit("/drop"));
    if (quiet && may("/video") && UI.video) for (const v of C.video.open({ list: C.video.mine(UI.video.state(), me ? me.id : "-", role === "ADMIN") })) own("MESSAGE", `VIDEO FOR ${v.toName}`, "", "NOT SEEN YET", () => submit("/video"));
    if (may("/protocol")) for (const r of UI.protocols.state().list) own("PROTOCOL", r.text, "", r.off ? "OFF" : "ON", () => openConsole("PROTOCOLS", role));
    if (may("/cases")) for (const c of cases) if (mayViewCase(role, c)) { const nr = caseNr(c.nr), go = () => { cCaseSel = c.nr; if (c.status === "CLOSED") cCaseShow = "ALL"; openConsole("CASES", role); }; own("CASE", `CASE ${nr} ${c.kind}`, caseWho(c, role).join(" "), `${c.status} // ${at(c.s)}`, go); for (const n of c.notes) own("CASE", n.text, "", nr, go); }
    // een zin die ze zo snapt, zoals "ik ga slapen"
    if (UI.talk && role === "ADMIN" && may("/talk")) for (const s of C.find.SAY) l.push({ kind: "SAY", name: s[nl() ? 1 : 0], more: s[nl() ? 3 : 2], words: s[4], run: () => submit(s[nl() ? 1 : 0]) });
    return l;
  }
  function items(role, q) {
    const l = []; if (mayRun(role, "/dossier")) for (const p of people) if (mayViewFile(role, p)) l.push({ id: "p" + p.id, kind: "SUBJECT", name: pName(p), more: `${p.type} ${p.nr || ""}`, side: UI.presentIds().has(p.id) ? "IN VIEW" : mem(p).lastSeen ? `${N.day(mem(p).lastSeen)} ${N.hm(mem(p).lastSeen)}` : "", color: TYPES[p.type].color, boost: 3, run: () => submit("/dossier " + p.name) });
    if (mayRun(role, "/console")) for (const t of C_TABS) l.push({ id: "t" + t, kind: "PAGE", name: t, more: "console page", words: PAGE[t] ? wordsFor(PAGE[t]) : "", boost: 1, run: () => openConsole(t, role) });
    l.push(...commandsFor(role, true)); for (const x of l) { const i = recent.indexOf(x.id); if (i >= 0) x.boost = (x.boost || 0) + 6 - i * .5; } return l;
  }
  // wat er bij deze letters past, beste eerst; daarna wat er in het logboek over staat
  function search(role, q, max) {
    const r = C.find.search(q, [...items(role, q), ...mine(role)], max || 9);
    if (q.length > 2 && mayRun(role, "/log")) { const s = q.toLowerCase(); r.push(...UI.S.events.filter(e => e.kind !== "GRANTED" && e.text.toLowerCase().includes(s) && UI.visible(e, role)).slice(-4).reverse().map(e => ({ kind: "EVENT", name: e.text, side: `${N.day(e.ts)} ${N.hm(e.ts)}`, run: () => { const p = e.pid && personById(e.pid); p ? submit("/dossier " + p.name) : openConsole("LOG", role); } }))); }
    return r;
  }
  function find(role, q) {
    const l = items(role, q);
    if (!q) return l.filter(x => recent.includes(x.id)).sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id)).concat(l.filter(x => x.kind === "SUBJECT" && x.side === "IN VIEW" && !recent.includes(x.id)), l.filter(x => ["OVERVIEW", "/remind", "/focus", "/briefing missed", "/help"].includes(x.name) && !recent.includes(x.id))).slice(0, 10);
    let r = search(role, q); if (/^\S+\s/.test(q) && q.startsWith("/")) r = [{ kind: "RUN", name: q, run: () => submit(q) }, ...r];
    if (!q.startsWith("/") && mayRun(role, "/remind")) { const x = C.remind.parse(q, Date.now(), people.map(p => ({ id: p.id, names: [p.name] }))); if (!x.err) r.unshift({ kind: "REMINDER", name: x.text, side: x.at ? `${N.day(x.at)} ${N.hm(x.at)}` : x.pid ? `WHEN ${pName(personById(x.pid))} ARRIVES` : "WHEN YOU ARE BACK", run: () => submit("/remind " + q) }); }
    if (!q.startsWith("/")) r.push({ kind: "ASK", name: q, side: "ASK THE MACHINE", run: () => submit(q) }); return r;
  }
  function draw() { el.querySelector(".ls").innerHTML = list.map((x, i) => `<div class="it${i === sel ? " on" : ""}" data-i="${i}"><span class="k">${x.kind}</span><span class="nm"${x.color ? ` style="color:${x.color}"` : ""}>${E(x.name)}</span><span class="mo">${E(x.kind === "SUBJECT" || x.kind === "PAGE" ? "" : x.more || "")}</span><span class="sd">${E(x.side || "")}</span></div>`).join("") || `<div class="it">NOTHING FOUND</div>`; const on = el.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" }); }
  function close() { if (!el) return; el.remove(); el = null; $("in").focus(); }
  async function go(i) { const x = list[i]; if (!x) return; if (x.id) { recent = [x.id, ...recent.filter(r => r !== x.id)].slice(0, 8); store.set(KEY, recent); } close(); if (!busy) await x.run(); }
  function open() {
    if (el || !terminalReady || pendingSecret || mode === "STANDBY" || UI.cover && UI.cover.up() || N.open) return; const role = currentRole(); if (CLEARANCE[role] && (CLEARANCE[role].hostile || CLEARANCE[role].escalate)) return;
    el = document.createElement("div"); el.id = "palette"; el.innerHTML = `<div class="in"><input placeholder="${nl() ? "naam, notitie, herinnering, of een woord zoals slapen" : "name, note, reminder, or a word such as sleep"}" autocomplete="off" spellcheck="false"><div class="ls"></div><div class="ft">ENTER = OPEN &nbsp; UP DOWN = CHOOSE &nbsp; ESC = CLOSE</div></div>`; document.body.appendChild(el);
    const inp = el.querySelector("input"), up = () => { list = find(role, inp.value.trim()); sel = 0; draw(); }; inp.oninput = up; up(); inp.focus();
    el.onkeydown = e => { if (e.key === "Escape") { e.preventDefault(); close(); } else if (e.key === "Enter") { e.preventDefault(); go(sel); } else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : list.length - 1)) % (list.length || 1); draw(); } else if (e.ctrlKey && e.key.toLowerCase() === "k") { e.preventDefault(); close(); } e.stopPropagation(); };
    el.onclick = e => { const i = e.target.closest("[data-i]"); if (i) go(+i.dataset.i); else if (e.target === el) close(); };
    const t = setInterval(() => { if (!el) return clearInterval(t); if (currentRole() !== role) { clearInterval(t); close(); } }, 500);      // iemand anders gaat zitten: dicht
  }
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); open(); } });
  UI.palette = { commands: role => commandsFor(role), search, open, close, list: () => list };
})();
