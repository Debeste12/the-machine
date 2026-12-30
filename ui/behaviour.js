// THE MACHINE // GEDRAG: vermijding (feature 81, /avoid) en gedragsverandering (feature 82, /shift).
// Elk uur stil nagekeken. Een nieuwe ontdekking komt één keer in het LOG en blijft in het dossier staan. Rekenwerk: core/avoid.js en core/shift.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, S = UI.S, N = UI.north, E = N.E, KEY = "machine.behaviour";
  let told = store.get(KEY, {}) || {}, A = [], H = [], at = 0;
  const nm = id => pName(personById(id)), clock = m => { const x = (Math.round(m / 5) * 5 + 240) % 1440; return `${C.util.pad2(Math.floor(x / 60))}:${C.util.pad2(x % 60)}`; }, dur = m => m < 60 ? `${Math.round(m / 5) * 5} MIN` : `${Math.floor(Math.round(m / 5) * 5 / 60)} H ${Math.round(m / 5) * 5 % 60 ? Math.round(m / 5) * 5 % 60 + " MIN" : ""}`.trim();
  const avoidText = x => `${nm(x.who)} LEAVES WHEN ${nm(x.of)} ARRIVES // ${x.k} OF ${x.n} TIMES // ${x.cams.map(N.cam).join(", ")}`;
  function shiftText(x) {
    const n = nm(x.pid), s = `SINCE ${N.day(x.since)}`;
    if (x.kind === "GONE") return `${n} STOPPED COMING // NOT SEEN FOR ${x.days} WORKDAYS // USED TO COME ${N.pc(x.was)} OF THE DAYS`;
    if (x.kind === "VISITS") return `${n} COMES ${x.now > x.was ? "MORE" : "LESS"} OFTEN ${s} // ${Math.round(x.was * 10) / 10}X A DAY BEFORE, ${Math.round(x.now * 10) / 10}X NOW`;
    return `${n} ${x.kind} ${dur(Math.abs(x.now - x.was))} ${x.now > x.was ? "LATER" : "EARLIER"} ${s} // WAS ${clock(x.was)}, NOW ${clock(x.now)}`;
  }
  function check() {
    const now = at = Date.now(), ids = people.map(p => p.id);
    A = C.avoid.find({ sightings, now }).filter(x => personById(x.who) && personById(x.of)); H = C.shift.find({ sightings, up: S.up, now, pids: ids });
    let ch = false; const say = (k, text, x) => { if (told[k] && now - told[k] < 21 * 86400000) return; told[k] = now; ch = true; UI.emit("ANOMALY", 1, text, x); };
    for (const x of A) say(`A|${x.who}|${x.of}`, avoidText(x), { pid: x.who, kind: "AVOID" });
    for (const x of H) say(`S|${x.pid}|${x.kind}|${x.now > x.was ? 1 : 0}`, shiftText(x), { pid: x.pid, kind: "SHIFT" });
    if (ch) store.set(KEY, told);
  }
  const first = setInterval(() => { if (!terminalReady || busy) return; clearInterval(first); setTimeout(check, 20000); }, 1000);
  UI.hourly.push(() => { if (terminalReady) check(); });
  const may = (role, ...ids) => ids.every(id => personById(id) && mayViewFile(role, personById(id)));
  UI.commands["/avoid"] = async () => {
    check(); const l = A.filter(x => may(currentRole(), x.who, x.of)); if (!l.length) { print("NOBODY IS AVOIDING ANYONE // LAST 28 DAYS CHECKED", "ok"); return; }
    for (const x of l) { print(avoidText(x), "warn"); print(`  NORMALLY LEAVES THAT SOON ONLY ${N.pc(x.usual)} OF THE TIME // CHANCE THIS IS COINCIDENCE: ${x.p < 1e-4 ? "LESS THAN 1 IN 10,000" : "1 IN " + Math.round(1 / x.p).toLocaleString("en-US")}`, "machine"); for (const h of x.hits.slice(-4).reverse()) print(`      ${N.day(h.ts).padEnd(6)} ${N.hm(h.ts)}  ${N.cam(h.cam)}  GONE AFTER ${Math.round(h.after / 1000)} S`, "machine"); }
  };
  UI.commands["/shift"] = async () => { check(); const l = H.filter(x => may(currentRole(), x.pid)); if (!l.length) { print("NO CHANGES IN BEHAVIOUR // LAST 28 DAYS CHECKED (NEEDS ABOUT 11 WORKDAYS OF HISTORY)", "ok"); return; } for (const x of l) print(shiftText(x), "warn"); };
  const prev = UI.dossierHtml;
  UI.dossierHtml = p => {
    const l = [...H.filter(x => x.pid === p.id).map(shiftText), ...A.filter(x => x.who === p.id || x.of === p.id).filter(x => may(currentRole(), x.who, x.of)).map(avoidText)];
    return ((prev && prev(p)) || "") + (l.length ? `<div class="sec"><div class="lbl">BEHAVIOUR:</div>${l.map(t => `<div class="item">${E(t)}</div>`).join("")}</div>` : "");
  };
  UI.behaviour = { check, avoid: () => A, shift: () => H, at: () => at };
})();
