// THE MACHINE // FOCUS (feature 87): /focus 45 wiskunde. Telt alleen de tijd dat je echt zit te werken; weglopen en je telefoon pakken zet de teller stil.
// Aankomstkaarten blijven zolang weg (dreigingen niet). /focus = deze week. Rekenwerk: core/focus.js.
(function () {
  "use strict";
  const UI = window.MachineUI, F = MachineCore.focus, N = UI.north, E = N.E, KEY = "machine.focus";
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.log)) db = { cur: null, log: [] };
  if (db.cur && Date.now() - db.cur.last > 30 * 60000) { log(db.cur); db.cur = null; } else if (db.cur) db.cur.last = Date.now();
  const save = () => { db.log = db.log.slice(-400); store.set(KEY, db); }, bar = document.createElement("div"); bar.id = "focusBar"; $("out").parentElement.insertBefore(bar, $("out")); let phone = 0, n = 0, said = 0;
  function log(f) { if (f.done >= 60000) db.log.push({ ts: Date.now(), min: Math.round(f.done / 60000), goal: f.goal, left: f.left, phones: f.phones, score: F.score(f) }); }
  UI.phone = () => { phone = performance.now(); };                 // YOLOX zag een telefoon in het grote beeld (index.html)
  const clock = ms => { const s = Math.ceil(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function draw() { const f = db.cur; bar.className = f ? f.on ? "on bad" : f.away ? "on off" : "on" : ""; if (!f) return; bar.innerHTML = `<b>${clock(f.need - f.done)}</b><span class="g">${E(f.goal ? f.goal.toUpperCase() : "FOCUS")}</span><span class="w">${f.on ? "PUT THE PHONE AWAY" : f.away ? "PAUSED // YOU LEFT" : `${f.left ? `LEFT ${f.left}X ` : ""}${f.phones ? `PHONE ${f.phones}X` : ""}`}</span><i style="width:${Math.min(100, 100 * f.done / f.need)}%"></i>`; }
  function finish(why) {
    const f = db.cur; if (!f) return; db.cur = null; log(f); save(); draw(); const s = F.stats(db.log, Date.now());
    print(`FOCUS ${why} // ${Math.round(f.done / 60000)} MIN OF REAL WORK${f.goal ? " // " + f.goal.toUpperCase() : ""} // ${F.score(f)}% OF THE TIME${f.left ? ` // LEFT ${f.left}X` : ""}${f.phones ? ` // PHONE ${f.phones}X, ${Math.max(1, Math.round(f.phoneMs / 60000))} MIN` : " // PHONE UNTOUCHED"}`, "ok"); if (s.streak > 1) print(`${s.streak} DAYS IN A ROW`, "ok");
    if (why === "DONE") { hudMessage("FOCUS COMPLETE", "var(--green)", 4000); UI.card.push({ title: "FOCUS COMPLETE", color: "var(--green)", name: `${Math.round(f.done / 60000)} MIN OF REAL WORK`, sub: f.goal.toUpperCase(), lines: ["TAKE A BREAK"], ms: 20000 }); N.notify("Focus complete", "Take a break"); }
  }
  setInterval(() => {
    const f = db.cur; if (!f || !terminalReady || decoyActive) return; const main = deskFeed() === mainFeed, saw = main && performance.now() - phone < 1000; if (saw) phone = -1e9;
    for (const e of F.step(f, { now: Date.now(), desk: adminOnDesk(), phone: saw })) {
      if (e === "done") { finish("DONE"); return; } if (e === "half") hudMessage("HALFWAY", "var(--green)", 2500);
      if (e === "phone" && Date.now() - said > 60000) { said = Date.now(); hudMessage("PHONE", "var(--red)", 2500); N.notify("Focus", "Put the phone away"); }
    }
    draw(); if (++n % 15 === 0) save();
  }, 1000);
  UI.commands["/focus"] = async args => {
    const a = (args[0] || "").toLowerCase(), m = /^(\d{1,3})(m|min|h|u)?$/.exec(a);
    if (/^(stop|off|uit|klaar)$/.test(a)) { if (db.cur) finish("STOPPED"); else print("NO FOCUS SESSION", "warn"); return; }
    if (m || a && !/^(stats|week)$/.test(a)) {
      const min = m ? +m[1] * (/h|u/.test(m[2] || "") ? 60 : 1) : 25; if (min < 1 || min > 480) { print("1 TO 480 MINUTES", "err"); return; } if (db.cur) finish("STOPPED");
      db.cur = F.start(min, args.slice(m ? 1 : 0).join(" ").slice(0, 60), Date.now()); phone = -1e9; save(); N.askNotify(); draw(); print(`FOCUS // ${min} MIN${db.cur.goal ? " // " + db.cur.goal.toUpperCase() : ""} // THE CLOCK ONLY RUNS WHILE YOU SIT HERE WITHOUT YOUR PHONE   (/focus stop)`, "ok"); return;
    }
    const s = F.stats(db.log, Date.now()), max = Math.max(60, ...s.week.map(d => d.min)); print(`FOCUS // ${s.total} MIN THIS WEEK // ${s.streak} DAY${s.streak === 1 ? "" : "S"} IN A ROW   (/focus <minutes> [what] | stop)`, "ok");
    for (const d of s.week) print(`  ${N.day(d.ts).padEnd(7)} ${"\u2588".repeat(Math.round(d.min / max * 30)).padEnd(30)} ${d.min || "-"}`, "machine");
  };
  UI.focus = { busy: () => !!db.cur, db: () => db };
})();
