// THE MACHINE // DAGSTART (feature 135): ga je voor het eerst op een dag zitten, dan zie je één keer wat er vannacht gebeurde, en wat er vandaag is.
// - Alleen als jij alleen aan je bureau zit. Komt er iemand bij, dan verdwijnt de tekst. /today = nog een keer, /today off = nooit vanzelf.
// - De terugblik en het verslag van de wachtstand komen dan niet ook nog los in de terminal. Rekenwerk: core/today.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, T = C.today, U = C.util, N = UI.north, E = N.E, KEY = "machine.today", STILL = 3000, CALM = 6000;
  if (simActive || decoyActive) return;
  let st = store.get(KEY, null); if (!st || typeof st !== "object" || Array.isArray(st)) st = { on: true, day: "" }; const save = () => store.set(KEY, st); let since = 0, touched = 0;
  addEventListener("keydown", () => { touched = Date.now(); }, true);
  const TX = {
    morning: ["GOOD MORNING", "GOEDEMORGEN"], afternoon: ["GOOD AFTERNOON", "GOEDEMIDDAG"], evening: ["GOOD EVENING", "GOEDENAVOND"], night: ["STILL AWAKE?", "NOG WAKKER?"],
    away: ["WHILE YOU WERE AWAY", "TERWIJL JE WEG WAS"], today: ["TODAY", "VANDAAG"], quiet: ["NOTHING HAPPENED.", "ER IS NIETS GEBEURD."], none: ["NO REMINDERS FOR TODAY.", "GEEN HERINNERINGEN VOOR VANDAAG."], first: ["I DO NOT KNOW WHEN I SAW YOU LAST.", "IK WEET NIET WANNEER IK JE VOOR HET LAATST ZAG."],
    photos: ["SHOW WHO WAS HERE", "LAAT ZIEN WIE ER WAS"], back: ["SET EVERYTHING BACK", "ALLES TERUGZETTEN"], ok: ["START MY DAY", "BEGIN MIJN DAG"], more: ["MORE", "MEER"], when: ["WHEN", "ALS"], here: ["IS HERE", "ER IS"], me: ["NOW THAT YOU ARE BACK", "NU JE TERUG BENT"], open: ["STILL OPEN", "STAAT NOG OPEN"], y: ["YESTERDAY", "GISTEREN"], desk: ["AT YOUR DESK", "AAN JE BUREAU"], focus: ["MIN FOCUS", "MIN FOCUS"],
  };
  const t = k => TX[k][lang === "nl" ? 1 : 0], me = () => people.find(p => p.type === "ADMIN"), mine = () => { const a = me(); return a ? sightings.filter(s => s.pid === a.id) : []; };
  const due = () => T.due(st, mine(), Date.now());
  function data() {
    const now = Date.now(), a = me(), from = T.left(mine(), now), wk = UI.week.data(0).days, y = wk[wk.length - 2], who = r => r.pid && personById(r.pid) ? pName(personById(r.pid)) : null;
    return { from, ...T.build({ now, reminders: UI.remind.db().list.map(r => r.due ? { nr: r.nr, kind: "time", at: r.was || r.due, text: r.text, open: true } : { nr: r.nr, kind: r.kind, at: r.at, text: r.text, who: r.kind === "me" ? "me" : who(r) }), y: y && { desk: y.desk, focus: y.focus } }),
      recap: from == null || !a ? null : UI.recapFor("ADMIN", from, now, a.id) };
  }
  function open() {
    st.day = T.day(Date.now()); save(); const d = data(), rep = UI.vigil && UI.vigil.take(), scene = UI.talk && UI.talk.db().scene, nl = lang === "nl", btn = (a, x, i) => `<button data-a="${a}"${i == null ? "" : ` data-i="${i}"`}>${E(x)}</button>`;
    const rl = d.recap ? d.recap.lines.slice(1).filter(l => !/NOTHING TO REPORT/.test(l)) : [], date = new Date().toLocaleDateString(nl ? "nl-NL" : "en-GB", { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
    const night = !d.recap ? `<div class="msg">${t("first")}</div>` : `<div class="ax">${N.day(d.from)} ${N.hm(d.from)} - ${N.hm(Date.now())}</div>${d.recap.quiet ? `<div class="big">${t("quiet")}</div>${rl.filter(l => /OFFLINE|WATCHING/.test(l)).map(l => `<div class="ax">${E(l.trim())}</div>`).join("")}` : rl.map(l => `<div class="ln${/ALERT|WEAPON|THREAT|NUMBER/.test(l) && !/ 0 ALERTS/.test(l) ? " w" : ""}">${E(l.trim())}</div>`).join("")}${rep && rep.seen.length ? btn("photos", t("photos")) : ""}`;
    const today = d.today.length ? d.today.map(r => `<div class="ln"><b>${r.kind === "time" ? N.hm(r.at) : r.who === "me" ? t("me") : E(nl ? `${t("when")} ${r.who} ${t("here")}` : `${t("when")} ${r.who} ${t("here")}`)}</b> ${E(r.text)}${r.open ? ` <u>${t("open")}</u>` : ""}</div>`).join("") + (d.more ? `<div class="ax">+ ${d.more} ${t("more")}</div>` : "") : `<div class="ax">${t("none")}</div>`;
    const m = N.modal(`${t(d.hello)} // ${date}`, `<div class="td"><section><h3>${t("away")}</h3>${night}</section><section><h3>${t("today")}</h3>${today}${UI.expect ? UI.expect.html() : ""}${d.y ? `<div class="ax tdY">${t("y")}: ${[d.y.desk >= U.MIN ? `${C.week.text(d.y.desk)} ${t("desk")}` : "", d.y.focus ? `${Math.round(d.y.focus)} ${t("focus")}` : ""].filter(Boolean).join(", ")}</div>` : ""}</section></div><div class="rowb">${scene && scene.undo.length ? btn("back", t("back")) : ""}${btn("ok", t("ok"))}</div>`, { keep: () => N.adminAlone() });
    m.act = async (a, b) => {
      if (a === "ok") m.close(); else if (a === "photos") { m.close(); UI.vigil.tell(rep); } else if (a === "back") { m.close(); await UI.talk.back(nl); }
    };
    // Enter = beginnen, zonder muis
    m.el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName !== "BUTTON") { e.preventDefault(); m.close(); } }); return m;
  }
  setInterval(() => {
    if (!terminalReady || busy || pendingSecret || N.open || UI.card.state() || cOpen || mode === "STANDBY" || $("in").value || HOOK("covertOn") || UI.cover && UI.cover.up() || UI.focus.busy() || document.body.classList.contains("vigil") || document.getElementById("palette") || Date.now() - touched < CALM || !N.adminAlone() || !due()) { since = 0; return; }
    if (!since) since = Date.now(); if (Date.now() - since >= STILL) { since = 0; open(); }                             // even wachten: langslopen is nog niet gaan zitten
  }, 500);
  UI.commands["/today"] = async args => {
    const a = (args[0] || "").toLowerCase(); if (!N.trusted()) { N.unknownCommand(); return; } if (/^(on|aan|off|uit)$/.test(a)) { st.on = /^(on|aan)$/.test(a); save(); print(st.on ? "EVERY DAY WHEN YOU SIT DOWN I SHOW WHAT YOU MISSED AND WHAT IS ON TODAY" : "NO DAY START // /today STILL WORKS", "ok"); return; }
    if (a) { print("USAGE: /today [on|off]", "warn"); return; } if (!N.adminAlone()) { print("THIS SHOWS WHO WAS HERE. ONLY WHEN YOU ARE ALONE AT YOUR DESK.", "err"); return; } open();
  };
  UI.today = { due, open, st: () => st };
})();
