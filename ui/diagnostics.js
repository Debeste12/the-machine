// THE MACHINE // ZELFTEST (feature 66): /diagnostics. Hoe goed herkent ze iedereen, wie haalt ze door elkaar, en welke camera is slecht?
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, D = C.diag, N = UI.north;
  const col = g => "AB".includes(g) ? "machine" : g === "C" || g === "D" ? "warn" : g === "?" ? "sys" : "err";
  const cv = document.createElement("canvas");
  function camera(f) {
    const v = f.vid; if (!v || v.readyState < 2 || !v.videoWidth) return null;
    let m = {};
    try { cv.width = 160; cv.height = Math.round(160 * v.videoHeight / v.videoWidth); const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(v, 0, 0, cv.width, cv.height); m = D.frame(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); } catch {}
    const hs = f === mainFeed ? faces.filter(x => !x.ghost).map(x => ({ w: x.detection.box.width, s: x.detection.score })) : (f.hits || []).filter(h => h.box).map(h => ({ w: h.box.width, s: h.score }));
    const avg = k => { const l = hs.map(h => h[k]).filter(x => x > 0); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
    return { ...m, w: v.videoWidth, h: v.videoHeight, facePx: avg("w"), score: avg("s"), fps: f === mainFeed ? parseFloat($("fps").textContent) || null : null };
  }
  UI.commands["/diagnostics"] = async () => {
    const role = currentRole(), ok = people.filter(p => mayViewFile(role, p));
    busy = true; try { await typeOut("RUNNING SELF-TEST..."); } finally { busy = false; }
    const r = D.recognition(people.map(p => ({ id: p.id, name: p.name, scans: allScans(p).map(d => Array.from(d)).filter(d => d.length === 128).slice(-40), limit: matchLimit(p, "") })), { k: 2, margin: .04 });
    const seen = new Set(ok.map(p => p.id)), rows = r.rows.filter(x => seen.has(x.id));
    print(r.accuracy == null ? "RECOGNITION // TOO FEW SCANS TO TEST" : `RECOGNITION // ${Math.round(r.accuracy * 100)}% OF ${r.tested} SCANS RECOGNIZED AGAIN // ${N.pc(r.wrong)} MISTAKEN FOR SOMEONE ELSE`, r.accuracy == null || r.accuracy < .8 ? "warn" : "ok");
    for (const x of rows) print(`  ${x.grade}  ${pName(personById(x.id)).padEnd(16)} ${String(x.scans).padStart(3)} SCANS  ${x.testable ? `${x.ok}/${x.scans} OK` : "NOT TESTABLE"}${x.tip ? `  // ${x.tip}` : ""}`, col(x.grade));
    const pairs = r.pairs.filter(p => seen.has(p.a) && seen.has(p.b)).slice(0, 5);
    if (pairs.length) { print("LOOKALIKES", "ok"); for (const p of pairs) print(`  ${pName(personById(p.a))} / ${pName(personById(p.b))}  DISTANCE ${p.d.toFixed(2)}${p.mixed ? ` // MIXED UP ${p.mixed}x` : ""}`, p.mixed ? "err" : "warn"); }
    print("CAMERAS", "ok"); let n = 0;
    for (const f of feeds) { const m = camera(f); if (!m) { print(`  ?  ${f.tag.padEnd(18)} NO PICTURE`, "sys"); continue; } n++; const c = D.camera(m); print(`  ${c.grade}  ${f.tag.padEnd(18)} ${m.w}x${m.h}  LIGHT ${Math.round(m.luma)}${m.facePx ? `  FACE ${Math.round(m.facePx)} PX` : "  NO FACE IN VIEW"}${c.tips.length ? `  // ${c.tips[0]}` : ""}`, col(c.grade)); }
    if (!n) print("  NO CAMERA ONLINE", "sys");
    const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
    print(`SYSTEM // LOG ${UI.ledgerCheck && UI.ledgerCheck.run().ok || decoyActive ? "INTACT" : "TAMPERED WITH"} // ${UI.S.events.length} EVENTS // ${sightings.length} SIGHTINGS${est && est.usage ? ` // ${(est.usage / 1048576).toFixed(1)} MB STORED` : ""}`, "ok");
    return r;
  };
})();
