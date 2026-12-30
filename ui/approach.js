// THE MACHINE // NADERING (feature 83): /approach on. Loopt er iemand naar jou toe, dan loopt er onder de terminal een dun lijntje vol,
// met alleen de eerste letter en de seconden. Is het lijntje vol, dan staat die naast je. /approach cover zet dan vanzelf de dekmantel neer. Rekenwerk: core/approach.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, A = C.approach, F = C.forecast, S = UI.S, N = UI.north, KEY = "machine.approach", TRUST = new Set(["ADMIN", "ANALOG INTERFACE", "ASSET", "INDIGO", "FRIENDLY"]), COVER_S = 8;
  let cfg = store.get(KEY, null) || {}, R = null, rAt = 0, now1 = []; const covered = new Map();
  const bar = document.createElement("div"); bar.id = "nearBar"; bar.innerHTML = "<i></i><span></span>"; $("inRow").parentElement.insertBefore(bar, $("inRow"));
  const save = () => store.set(KEY, cfg);
  function last(now) {
    const m = new Map(); for (const e of openSight.values()) { const x = m.get(e.pid); if (!x || e.e > x.e) m.set(e.pid, { id: e.pid, cam: e.cam, e: e.e }); }
    const u = new Map(); for (const e of S.unknowns.slice(-60)) if (now - e.e < F.NEXT_MS) { const x = u.get(e.no); if (!x || e.e > x.e) u.set(e.no, { id: "u" + e.no, cam: e.cam, e: e.e, name: "UNKNOWN" }); }
    return [...m.values()].filter(x => personById(x.id) && personById(x.id).type !== "ADMIN").map(x => ({ ...x, name: pName(personById(x.id)) })).concat([...u.values()]);
  }
  setInterval(() => {
    const now = Date.now(); if (!cfg.on || !terminalReady || decoyActive || !adminOnDesk()) { bar.className = ""; now1 = []; return; }
    if (!R || now - rAt > 60000) { R = F.routes(sightings, now); rAt = now; }
    const desk = deskFeed(), l = now1 = A.coming({ routes: R, last: last(now), desk: desk ? camKey(desk.tag) : "DESK", now }), x = l[0];
    const beside = (deskFaces() || []).some(f => f.type !== "ADMIN");
    if (!x && !beside) { bar.className = ""; return; }
    const left = x ? Math.max(0, x.left) : 0; bar.className = beside ? "on full" : "on"; bar.firstChild.style.width = `${beside ? 100 : Math.max(3, 100 * (1 - left / x.eta))}%`;
    bar.lastChild.textContent = beside ? "" : `${x.name === "UNKNOWN" ? "?" : x.name[0]} ${left ? Math.ceil(left / 1000) : ""}`;      // bewust kaal: voor een ander is het maar een streepje
    if (cfg.cover && x && !beside && left <= COVER_S * 1000 && UI.cover && !UI.cover.up()) { const p = personById(x.id), k = x.id; if (!(p && TRUST.has(p.type)) && now - (covered.get(k) || 0) > 5 * 60000) { covered.set(k, now); UI.cover.show("APPROACH"); } }
  }, 400);
  UI.commands["/approach"] = async args => {
    const a = (args[0] || "").toLowerCase();
    if (a === "on" || a === "aan") { cfg = { on: true, cover: false }; save(); print("APPROACH ON // A THIN LINE BELOW THE TERMINAL FILLS UP WHEN SOMEONE COMES YOUR WAY", "ok"); }
    else if (a === "cover") { cfg = { on: true, cover: true }; save(); print(`APPROACH ON // THE SPREADSHEET COMES UP ${COVER_S} S BEFORE SOMEONE I DO NOT TRUST ARRIVES (ESC ESC = BACK)`, "ok"); }
    else if (a === "off" || a === "uit") { cfg = { on: false, cover: false }; save(); print("APPROACH OFF", "ok"); }
    else { print(`APPROACH ${cfg.on ? cfg.cover ? "ON, WITH COVER" : "ON" : "OFF"}   (/approach on | cover | off)`, "ok"); for (const x of now1) print(`  ${x.name} FROM ${N.cam(x.from)} // ${N.pc(x.p)} // ${x.left > 0 ? `ABOUT ${Math.ceil(x.left / 1000)} S` : "ANY MOMENT"}`, "warn"); if (feeds.length < 2) print("  NEEDS A SECOND CAMERA, FOR EXAMPLE IN THE HALLWAY (/cams)", "machine"); }
  };
  UI.approach = { state: () => cfg, coming: () => now1, refresh: () => { R = null; } };
})();
