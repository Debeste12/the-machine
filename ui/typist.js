// THE MACHINE // TYPRITME (feature 72): /typist on. Leert hoe de ADMIN typt en merkt het als iemand anders aan het toetsenbord zit,
// ook als jouw gezicht nog in beeld is. Rekenwerk: core/typist.js. Bewaart nooit wat er getypt is, en kijkt niet naar wachtwoorden.
(function () {
  "use strict";
  const UI = window.MachineUI, T = MachineCore.typist, N = UI.north, KEY = "machine.typist", K_LOG = "machine.typistlog", QUIET = 10 * 60000;
  let raw = store.get(KEY, null) || {}, on = raw.on === true, m = T.sanitize(raw.m), win = [], st = {}, last = null, lastAt = 0;
  const log = () => store.get(K_LOG, []), save = () => store.set(KEY, { on, m });
  const rec = T.recorder(), inp = $("in");
  const watching = () => on && terminalReady && !pendingSecret && inp.type === "text";
  function feed(list) {
    for (const x of list) win.push(x);
    if (win.length < T.WIN) return;
    const w = win; win = [];
    if (!T.ready(m)) { if (N.adminAlone()) { T.learn(m, w); save(); if (T.ready(m)) print("TYPING RHYTHM LEARNED // I WILL NOTICE WHEN SOMEONE ELSE TYPES", "ok"); } return; }
    const r = T.judge(m, st, w); if (!r) return; last = r;
    if (r.match) { if (N.adminAlone()) { T.learn(m, w); save(); } return; }
    if (!r.other || currentRole() !== "ADMIN" || Date.now() - lastAt < QUIET) return;      // zonder ADMIN-rechten is een ander gezicht al genoeg reden
    lastAt = Date.now(); const l = log(); l.push({ ts: lastAt, s: r.s / r.limit, who: N.atDesk(), img: N.shot(96), told: false }); store.set(K_LOG, l.slice(-10));   // stil: op het scherm gebeurt niets
  }
  inp.addEventListener("keydown", e => { if (!watching() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) { rec.reset(); return; } feed(rec.down(e.key, e.timeStamp)); });
  inp.addEventListener("keyup", e => { if (watching()) feed(rec.up(e.key, e.timeStamp)); });
  inp.addEventListener("blur", () => rec.reset());
  // pas melden als de ADMIN alleen is en er weer in het eigen ritme getypt wordt
  setInterval(() => {
    if (!terminalReady || busy || !N.adminAlone() || last && !last.match) return;
    const l = log(), f = l.filter(x => !x.told); if (!f.length) return;
    f.forEach(x => { x.told = true; }); store.set(K_LOG, l);
    N.mine(`SOMEONE ELSE TYPED WITH YOUR RIGHTS ${N.day(f[0].ts)} ${N.hm(f[0].ts)} // /typist log`, "err"); UI.emit("ACCESS", 3, `TYPING RHYTHM WAS NOT ADMIN ${N.hm(f[0].ts)}`, { kind: "TYPIST" });
  }, 2000);
  UI.commands["/typist"] = async args => {
    if (currentRole() !== "ADMIN") { N.unknownCommand(); return; }
    const a = (args[0] || "").toLowerCase();
    if (a === "on" || a === "aan") { on = true; save(); print(T.ready(m) ? "TYPING RHYTHM ON" : "TYPING RHYTHM ON // I LEARN WHILE YOU TYPE HERE ALONE. ONLY TIMING IS STORED, NEVER WHAT YOU TYPE.", "ok"); }
    else if (a === "off" || a === "uit") { on = false; win = []; save(); print("TYPING RHYTHM OFF", "ok"); }
    else if (a === "clear" || a === "wis") { m = T.empty(); st = {}; last = null; win = []; save(); store.del(K_LOG); print("TYPING RHYTHM FORGOTTEN", "ok"); }
    else if (a === "log") { const l = log(); if (!l.length) print("ONLY YOU HAVE TYPED WITH YOUR RIGHTS", "ok"); for (const x of l) { x.told = true; print(`${N.day(x.ts)} ${N.hm(x.ts)} // ${x.s.toFixed(1)}x OVER YOUR LIMIT // AT THE DESK: ${x.who.join(", ") || "NOBODY IN VIEW"}`, "warn"); if (x.img) N.photos([x.img]); } store.set(K_LOG, l); }
    else print(`TYPING RHYTHM ${on ? "ON" : "OFF"} // ${T.ready(m) ? "LEARNED" : `LEARNING ${Math.min(99, Math.round(100 * m.n / T.LEARN))}%`}${last ? ` // LAST CHECK: ${last.match ? "THIS IS YOU" : "NOT YOUR RHYTHM"}` : ""}   (/typist on | off | log | clear)`, "ok");
  };
  UI.typist = { model: () => m, last: () => last, log };
})();
