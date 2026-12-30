// THE MACHINE // SCHADUW-DETECTIE (feature 68): merkt het als iemand steeds kort na een ander opduikt (core/tail.js).
// Gekeken wordt elk uur en een halve minuut nadat er iemand aankomt. /shadow = overzicht. Ze zegt het pas als de ADMIN er zit zonder ander erbij: de volger hoort het niet te lezen.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, T = C.tail, S = UI.S, N = UI.north, KEY = "machine.shadow", TRUST = new Set(["ADMIN", "ANALOG INTERFACE", "ASSET", "INDIGO", "FRIENDLY"]);
  let told = store.get(KEY, {}) || {}, list = [], at = 0, due = 0, wait = [];
  const name = id => /^u\d+$/.test(id) ? `UNKNOWN #${id.slice(1)}` : personById(id) ? pName(personById(id)) : "?";
  const related = (a, b) => { const l = links[[a, b].sort().join("|")]; return !!(l && l.rel); };
  function check(quiet) {
    at = Date.now(); due = 0;
    list = T.find({ sightings, unknowns: S.unknowns, now: at, trusted: TRUST, typeOf: id => (personById(id) || {}).type, related }).filter(x => personById(x.who) && (/^u\d+$/.test(x.by) || personById(x.by)));
    let ch = false;
    for (const x of list) {
      const k = x.by + ">" + x.who, n = x.hits.length; if ((told[k] || 0) >= n) continue;
      const first = !told[k]; told[k] = n; ch = true;
      const h = x.hits[n - 1], text = `${name(x.by)} IS FOLLOWING ${name(x.who)} // ${n}x IN ${x.days} DAY${x.days === 1 ? "" : "S"} // ${x.cams.map(N.cam).join(" + ")}`;
      UI.emit("ANOMALY", first ? 3 : 2, text, { pid: /^u/.test(x.by) && !personById(x.by) ? undefined : x.by, cam: h.cam, kind: "SHADOW" });
      if (!quiet) wait.push([`SHADOW // ${text}   (/shadow)`, first && name(x.by)]);
    }
    for (const k of Object.keys(told)) if (!list.some(x => x.by + ">" + x.who === k) && Math.random() < .02) { delete told[k]; ch = true; }
    if (ch) store.set(KEY, told);
    return list;
  }
  UI.listeners.push(e => { if (e.kind === "ARRIVAL" && !due) due = Date.now() + 30000; });
  setInterval(() => { if (terminalReady && (due && Date.now() > due || Date.now() - at > C.util.HOUR)) check(); }, 5000);
  setInterval(() => { if (!wait.length || !terminalReady || busy || pendingSecret || !N.nobodyElse()) return; for (const [t, by] of wait.splice(0)) { N.mine(t, "err"); if (by) hudMessage(`SHADOW // ${by}`, "var(--red)", 4500); } }, 1000);
  UI.tails = () => list;
  UI.tailsFor = role => mayRun(role, "/shadow") ? UI.tails() : [];      // voor schermen die ook een ander mag openen
  UI.commands["/shadow"] = async () => {
    const role = currentRole(); check(true);
    const l = list.filter(x => [x.by, x.who].every(id => !personById(id) || mayViewFile(role, personById(id))));
    if (!l.length) { print("NOBODY IS BEING FOLLOWED // LAST 14 DAYS CHECKED", "ok"); return; }
    print(`SHADOW // ${l.length} PAIR${l.length === 1 ? "" : "S"}`, "ok");
    for (const x of l) {
      print(`  ${name(x.by)} > ${name(x.who)}  ${x.score}%  // ${x.hits.length}x IN ${x.days} DAYS // CHANCE THIS IS COINCIDENCE: ${x.p < 1e-4 ? "LESS THAN 1 IN 10,000" : "1 IN " + Math.round(1 / x.p).toLocaleString("en-US")}`, "err");
      for (const h of x.hits.slice(-5).reverse()) print(`      ${N.day(h.ts).padEnd(6)} ${N.hm(h.ts)}  ${N.cam(h.cam)}  ${Math.round(h.lag / 1000)}S BEHIND`, "machine");
    }
  };
  UI.shadow = { check, told: () => told };
})();
