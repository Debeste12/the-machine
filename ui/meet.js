// THE MACHINE // GEHEIME ONTMOETINGEN (feature 90): /meetings. Wie zijn er vooral samen als jij er niet bent? Je hoort het pas als je alleen bent.
// Elk uur nagekeken. Familie en andere vastgelegde relaties tellen niet mee. Rekenwerk: core/meet.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, N = UI.north, KEY = "machine.meetings"; let list = [], told = store.get(KEY, {}) || {}, due = [];
  const nm = id => pName(personById(id)), text = x => `${nm(x.a)} AND ${nm(x.b)} MEET WHEN YOU ARE AWAY // ${x.k} OF ${x.n} TIMES // ${x.cams.map(N.cam).join(", ")}`;
  function check() { list = C.meet.find({ sightings, now: Date.now(), admins: people.filter(p => p.type === "ADMIN").map(p => p.id), skip: (a, b) => { const l = links[[a, b].sort().join("|")]; return !personById(a) || !personById(b) || !!(l && l.rel); } }); for (const x of list) { const k = [x.a, x.b].sort().join("|"); if (!told[k] && !due.includes(k)) due.push(k); } return list; }
  UI.hourly.push(() => { if (terminalReady) check(); }); const first = setInterval(() => { if (terminalReady && !busy) { clearInterval(first); setTimeout(check, 25000); } }, 1000);
  setInterval(() => { if (!due.length || !terminalReady || busy || pendingSecret || decoyActive || !N.adminAlone()) return; for (const k of due) { const x = list.find(x => [x.a, x.b].sort().join("|") === k); if (x && personById(x.a) && personById(x.b)) N.mine(`MEETINGS // ${text(x)}   (/meetings)`, "err"); told[k] = Date.now(); } due = []; store.set(KEY, told); }, 2000);
  N.spy("/meetings", "who meets each other when you are not around", async () => {
    check(); due = []; if (!list.length) { print("NOBODY MEETS BEHIND YOUR BACK // LAST 28 DAYS CHECKED", "ok"); return; }
    for (const x of list) { told[[x.a, x.b].sort().join("|")] = Date.now(); print(text(x), "err"); print(`  WHEN THEY ARE HERE SEPARATELY YOU ARE AWAY ${N.pc(x.usual)} OF THE TIME // CHANCE THIS IS COINCIDENCE: ${x.p < 1e-4 ? "LESS THAN 1 IN 10,000" : "1 IN " + Math.round(1 / x.p).toLocaleString("en-US")}`, "machine"); for (const h of x.hits.slice(-5).reverse()) print(`      ${N.day(h.s).padEnd(6)} ${N.hm(h.s)}-${N.hm(h.e)}  ${N.cam(h.cam)}`, "machine"); } store.set(KEY, told);
  });
  UI.meet = { check };
})();
