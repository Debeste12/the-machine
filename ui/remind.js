// THE MACHINE // HERINNERINGEN (feature 85): /remind when kade arrives: ask for the charger, of gewoon typen "herinner me om half 6 aan het eten".
// - Zetten, bekijken, verzetten en weghalen gaat in gewone taal (148). Mist er iets, dan vraagt ze door. Ze noemt altijd de precieze tijd. Rekenwerk: core/remind.js.
// - Ze komen pas als jij er zit. Eerst als kaart, daarna blijven ze boven de terminal staan tot je DONE of LATER zegt, ook na opnieuw laden (144).
// - Zit je in een ander tabblad, dan stuurt de browser een melding. Zit er iemand anders, dan staat er niets.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, R = C.remind, U = C.util, N = UI.north, E = N.E, KEY = "machine.remind", GONE = 60000, TEN = 10 * U.MIN, SHOW = 25000, JUST = 5 * U.MIN;
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.list)) db = { seq: 0, list: [] };
  const y = (nl, e, n) => nl ? n : e, who = () => people.map(p => ({ id: p.id, names: [p.name, p.nr ? "#" + p.nr : ""] })), MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const hour = t => { const n = Math.round((U.startOfDay(t) - U.startOfDay(Date.now())) / U.DAY); return `${n === 1 ? "TOMORROW" : n > 6 || n < -6 ? `${N.day(t)} ${MON[new Date(t).getMonth()]}` : N.day(t)} ${N.hm(t)}`; };
  const when = r => r.due ? "NOW" : r.kind === "me" ? "WHEN YOU ARE BACK" : r.kind === "person" ? `WHEN ${personById(r.pid) ? pName(personById(r.pid)) : "?"} ARRIVES` : r.wd ? `EVERY WEEKDAY ${N.hm(r.at)}` : r.every === 1 ? "EVERY DAY " + N.hm(r.at) : r.every ? `EVERY ${["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][new Date(r.at).getDay()]} ${N.hm(r.at)}` : hour(r.at);
  let deskAt = Date.now(), out = [], shown = null, last = { nr: 0, at: 0 };          // shown = welke er op de kaart staat, last = de laatste die je zette of verzette
  const seen = new Map();                                          // persoon -> laatst in beeld
  const save = () => { store.set(KEY, db); bar(); }, byNr = nr => db.list.find(x => x.nr === nr), touch = x => { last = { nr: x.nr, at: Date.now() }; };
  // veranderen, met de stand van ervoor bij de hand voor "maak dat ongedaan"
  function change(label, f) { const old = JSON.stringify(db); f(); save(); UI.undoable(label, () => { const seq = db.seq; db = JSON.parse(old); db.seq = Math.max(seq, db.seq); save(); }); }
  const tag = (e, n, x) => [`${e} // ${x.text}`, `${n} // ${x.text}`];

  /* ---------- zetten ---------- */
  function put(r, nl) {
    const now = Date.now(); r = { ...r }; if (r.pid && personById(r.pid).type === "ADMIN") { r.kind = "me"; delete r.pid; }
    if (db.list.length >= 100) { print("100 REMINDERS IS ENOUGH // /remind done <nr>", "err"); return null; }
    const x = { nr: db.seq + 1, made: now, ...r, armed: r.kind === "time" || r.kind === "person" && !UI.presentIds().has(r.pid) }; change(tag("NEW REMINDER", "NIEUWE HERINNERING", x), () => { db.seq = x.nr; db.list.push(x); }); touch(x); N.askNotify();
    print(`REMINDER ${x.nr} // ${when(x)} // ${x.text}${r.kind === "person" && !x.armed ? "   (HERE NOW, SO NEXT TIME)" : ""}`, "ok"); if (x.bell) print(y(nl, "NOTE: I MAKE NO SOUND. I SHOW A CARD WHEN YOU ARE HERE.", "LET OP: IK MAAK GEEN GELUID. IK LAAT EEN KAART ZIEN ALS JE ER ZIT."), "warn"); return x;
  }
  // r mist nog een tijd of een onderwerp: doorvragen, en de volgende regel is het antwoord
  function add(r, nl, sure) {
    if (r.err && !r.ask) { print(r.err, "warn"); return null; }
    if (r.ask) {
      const kid = people.find(p => p.type !== "ADMIN"), eg = kid ? kid.name.toLowerCase() : y(nl, "mom", "mama");
      print(r.ask === "what" ? y(nl, "WHAT SHOULD I REMIND YOU OF?", "WAARAAN MOET IK JE HERINNEREN?") : `${r.text ? y(nl, "WHEN?", "WANNEER?") : y(nl, "OF WHAT, AND WHEN?", "WAARAAN, EN WANNEER?")}   ${y(nl, `(FOR EXAMPLE: at half past 5, in 20 min, when ${eg} arrives)`, `(BIJVOORBEELD: om half 6, over een kwartier, als ${eg} er is)`)}`, "warn");
      UI.ask.open({ nl, ms: 120000, text: async line => { const z = R.complete(r, line, Date.now(), who()); if (!z) return false; if (z === "stop") print("OK", "ok"); else add(z, nl); return true; } }); return null;
    }
    if (!sure) return put(r, nl);
    const x = { ...r, nr: 0 }, t = `${when(x)} // ${x.text}`; print(`${y(nl, "SHALL I REMIND YOU?", "ZAL IK JE HERINNEREN?")} // ${t}   ${y(nl, "(yes / no)", "(ja / nee)")}`, "warn"); UI.ask.open({ nl, title: y(nl, "SHALL I REMIND YOU?", "ZAL IK JE HERINNEREN?"), name: x.text, sub: when(x), yes: () => put(r, nl) }); return null;
  }

  /* ---------- afgaan en open blijven staan ---------- */
  const may = () => terminalReady && !decoyActive && adminOnDesk() && !HOOK("covertOn") && mode !== "STANDBY";
  function done(x, nl) { if (!db.list.includes(x)) return; change(tag("DONE", "KLAAR", x), () => R.done(db, x)); unshow(x); print(`${y(nl, "DONE", "KLAAR")} // ${x.text}`, "ok"); }
  function later(x, at) { if (!db.list.includes(x)) return; let z = x; change(tag("LATER", "LATER", x), () => { z = R.later(db, x, at); }); unshow(x); touch(z); print(Math.abs(at - Date.now() - TEN) < 5000 ? `AGAIN IN 10 MINUTES // ${x.text}` : `AGAIN ${when(z)} // ${x.text}`, "ok"); }
  const unshow = x => { if (shown === x.nr) { if (UI.card.state() && UI.card.state().rem === x.nr) UI.card.close(); shown = null; } };
  const lateTxt = x => x.was && x.due - x.was > 5 * U.MIN ? ` // WAS FOR ${hour(x.was)}` : "";
  function card(x, back) { const p = x.pid && personById(x.pid); UI.card.push({ rem: x.nr, title: (back ? "STILL OPEN" : "REMINDER") + lateTxt(x), name: x.text, sub: p ? `${pName(p)} IS HERE` : x.kind === "me" && !back ? "WELCOME BACK" : "", photo: p ? mem(p).photo : null, pid: x.pid, ms: SHOW, still: () => db.list.some(z => z.nr === x.nr && z.due === x.due), on: () => { shown = x.nr; bar(); }, off: () => { if (shown === x.nr) shown = null; bar(); }, yes: () => done(x), no: () => later(x, Date.now() + TEN) }); }
  function fire(x, now) { const p = x.pid && personById(x.pid); R.fire(x, now); save(); print(`REMINDER${p ? ` // ${pName(p)} IS HERE` : ""}${lateTxt(x)} // ${x.text}`, "warn"); card(x); N.notify("Reminder", x.text); out = [{ ...x }, ...out].slice(0, 10); }
  // de balk boven de terminal: alles wat afging en nog niet klaar is, behalve wat al op de kaart staat
  const el = document.createElement("div"); el.id = "remBar"; $("out").parentElement.insertBefore(el, $("out")); let html = "";
  function bar() {
    const l = may() && mayRun(currentRole(), "/remind") ? R.open(db.list).filter(x => x.nr !== shown) : [], few = l.slice(0, 3);
    const h = few.map(x => `<div class="r" data-nr="${x.nr}"><span class="t">${E(x.text)}</span><span class="w">${E(N.day(x.was || x.due) === "TODAY" ? N.hm(x.was || x.due) : hour(x.was || x.due))}</span><button data-q="yes">DONE</button><button data-q="no" title="10 MIN">LATER</button></div>`).join("") + (l.length > few.length ? `<div class="m">+ ${l.length - few.length} MORE   (/remind)</div>` : "");
    if (h !== html) { html = h; el.innerHTML = h; el.classList.toggle("on", !!h); }
  }
  el.addEventListener("click", e => { const b = e.target.closest("[data-q]"), x = b && byNr(+b.closest("[data-nr]").dataset.nr); if (!x || !may()) return; if (b.dataset.q === "yes") done(x); else later(x, Date.now() + TEN); });
  setInterval(() => {
    bar(); if (!terminalReady || decoyActive || pendingSecret) return; const now = Date.now(), desk = adminOnDesk(), here = UI.presentIds(), back = desk && now - deskAt > GONE; let ch = false;
    if (back) for (const x of db.list) if (x.kind === "me" && !x.due) { x.armed = true; ch = true; }
    if (desk) deskAt = now; for (const id of here) { const was = seen.get(id); if (!was || now - was > GONE) for (const x of db.list) if (x.pid === id && !x.armed && was) { x.armed = true; ch = true; } seen.set(id, now); }
    for (const x of db.list) if (x.pid && !x.armed && !here.has(x.pid) && now - Math.max(seen.get(x.pid) || 0, x.made) > GONE) { x.armed = true; ch = true; }
    if (ch) save(); if (!may() || busy) { if (back) deskAt = now - GONE - 1; return; }
    if (back && R.open(db.list).length) card(R.open(db.list)[0], true);                                    // je was weg: laat nog eens zien wat er openstond
    for (const x of db.list.slice()) if (R.ready(x, now, here)) fire(x, now);
  }, 1000);

  /* ---------- in gewone taal ---------- */
  function list() {
    const l = db.list.slice().sort((p, q) => !!q.due - !!p.due || (p.at || 0) - (q.at || 0)); print(`REMINDERS // ${l.length}   (/remind <when> <what> | done <nr> | again)`, "ok");
    for (const x of l) print(`  ${String(x.nr).padStart(3)}  ${when(x).padEnd(24)} ${x.text}${x.due ? `   (SINCE ${hour(x.was || x.due)})` : ""}`, x.due ? "warn" : "machine");
    if (!l.length) for (const t of ["remind me at half past 5 to start dinner", "remind me when kade arrives to ask for the charger", "remind me when i am back to call mom", "remind me every day at 21:00 to pack my bag"]) print("  " + t, "machine");
  }
  const ctx = () => { const o = R.open(db.list), c = shown && byNr(shown); return { now: Date.now(), people: who(), list: db.list, open: c && c.due ? c : o[0] || null, last: Date.now() - last.at < JUST && byNr(last.nr) ? last.nr : null }; };
  function drop(l, nl) { change(l.length === 1 ? tag("REMINDER REMOVED", "HERINNERING WEG", l[0]) : [`${l.length} REMINDERS REMOVED`, `${l.length} HERINNERINGEN WEG`], () => { db.list = db.list.filter(x => !l.includes(x)); }); l.forEach(unshow); print(l.length === 1 ? `REMINDER ${l[0].nr} REMOVED // ${l[0].text}` : `${l.length} REMINDERS REMOVED`, "ok"); }
  function move(x, at) { change(tag("MOVED BACK", "WEER OP DE OUDE TIJD", x), () => { delete x.due; delete x.was; delete x.pid; x.kind = "time"; x.at = at; x.armed = true; }); unshow(x); touch(x); print(`REMINDER ${x.nr} // NOW ${when(x)} // ${x.text}`, "ok"); }
  // r = wat core/remind.js ervan begreep -> false als het toch ergens anders over ging
  async function handle(r, text) {
    const nl = lang === "nl"; if (r.do === "list") { list(); return true; } if (r.do === "add") { add(r.r, nl, r.sure); return true; } if (r.do === "done") { done(byNr(r.nr), nl); return true; } if (r.do === "later") { later(byNr(r.nr), r.at); return true; }
    if (r.empty) { if (UI.focus.busy()) return false; print(r.empty === "timer" ? y(nl, "THERE IS NO TIMER RUNNING", "ER LOOPT GEEN TIMER") : y(nl, "THERE IS NO ALARM SET", "ER STAAT GEEN WEKKER"), "warn"); return true; }
    if (!db.list.length) { print(y(nl, "YOU HAVE NO REMINDERS", "JE HEBT GEEN HERINNERINGEN"), "warn"); return true; } if (r.none) { print(y(nl, `THERE IS NO REMINDER ${r.none}`, `HERINNERING ${r.none} BESTAAT NIET`), "err"); list(); return true; }
    if (r.bad) { print(y(nl, "THAT MOMENT HAS ALREADY PASSED", "DAT MOMENT IS AL VOORBIJ"), "warn"); return true; }
    const l = r.nrs.map(byNr).filter(Boolean), go = l => r.do === "move" ? move(l[0], r.at) : drop(l, nl);
    if (!l.length) {
      if (r.text && !(r.some || []).length) { print(y(nl, `NO REMINDER ABOUT "${r.text.toUpperCase()}"`, `GEEN HERINNERING OVER "${r.text.toUpperCase()}"`), "warn"); list(); return true; }
      const some = (r.some && r.some.length ? r.some.map(byNr) : db.list).filter(Boolean); print(y(nl, "WHICH ONE? TYPE THE NUMBER", "WELKE BEDOEL JE? TYP HET NUMMER"), "warn"); for (const x of some) print(`  ${String(x.nr).padStart(3)}  ${when(x).padEnd(24)} ${x.text}`, "machine");
      UI.ask.open({ nl, ms: 60000, text: async line => { const z = R.intent("verwijder herinnering " + line, { ...ctx(), last: null, open: null }); if (!z || z.do !== "drop" || z.nrs.length !== 1) return false; go([byNr(z.nrs[0])]); return true; } }); return true;
    }
    if (r.sure && l.length > 1) { const t = y(nl, `REMOVE ALL ${l.length} REMINDERS?`, `ALLE ${l.length} HERINNERINGEN WEGHALEN?`); print(`${t}   ${y(nl, "(yes / no)", "(ja / nee)")}`, "warn"); UI.ask.open({ nl, title: t, name: l.slice(0, 3).map(x => x.text).join(", ") + (l.length > 3 ? ", ..." : ""), yes: () => go(l) }); return true; }
    go(l); return true;
  }
  UI.commands["/remind"] = async args => {
    const a = (args[0] || "").toLowerCase(), nr = +String(args[1] || "").replace("#", "");
    if (!a) return list();
    if (/^(done|off|delete|klaar|weg)$/.test(a) && (nr || args.length === 1)) { const x = nr ? byNr(nr) : ctx().open; if (!x) { print(nr ? "NO SUCH REMINDER" : "NOTHING IS OPEN", "err"); return; } if (x.due && !x.every) done(x); else if (x.due && !nr) done(x); else drop([x]); return; }
    if (a === "again" && args.length === 1) { const x = out[0]; if (!x) { print("NOTHING TO REPEAT", "warn"); return; } const z = byNr(x.nr); if (z && z.due) return later(z, Date.now() + TEN); put({ kind: "time", at: Date.now() + TEN, every: 0, text: x.text }); return; }
    const t = args.join(" "); add(R.parse(t, Date.now(), who()), lang === "nl");
  };
  const prev = UI.say;                                             // ook zonder commando
  UI.say = async (text, role) => { const r = mayRun(role, "/remind") ? R.intent(text, ctx()) : null; if (r && await handle(r, text)) return true; return prev ? prev(text, role) : false; };
  // wat er nog openstaat, voor de terugblik (/briefing missed)
  const openLines = () => R.open(db.list).map(x => `STILL OPEN // ${hour(x.was || x.due)} // ${x.text}`);
  UI.remind = { db: () => db, add: t => add(R.parse(t, Date.now(), who()), lang === "nl"), openLines, done, later };
})();
