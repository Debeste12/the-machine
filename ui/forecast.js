// THE MACHINE // VOORUITZIEN (feature 58): rekenwerk in core/forecast.js.
// Loopt iemand uit beeld, dan voorspelt ze bij welke camera die weer opduikt, en houdt ze bij hoe vaak dat klopt.
// Op OVERVIEW staat een strook met wie er onderweg is en of er iemand gevolgd wordt. Alles komt uit echte waarnemingen.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, F = C.forecast, U = C.util, N = UI.north, E = N.E, K_NEXT = "machine.nextstats";
  const nameOf = id => { const p = personById(id); return p ? pName(p) : "?"; };

  /* ---------- vooruitzien: waar duikt iemand weer op? ---------- */
  const LOST = 2500, watch = new Map(), seenAt = new Map();      // pid -> voorspelling; pid -> { cam, e }
  let R = null, rAt = 0;
  const nextStats = () => store.get(K_NEXT, { n: 0, hit: 0 });
  const routes = () => { if (!R || Date.now() - rAt > U.MIN) { R = F.routes(sightings, Date.now()); rAt = Date.now(); } return R; };
  function predict(pid, cam, now) {
    const x = F.next(routes(), pid, cam), online = UI.nextCam.online();
    // alleen camera's die nu aanstaan: bij een camera die uit staat kan niemand opduiken
    const list = x.list.filter(l => online.has(l.cam));
    return { pid, name: nameOf(pid), from: cam, at: now, list, gone: x.gone, n: x.n };
  }
  function score(w, cam) { const s = nextStats(); s.n++; if (w.list[0] && w.list[0].cam === cam) s.hit++; store.set(K_NEXT, s); }
  setInterval(() => {
    if (!terminalReady) return;
    const now = Date.now(), cur = new Map();
    for (const e of openSight.values()) { const c = cur.get(e.pid); if (!c || e.e > c.e) cur.set(e.pid, e); }
    for (const [pid, e] of cur) {
      const p = personById(pid); if (!p) continue;
      const cam = camKey(e.cam), live = now - e.e < LOST, was = seenAt.get(pid);
      if (live) {
        const w = watch.get(pid);
        if (w) { watch.delete(pid); if (cam !== camKey(w.from) && w.list.length) { score(w, cam); if (w.told) UI.emit("SUBJECT", 0, `${w.name} // ${w.list[0].cam === cam ? "AS PREDICTED" : "UNEXPECTED ROUTE"} @ ${e.cam}`, { pid, cam: e.cam, kind: "PREDICTED" }); } }
        seenAt.set(pid, { cam: e.cam, live: true });
      } else if (was && was.live) {
        seenAt.set(pid, { cam: was.cam, live: false });
        const w = predict(pid, was.cam, now), t = w.list[0];
        if (!t) continue;
        watch.set(pid, w);
        if (t.p >= .4 && w.n >= 5) { w.told = true; UI.emit("SUBJECT", /THREAT/.test(p.type) ? 1 : 0, `${w.name} LEFT ${N.cam(w.from)} // NEXT: ${N.cam(t.cam)} ${N.pc(t.p)} IN ~${Math.max(5, Math.round(t.eta / 5000) * 5)}S`, { pid, cam: w.from, kind: "PREDICT" }); }
      }
    }
    for (const [pid, w] of watch) if (now - w.at > F.NEXT_MS) watch.delete(pid);
    paintTiles(now);
  }, 500);
  // op de tegel van de camera waar iemand waarschijnlijk opduikt: naam, kans en aftellen
  function paintTiles(now) {
    for (const f of feeds) {
      const cam = f.tag.replace(/^CAM_\d+_/, "");
      const best = [...watch.values()].map(w => ({ w, l: w.list.find(l => l.cam === cam) })).filter(x => x.l && x.l.p >= .3 && now - x.w.at < Math.max(20000, (x.l.hi || 0) + 15000)).sort((a, b) => b.l.p - a.l.p)[0];
      let el = f.el && f.el.querySelector(".next");
      if (!best) { if (el) el.remove(); continue; }
      if (!f.el) continue;
      if (!el) { el = document.createElement("span"); el.className = "next"; f.el.appendChild(el); }
      const left = Math.round((best.w.at + best.l.eta - now) / 1000);
      el.textContent = `EXPECTING ${best.w.name} ${N.pc(best.l.p)}${left > 0 ? ` // ${left}S` : " // NOW"}`;
    }
  }
  UI.nextCam = { watch, predict, stats: nextStats, refresh: () => { R = null; }, online: () => new Set(feeds.map(f => camKey(f.tag))) };

  /* ---------- strook op OVERVIEW: wie is er onderweg, wie wordt er gevolgd? ---------- */
  UI.outlookHtml = () => {
    const ok = new Set(cPeople().map(p => p.id)), st = nextStats(), lv = [...watch.values()].filter(x => ok.has(x.pid) && personById(x.pid)).slice(0, 4);
    const sh = (UI.tailsFor ? UI.tailsFor(cRole) : []).filter(x => ok.has(x.who) && (/^u\d+$/.test(x.by) || ok.has(x.by)));
    if (!lv.length && !sh.length) return "";
    return `<div class="pn w3"><div class="hd"><span>ON THE MOVE</span><span>${st.n ? `${Math.round(100 * st.hit / st.n)}% OF ${st.n} PREDICTIONS CORRECT` : ""}</span></div><div class="outl">
      ${lv.map(x => `<div class="nx"><b style="color:${TYPES[personById(x.pid).type].color}">${E(x.name)}</b><span>LEFT ${E(N.cam(x.from))} // NEXT: ${x.list.slice(0, 2).map(l => `${E(N.cam(l.cam))} ${N.pc(l.p)}`).join(", ") || "UNKNOWN"}</span></div>`).join("")}
      ${sh.slice(0, 2).map(s => `<div class="nx"><b style="color:var(--red)">SHADOW</b><span>${E(/^u\d+$/.test(s.by) ? "UNKNOWN #" + s.by.slice(1) : nameOf(s.by))} FOLLOWS ${E(nameOf(s.who))}</span></div>`).join("")}</div></div>`;
  };
})();
