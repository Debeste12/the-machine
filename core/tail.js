// THE MACHINE // SCHADUW (feature 68): wordt er iemand gevolgd?
// Iemand die steeds kort ná een ander bij dezelfde camera verschijnt, kan toeval zijn. Daarom rekent dit uit hoe vaak
// dat door toeval zou gebeuren (hoe vaak deze persoon hier rond dit uur normaal langskomt) en telt alleen wat daar ver bovenuit komt.
// - Volgen = 5 seconden tot 3 minuten na de aankomst van de ander, bij dezelfde camera.
// - Mensen die The Machine vertrouwt volgen niemand (collega's, huisgenoten), en wie samen loopt ook niet.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const MIN_LAG = 5000, MAX_LAG = 3 * U.MIN, WINDOW = 14 * U.DAY, MIN_HITS = 3, ALPHA = 0.002;
  const camKey = t => String(t || "").replace(/^CAM_\d+_/, "");
  // kans op k of meer als je er gemiddeld m verwacht (Poisson)
  function tailP(k, m) { let p = Math.exp(-m), s = 0; for (let i = 0; i < k; i++) { s += p; p *= m / (i + 1); } return Math.max(0, 1 - s); }

  // o: { sightings, unknowns, now, trusted: Set van types, typeOf(pid), related(a, b) }
  // -> [{ by, who, hits: [{ ts, cam, lag }], days, cams, p, score }]  sterkste eerst; by kan "u3" zijn (UNKNOWN #3)
  function find(o) {
    const from = o.now - WINDOW, by = {};
    const add = (id, cam, s, e) => { if (s >= from && s <= o.now) (by[id] = by[id] || []).push({ cam: camKey(cam), s, e }); };
    for (const s of o.sightings) add(s.pid, s.cam, s.s, s.e);
    for (const u of o.unknowns || []) add("u" + u.no, u.cam, u.s, u.e);
    const ids = Object.keys(by), out = [], arr = {};
    // aankomst = nieuw blok bij een camera, minstens 5 minuten na het vorige blok daar
    for (const id of ids) {
      const last = {};
      arr[id] = by[id].sort((a, b) => a.s - b.s).filter(b => { const ok = !(b.cam in last) || b.s - last[b.cam] > 5 * U.MIN; last[b.cam] = Math.max(last[b.cam] || 0, b.e); return ok; });
    }
    // lang samen in beeld (meer dan twee keer de achterstand) = samen op pad, geen volgen
    const near = (list, a) => list.find(b => b.cam === a.cam && b.s - a.s >= MIN_LAG && b.s - a.s <= MAX_LAG && Math.min(a.e, b.e) - b.s <= 2 * (b.s - a.s));
    for (const f of ids) {
      if (f[0] !== "u" || !/^u\d+$/.test(f)) if (o.trusted.has(o.typeOf(f))) continue;
      for (const v of ids) {
        if (v === f || /^u\d+$/.test(v) || o.related && o.related(f, v)) continue;
        const hits = [];
        for (const a of arr[v]) { const b = near(arr[f], a); if (b) hits.push({ ts: b.s, cam: b.cam, lag: b.s - a.s }); }
        if (hits.length < MIN_HITS) continue;
        // loopt de ander net zo vaak achter hem aan, dan lopen ze samen
        const back = arr[f].filter(a => near(arr[v], a)).length;
        if (back >= hits.length * .6) continue;
        // toeval: hoe vaak komt de volger op dit uur (en de uren ernaast) bij deze camera langs, buiten deze treffers om
        const hour = t => new Date(t).getHours(), span = Math.max(1, (o.now - Math.max(from, arr[f][0].s)) / U.DAY);
        const set = new Set(hits.map(h => h.ts));
        let m = 0;
        for (const a of arr[v]) {
          const h = hour(a.s), n = arr[f].filter(b => b.cam === a.cam && !set.has(b.s) && Math.min((hour(b.s) - h + 24) % 24, (h - hour(b.s) + 24) % 24) <= 1).length;
          m += (n + .3) / span / 3 * ((MAX_LAG - MIN_LAG) / U.HOUR);
        }
        const p = tailP(hits.length, m);
        if (p > ALPHA) continue;
        const cams = [...new Set(hits.map(h => h.cam))], days = new Set(hits.map(h => U.dayKey(h.ts))).size;
        out.push({ by: f, who: v, hits, days, cams, p, score: Math.min(99, Math.round(100 * U.noisyOr([.25 * Math.min(1, hits.length / 4), .3 * Math.min(1, (cams.length - 1) / 2), .35 * Math.min(1, days / 3), .3 * Math.min(1, -Math.log10(Math.max(p, 1e-9)) / 6)]))) });
      }
    }
    return out.sort((a, b) => b.score - a.score);
  }
  C.tail = { MIN_LAG, MAX_LAG, MIN_HITS, tailP, find };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
