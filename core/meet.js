// THE MACHINE // GEHEIME ONTMOETINGEN (feature 90): wie zijn er vooral samen als de ADMIN er niet is?
// Mensen die sowieso alleen komen als jij weg bent, tellen niet: het wordt vergeleken met wanneer ze los van elkaar gezien worden.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, camKey = t => String(t || "").replace(/^CAM_\d+_/, ""), WINDOW = 28 * U.DAY, NEAR = 20 * U.MIN, MIN_MS = U.MIN, GAP = 20 * U.MIN, ALPHA = 0.004;
  const joined = l => { const o = []; for (const [s, e] of l.slice().sort((a, b) => a[0] - b[0])) { const x = o[o.length - 1]; if (x && s <= x[1]) x[1] = Math.max(x[1], e); else o.push([s, e]); } return o; };
  // alle keren dat a en b minstens een minuut samen in beeld waren; vlak na elkaar = één ontmoeting
  function together(A, B) {
    const o = []; for (const a of A) for (const b of B) { if (camKey(a.cam) !== camKey(b.cam)) continue; const s = Math.max(a.s, b.s), e = Math.min(a.e, b.e); if (e - s >= MIN_MS) o.push({ s, e, cam: camKey(a.cam) }); }
    const r = []; for (const x of o.sort((x, y) => x.s - y.s)) { const l = r[r.length - 1]; if (l && x.s - l.e < GAP) l.e = Math.max(l.e, x.e); else r.push({ ...x }); } return r;
  }
  // o: { sightings, admins: [pid], now, skip(a, b) } -> [{ a, b, k, n, usual, p, hits }]: k van n keer zonder ADMIN in de buurt
  function find(o) {
    const by = {}, from = o.now - WINDOW, ad = new Set(o.admins); for (const s of o.sightings) if (s.s >= from) (by[s.pid] = by[s.pid] || []).push(s);
    const near = joined(o.sightings.filter(s => ad.has(s.pid) && s.e >= from - NEAR).map(s => [s.s - NEAR, s.e + NEAR])), away = (s, e) => !near.some(x => x[0] < e && x[1] > s);
    if (!near.length) return [];
    const ids = Object.keys(by).filter(i => !ad.has(i)), out = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i], b = ids[j]; if (o.skip && o.skip(a, b)) continue;
      const all = together(by[a], by[b]); if (all.length < 4) continue; const hits = all.filter(x => away(x.s, x.e)); if (hits.length < 4 || hits.length < all.length * .75) continue;
      const share = l => { const solo = l.filter(s => !all.some(x => x.s < s.e && x.e > s.s)); return solo.length < 4 ? null : (solo.filter(s => away(s.s, s.e)).length + 1) / (solo.length + 2); };
      const u = [share(by[a]), share(by[b])].filter(x => x != null); if (!u.length) continue;
      const usual = Math.max(...u), p = C.avoid.binTail(hits.length, all.length, Math.min(.98, usual)); if (p < ALPHA) out.push({ a, b, k: hits.length, n: all.length, usual, p, cams: [...new Set(hits.map(h => h.cam))], hits });
    }
    return out.sort((x, y) => x.p - y.p);
  }
  C.meet = { find, together };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
