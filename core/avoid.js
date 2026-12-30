// THE MACHINE // VERMIJDING (feature 81): wie gaat er steeds weg zodra een bepaalde ander komt?
// Iedereen gaat wel eens weg. Daarom rekent dit eerst uit hoe vaak iemand daar binnen twee minuten uit zichzelf vertrekt,
// en meldt alleen wat ver boven dat toeval uitkomt.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, camKey = t => String(t || "").replace(/^CAM_\d+_/, ""), WINDOW = 28 * U.DAY, SOON = 2 * U.MIN, SETTLED = U.MIN, MIN_HITS = 4, ALPHA = 0.002;
  // kans op k of meer uit n bij kans p
  function binTail(k, n, p) { let q = Math.pow(1 - p, n), s = 0; for (let i = 0; i < k; i++) { s += q; q *= (n - i) / (i + 1) * p / (1 - p); } return U.clamp(1 - s, 0, 1); }
  function blocks(list) {                                          // korte onderbrekingen aan elkaar: even uit beeld is niet weg
    const out = []; for (const s of list.slice().sort((a, b) => a.s - b.s)) { const k = camKey(s.cam), l = out.filter(x => x.cam === k).pop(); if (l && s.s - l.e < U.MIN) l.e = Math.max(l.e, s.e); else out.push({ cam: k, s: s.s, e: s.e }); } return out;
  }
  // -> [{ who, of, n, of n, p, cams, hits: [{ ts, cam, after }] }]: who loopt weg bij of
  function find(o) {
    const from = o.now - WINDOW, by = {};
    for (const s of o.sightings) if (s.s >= from) (by[s.pid] = by[s.pid] || []).push(s);
    const B = Object.fromEntries(Object.keys(by).map(k => [k, blocks(by[k])])), ids = Object.keys(B), out = [];
    for (const a of ids) for (const b of ids) {
      if (a === b) continue;
      const hits = [], stays = []; const used = new Set();
      for (const y of B[b]) { const x = B[a].find(x => x.cam === y.cam && x.s <= y.s - SETTLED && x.e > y.s); if (!x || o.now - y.s < SOON + U.MIN) continue; used.add(x); (x.e - y.s <= SOON && y.e > x.e ? hits : stays).push({ ts: y.s, cam: y.cam, after: x.e - y.s, been: y.s - x.s }); }
      const n = hits.length + stays.length; if (hits.length < MIN_HITS || hits.length < n * .6) continue;
      // normaal gedrag: van de keren dat die er al even lang zat, hoe vaak was die binnen twee minuten uit zichzelf weg?
      const rest = B[a].filter(x => !used.has(x)).map(x => x.e - x.s);
      const usual = h => { const l = rest.filter(d => d > h.been); return (l.filter(d => d <= h.been + SOON).length + 1) / (l.length + 2); };
      const p0 = U.clamp([...hits, ...stays].reduce((s, h) => s + usual(h), 0) / n, .05, .95), p = binTail(hits.length, n, p0);
      if (p < ALPHA) out.push({ who: a, of: b, k: hits.length, n, usual: p0, p, cams: [...new Set(hits.map(h => h.cam))], hits });
    }
    return out.sort((x, y) => x.p - y.p);
  }
  C.avoid = { binTail, blocks, find };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
