// THE MACHINE // CORE: soepeler werken en meedenken (rekenwerk in core/assist.js).
// Terminal:  pijl omhoog/omlaag = eerdere commando's (die beginnen met wat er al staat), Tab = de hele regel aanvullen (core/complete.js),
//            hulpregel boven de invoer terwijl je typt, Esc = regel leegmaken, "bedoelde je ...?" bij een tikfout.
// /watch:    volglijst; melding (alarm in beeld en in de terminal) zodra iemand van de lijst in beeld komt.
// /recap:    wat er gebeurd is terwijl je weg was; verschijnt vanzelf als je na een half uur of langer terugkomt.
// /expect:   wie The Machine op dit uur verwacht (uit de leefpatronen) en wie er nog niet is; ook op OVERVIEW. Zit de ADMIN er alleen, dan komt daar de lijst van vandaag voor in de plaats (ui/expect.js).
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, A = C.assist, K = C.complete, P = C.patterns, U = C.util, S = UI.S, E = s => escapeHtml(String(s));
  const K_HIST = "machine.cmdhist", K_WATCH = "machine.watch", AWAY_MIN = 30 * U.MIN;

  /* =================== terminal: geschiedenis, Tab, hulpregel =================== */
  const SILENT = /^\/(duress|dwang|bait|lokdossier|aas|guard|bewaak|typist|typritme|contingency|noodplan|vault|kluis|ink|inkt|canary|lek|lekdetector|pad|codeboek|phrase|codezin|meetings|ontmoetingen|sign|herkenningswoord|wire|struikeldraad|draad|letter|brief|noise|geluid|tilt|scheef|keys|sleutels|wachtwoorden|2fa|split|verdeel|eyes|ogen|tone|toon|burner|agenttelefoon|inquiries|inquiry|onderzoek|onderzoeken|signal|signaal|teken)\b/i;   // komt niet in de geschiedenis
  let hist = store.get(K_HIST, []), pos = null, draft = "", cyc = null, half = null;      // half: { t, by, at } de regel die je met Esc wegdeed
  if (!Array.isArray(hist)) hist = [];
  const inp = $("in"), hint = document.createElement("div");
  hint.id = "inHint"; $("inRow").parentElement.insertBefore(hint, $("inRow"));
  // lijsten om uit te kiezen (de <woorden> uit core/complete.js). Alleen nummers en namen die je zelf al mag zien.
  const mine = p => mayViewFile(currentRole(), p), safe = f => () => { try { return f() || []; } catch { return []; } };
  const camWord = tag => UI.north.cam(tag).toLowerCase(), uniq = l => [...new Set(l)];
  const clock = () => { const h = new Date().getHours(); return [1, 2, 3, 4, 5, 6].map(i => `${U.pad2((h + i) % 24)}:00`); };
  const SRC = {
    name: () => { const here = UI.presentIds(); return people.filter(mine).sort((a, b) => here.has(b.id) - here.has(a.id) || (a.name < b.name ? -1 : 1)).map(p => p.name); },
    other: () => { const a = people.find(p => p.type === "ADMIN"); return SRC.name().filter(n => !a || n !== a.name); },
    type: () => Object.keys(TAGGABLE), newtype: () => [...Object.keys(TAGGABLE), "admin"], mode: () => MODES.filter(m => mayChooseMode(currentRole(), m)).map(m => m.toLowerCase()), page: () => C_ALL.map(t => t.toLowerCase()), clock,
    feed: () => feeds.map(f => ({ v: f.num, t: f.tag })), camera: () => uniq([...feeds.map(f => camKey(f.tag)), ...sightings.slice(-400).map(s => camKey(s.cam))]).map(camWord),
    case: () => cases.filter(c => mayViewCase(currentRole(), c)).slice(-12).reverse().map(c => ({ v: c.nr, t: c.status })), number: () => C.numbers.active(S.numbers).map(n => ({ v: n.seq, t: personById(n.pid) && mine(personById(n.pid)) ? pName(personById(n.pid)) : "" })),
    protocol: () => UI.protocols.state().list.map(x => ({ v: x.nr, t: x.text.slice(0, 40) })), example: () => C.protocols.examples(lang === "nl"), trace: () => UI.trace.state().list.map(x => x.nr), snapshot: () => (UI.memory.disk.snaps || []).map(s => s.name).slice(0, 10),
    reminder: () => UI.remind.db().list.map(r => ({ v: r.nr, t: r.text.slice(0, 24) })), thing: () => Object.values(C.where.ITEMS).map(x => x[0]), capsule: () => UI.capsule.list().map((x, i) => i + 1), remote: () => UI.remote.db().list.map(d => d.name.toLowerCase()),
    drop: () => { const me = speaker(), n = me && me.person; return C.drops.openList(UI.drops.state(), n ? n.name : "", currentRole()).map(d => d.nr); }, video: () => { const me = speaker(); return C.video.mine(UI.video.state(), me && me.person ? me.person.id : "-", currentRole() === "ADMIN").map(x => ({ v: x.nr, t: x.toName })); },
    guarded: () => uniq(UI.guard.db().list.map(x => x.name)), bait: () => UI.bait.db().list.map(x => x.name), vault: () => UI.vault.list().map(v => v.name), book: () => UI.pad.db().books.map(b => ({ v: b.nr, t: b.name })), phrase: () => UI.phrase.list().map((x, i) => i + 1), sign: () => UI.sign.list().map(x => x.name), wire: () => UI.wire.db().list.map(x => x.name), inquiry: () => UI.inquiry.state().list.map(c => c.nr),
    command: () => ctx().commands,
  };
  for (const k of Object.keys(SRC)) SRC[k] = safe(SRC[k]);
  function ctx() {
    const hidden = c => c === "/duress" || ["/bait", "/cover", "/guard", "/typist", "/contingency", "/vault", "/ink", "/canary", "/pad", "/phrase", "/meetings", "/sign", "/wire", "/letter", "/noise", "/tilt", "/keys", "/split", "/eyes", "/tone", "/signal", "/cipher", "/burner", "/inquiries"].includes(c) && currentRole() !== "ADMIN" || decoyActive && c === "/verify";   // het noodwachtwoord en de nep-Machine verraden zichzelf nergens
    const used = UI.panel && currentRole() === "ADMIN" ? UI.panel.tried() : {};          // wat je vaak gebruikt staat vooraan
    const commands = uniq([...PROTECTED, ...Object.keys(UI.commands), "/help", "/clear", "/status", "/lang", "/style", "/scan", "/lock"]).filter(c => !ALIAS[c] && !hidden(c) && !C.bundle.hidden(c)).sort((a, b) => (used[b] || 0) - (used[a] || 0) || (a < b ? -1 : 1));
    return { commands, alias: ALIAS, src: SRC };
  }
  // hulpregel: waar je uit kunt kiezen (klikken mag ook), en tussen < > wat je zelf invult
  const FIT = 8; let shown = [], auto = false;              // auto = zij zette de regel klaar, dan zoekt pijl omhoog gewoon in alles
  function showHint(r, active = -1) {
    shown = r ? r.list : []; if (!r || !r.list.length && !r.holes.length) { hint.innerHTML = ""; return; }
    const n = r.list.length, from = Math.max(0, Math.min(active - FIT + 2, n - FIT));
    hint.innerHTML = (from ? `<span class="more">&lt;</span>` : "") + r.list.slice(from, from + FIT).map((x, i) => `<span class="${i + from === active ? "on" : ""}" data-i="${i + from}">${E(x.show)}</span>`).join("") + (n > from + FIT ? `<span class="more">+${n - from - FIT}</span>` : "") + r.holes.map(h => `<span class="ho">${E(h)}</span>`).join("") + (n ? `<span class="k">TAB</span>` : "");
  }
  const who = () => { const s = speaker(); return s && s.person ? s.person.id : currentRole(); };
  const look = () => K.complete(inp.value, ctx()), end = () => inp.setSelectionRange(inp.value.length, inp.value.length), put = (t, more) => { inp.value = t + (more ? " " : ""); inp.focus(); end(); cyc = null; pos = null; auto = true; liveHint(); };
  function liveHint() { const v = inp.value; if (pendingSecret || !v.startsWith("/") || v.length < 2) return showHint(null); showHint(look()); }
  UI.nextLine = t => { if (t) hint.innerHTML = `<span class="ho">NEXT</span><span>${E(t.slice(0, 80))}</span><span class="k">ESC</span>`; else showHint(null); };   // terwijl ze nog bezig is
  UI.fillLine = (t, more) => put(t, more && !!K.GRAMMAR[ALIAS[t.split(" ")[0].toLowerCase()] || t.split(" ")[0].toLowerCase()]);                                             // een regel klaarzetten (aanklikbare commando's, half commando)
  hint.addEventListener("mousedown", e => { const b = e.target.closest("[data-i]"); if (!b) return; e.preventDefault(); const x = shown[+b.dataset.i]; if (x) put(x.line, x.more); });
  inp.addEventListener("input", () => { auto = false; cyc = null; pos = null; liveHint(); });
  inp.addEventListener("keydown", e => {
    if (pendingSecret) return;                                   // wachtwoordinvoer: nergens aankomen
    if (e.key === "Enter") {
      const t = inp.value.trim();
      if (t) { cyc = null; pos = null; draft = ""; half = null; showHint(null); }
      if (t && !SILENT.test(t)) { hist = A.remember(hist, HOOK("echo", t) || t); store.set(K_HIST, hist); }
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (e.key === "ArrowUp" && half && pos == null && !inp.value) { const h = half; half = null; if (h.by === who() && Date.now() - h.at < C.draft.KEEP) { inp.value = h.t; end(); liveHint(); return; } }      // eerst wat je net weg had gedaan
      if (pos == null) draft = inp.value;
      const r = A.browse(hist, pos, e.key === "ArrowUp" ? -1 : 1, auto ? "" : draft);
      pos = r.pos; inp.value = r.text == null ? draft : r.text; end(); showHint(null); cyc = null;
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      if (cyc) {                                                 // nog een keer Tab: door de mogelijkheden bladeren
        const n = cyc.list.length; cyc.i = (cyc.i + (e.shiftKey ? n - 1 : 1)) % n; inp.value = cyc.list[cyc.i].line; end(); showHint(cyc, cyc.i); return;
      }
      const v = inp.value, r = look();
      if (!r.list.length) { if (r.more && !/\s$/.test(v)) put(v, true); return; }                           // dit woord is af: door naar het volgende
      if (r.list.length === 1 && !r.done) return put(r.list[0].line, r.list[0].more);
      if (r.common.trimEnd().length > v.length) return put(r.common);
      cyc = { ...r, i: e.shiftKey ? r.list.length - 1 : 0 }; inp.value = r.list[cyc.i].line; end(); showHint(cyc, cyc.i);
      return;
    }
    if (e.key === "Escape" && inp.value && !cOpen) { half = { t: inp.value, by: who(), at: Date.now() }; inp.value = ""; pos = null; cyc = null; showHint(null); e.stopPropagation(); }
  }, true);
  // tikfout in een commando: het dichtstbijzijnde bestaande commando noemen
  UI.didYouMean = c => {
    const s = A.suggest(c, ctx().commands); UI.fixed = s[0] || "";
    if (s.length) setTimeout(() => print(`DID YOU MEAN ${s.join("  OR  ")} ?`, "warn"), 0);
  };

  /* =================== volglijst =================== */
  let watch = A.watchSanitize(store.get(K_WATCH, null), people);
  const saveWatch = () => store.set(K_WATCH, watch);
  // by: PROTOCOL (actie WATCH van een protocol) of PHONE: gevraagd vanaf de telefoon van de ADMIN (ui/reply.js). Van dat laatste is op de laptop niets te zien zolang de ADMIN er zelf niet zit
  UI.watch = (pid, on = true, by = "PROTOCOL") => { if (A.watched(watch, pid) === on) return; watch = A.watchToggle(watch, pid, on, Date.now(), by); saveWatch(); };
  const secret = pid => !!watch.ids[pid] && watch.ids[pid].by === "PHONE" && currentRole() !== "ADMIN";
  UI.watched = pid => A.watched(watch, pid) && !secret(pid);
  function watchAlert(p, cam) {
    if (secret(p.id)) { if (UI.contact) UI.contact.tell({ ts: Date.now(), cat: "SUBJECT", kind: "WATCH", pid: p.id, cam }); return; }
    UI.emit("SUBJECT", 3, `WATCHLIST // ${pName(p)} // ${p.type} @ ${cam}`, { pid: p.id, cam, kind: "WATCH" });
    hudMessage(`WATCHLIST // ${pName(p)}`, "var(--red)", 4000);
    if (terminalReady) print(`WATCHLIST // ${pName(p)} IS IN VIEW @ ${cam}`, "err");
  }
  UI.listeners.push(ev => {
    if (ev.cat !== "SUBJECT" || ev.kind !== "ARRIVAL" || !ev.pid || !A.watched(watch, ev.pid)) return;
    const p = personById(ev.pid); if (!p) return;
    setTimeout(() => watchAlert(p, ev.cam || camNow()), 50);     // na de aankomstregel zelf
  });
  // op welke camera is iemand nu te zien (lopend blok van de tijdlijn), of null
  const camOf = UI.camOf = pid => { const now = Date.now(); for (const e of openSight.values()) if (e.pid === pid && now - e.e < SIGHT_GAP) return e.cam; return null; };
  UI.commands["/watch"] = async args => {
    const role = currentRole(), a0 = (args[0] || "").toLowerCase();
    watch = A.watchSanitize(watch, people);
    if (!a0) {
      const ids = Object.keys(watch.ids).filter(id => mayViewFile(role, personById(id)) && !secret(id));
      if (!ids.length) { print("WATCHLIST EMPTY.   /watch <name> = alert when that subject comes into view   /watch <name> off   /watch clear", "ok"); return; }
      print(`WATCHLIST // ${ids.length}   (/watch <name> off, /watch clear)`, "ok");
      const present = UI.presentIds();
      for (const id of ids) { const p = personById(id), m = memory[id] || {}; print(`  ${pName(p).padEnd(18)} ${p.type.padEnd(18)} ${present.has(id) ? "IN VIEW NOW" : m.lastSeen ? "LAST SEEN " + ago(m.lastSeen).toUpperCase() : "NEVER SEEN"}`, present.has(id) ? "err" : "machine"); }
      return;
    }
    if (a0 === "clear" || a0 === "wis") { watch = { ids: {} }; saveWatch(); print("WATCHLIST CLEARED", "ok"); return; }
    const last = (args[args.length - 1] || "").toLowerCase(), off = ["off", "uit", "remove"].includes(last) && args.length > 1;
    const p = resolvePerson(off ? args.slice(0, -1) : args).p;
    if (!p || !mayViewFile(role, p)) { print("SUBJECT NOT FOUND.   Usage: /watch <name>   /watch <name> off   /watch clear", "err"); return; }
    if ((watch.ids[p.id] || {}).by === "PHONE") delete watch.ids[p.id]; watch = A.watchToggle(watch, p.id, !off, Date.now(), role); saveWatch();
    print(off ? `${pName(p)} REMOVED FROM WATCHLIST` : `WATCHING ${pName(p)} // ALERT WHEN IN VIEW`, "ok");
    UI.emit("SUBJECT", 1, `WATCHLIST // ${pName(p)} ${off ? "REMOVED" : "ADDED"} BY ${role}`, { pid: p.id, kind: "PROFILE" });
    const cam = !off && camOf(p.id);
    if (cam) watchAlert(p, cam);                                 // staat hij er nu al: meteen melden, niet pas bij de volgende keer
    if (cOpen) renderConsole(false);
  };

  /* =================== terugblik =================== */
  function recapFor(role, from, to, self) {
    const w = UI.world(role);
    return A.recap({ people: w.people, sightings: w.sightings, events: w.events, unknowns: w.unknowns, up: S.up }, from, to, { name: pName, self });
  }
  UI.recapFor = recapFor;                                         // ook voor de dagstart (ui/today.js)
  function printRecap(r) {
    recapLines(r); if (UI.remind && currentRole() === "ADMIN") for (const l of UI.remind.openLines()) print(l, "warn");      // herinneringen die nog openstaan
  }
  function recapLines(r) {
    if (r.quiet) { print(`${r.lines[0]} // NOTHING TO REPORT`, "ok"); return; }
    r.lines.forEach((l, i) => (r.own.includes(i) ? UI.north.mine : print)(l, i === 0 ? "ok" : /ALERT|WEAPON|CASE|NUMBER|THREAT/.test(l) && i > 1 ? "warn" : "machine"));
  }
  // iemand met rechten komt na een half uur of langer terug achter de pc
  const lastRecap = {};
  UI.listeners.push(ev => {
    if (ev.cat !== "SUBJECT" || ev.kind !== "ARRIVAL" || !ev.pid || !terminalReady) return;
    const p = personById(ev.pid); if (!p || !P.TRUSTED.has(p.type) || (ev.cam && ev.cam !== camNow())) return;
    let cur = null, prev = null;
    for (let i = sightings.length - 1; i >= 0; i--) if (sightings[i].pid === p.id) { if (!cur) cur = sightings[i]; else { prev = sightings[i]; break; } }
    const now = Date.now();
    if (!prev || now - prev.e < AWAY_MIN || now - (lastRecap[p.id] || 0) < AWAY_MIN) return;
    lastRecap[p.id] = now; if (p.type === "ADMIN" && UI.today && UI.today.due()) return;                  // de dagstart vertelt het al
    const from = Math.max(prev.e, now - 3 * U.DAY);
    setTimeout(() => {
      const r = recapFor(p.type, from, now, p.id);
      print(`WELCOME BACK, ${pName(p)}.`, "ok");
      printRecap(r);
    }, 1500);
  });
  UI.commands["/recap"] = async args => {
    const h = Math.min(72, Math.max(0.25, parseFloat(args[0]) || 8)), now = Date.now(), me = speaker();
    printRecap(recapFor(currentRole(), now - h * U.HOUR, now, me && me.person ? me.person.id : null));
  };

  /* =================== verwachting =================== */
  let expAt = 0, expCache = [];
  function expectedNow(role) {
    const now = Date.now();
    if (now - expAt > 60000) {                                   // patronen veranderen langzaam: één keer per minuut is genoeg
      expCache = people.map(p => ({ id: p.id, profile: P.profile(sightings, p.id, { to: now }) }));
      expAt = now;
    }
    return A.expected(expCache, now, UI.presentIds()).filter(x => { const p = personById(x.id); return p && mayViewFile(role, p); });
  }
  UI.expectedHtml = role => {
    const list = expectedNow(role);
    if (!list.length) return "";
    const h = new Date().getHours();
    return `<div class="sub" style="margin-top:8px">EXPECTED ${U.pad2(h)}:00-${U.pad2((h + 1) % 24)}:00 // FROM PATTERN OF LIFE</div>` + list.slice(0, 5).map(x => { const p = personById(x.id);
      return `<div class="row p" data-pid="${p.id}" data-file="1" title="OPEN FILE"><span class="m" style="color:${TYPES[p.type].color}">${E(pName(p))} <span style="color:var(--grey)">${Math.round(x.share * 100)}% OF ${x.days} DAYS</span></span><span class="v" style="color:${x.here ? "var(--green)" : "var(--yellow)"}">${x.here ? "HERE" : "NOT YET"}</span></div>`; }).join("");
  };
  UI.commands["/expect"] = async () => {
    const list = expectedNow(currentRole()), h = new Date().getHours();
    if (!list.length) { print(`NO ONE EXPECTED ${U.pad2(h)}:00-${U.pad2((h + 1) % 24)}:00.   (needs 5 days of history per subject)`, "ok"); return; }
    print(`EXPECTED ${U.pad2(h)}:00-${U.pad2((h + 1) % 24)}:00 // FROM PATTERN OF LIFE`, "ok");
    for (const x of list) { const p = personById(x.id); print(`  ${pName(p).padEnd(18)} ${String(Math.round(x.share * 100)).padStart(3)}% OF ${x.days} DAYS   ${x.here ? "HERE" : "NOT YET SEEN"}`, x.here ? "machine" : "warn"); }
  };
  UI.assist = { history: () => hist.slice(), ctx, look, expectedNow, watchList: () => Object.keys(watch.ids) };
})();
