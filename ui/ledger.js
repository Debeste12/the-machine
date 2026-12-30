// THE MACHINE // ZEGEL (feature 63): controleert of er niemand in het logboek heeft zitten knoeien (core/ledger.js).
// /verify = nu controleren, /verify seal = vier woorden om op te schrijven, /verify <vier woorden> = stond dit zegel op deze ketting?
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, G = C.ledger, S = UI.S, N = UI.north;
  const run = () => G.verify(S.ledger, S.events);
  function report(r) {
    if (!r.chain) print("THE CHAIN ITSELF IS BROKEN // SOMEONE EDITED THE FINGERPRINTS", "err");
    for (const e of r.forged.slice(0, 5)) print(`  CHANGED OR ADDED  ${N.day(e.ts)} ${N.hm(e.ts)}  ${e.text}`, "err");
    for (const t of r.missing.slice(0, 5)) print(`  LINE REMOVED      ${N.day(t)} ${N.hm(t)}`, "err");
    const more = r.forged.length + r.missing.length - Math.min(5, r.forged.length) - Math.min(5, r.missing.length); if (more > 0) print(`  ... AND ${more} MORE`, "err");
  }
  let bad = false;
  // bij het opstarten: is er iets veranderd terwijl The Machine uit stond?
  const w = setInterval(() => {
    if (!terminalReady) return; clearInterval(w);
    const r = run(); if (r.ok || decoyActive) return;
    bad = true;
    UI.emit("ACCESS", 3, `LOG TAMPERED WITH // ${r.forged.length} CHANGED, ${r.missing.length} REMOVED`, { kind: "TAMPER" });
    print("THE LOG WAS CHANGED WHILE I WAS OFF // /verify", "err"); hudMessage("LOG TAMPERED WITH", "var(--red)", 5000);
  }, 500);
  UI.commands["/verify"] = async args => {
    if (decoyActive) { N.unknownCommand(); return; }
    const a = (args[0] || "").toLowerCase();
    if (a === "seal" || a === "zegel") { print(`SEAL // ${G.seal(S.ledger)}`, "ok"); print("WRITE THESE FOUR WORDS DOWN. LATER: /verify <four words> PROVES THAT NOBODY REWROTE THE LOG.", "machine"); return; }
    if (args.length === 4) {
      const n = G.contains(S.ledger, args.join(" "));
      print(n < 0 ? "THIS SEAL IS NOT PART OF MY LOG // REWRITTEN, ERASED, OR OLDER THAN 3,000 EVENTS" : `SEAL CONFIRMED // ${n} EVENT${n === 1 ? "" : "S"} SINCE THEN`, n < 0 ? "err" : "ok");
      if (n < 0) return;
    } else if (a) { print("USAGE: /verify [seal | four words]", "warn"); return; }
    const r = run(); print(r.ok ? `LOG INTACT // ${r.checked} EVENTS CHECKED // CHAIN SINCE ${N.day(S.ledger.since)} ${N.hm(S.ledger.since)}` : `LOG TAMPERED WITH // ${r.forged.length} CHANGED, ${r.missing.length} REMOVED`, r.ok ? "ok" : "err");
    if (!r.ok) report(r);
  };
  UI.ledgerCheck = { run, bad: () => bad };
})();
