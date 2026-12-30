// THE MACHINE // VOORUITZIEN (feature 58): bij welke camera duikt iemand weer op, met welke kans en na hoeveel seconden.
// Alleen geteld uit echte waarnemingen: hoe vaak liep deze persoon (en iedereen samen) eerder van deze camera naar een andere.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const camKey = t => String(t || "").replace(/^CAM_\d+_/, "");
  const quant = (a, q) => a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : null;

  /* ---------- vooruitzien: bij welke camera duikt iemand weer op? ---------- */
  const NEXT_MS = 10 * U.MIN;          // binnen deze tijd ergens anders = "liep door naar"
  function routes(sightings, now) {
    const by = {}, m = { all: {}, pid: {} };
    for (const s of sightings) if (s.e <= now) (by[s.pid] = by[s.pid] || []).push(s);
    const put = (t, from, to, gap, w) => { const r = t[from] || (t[from] = { n: 0, to: {} }); r.n += w; if (to) { const x = r.to[to] || (r.to[to] = { n: 0, gaps: [] }); x.n += w; x.gaps.push(gap); } };
    for (const pid of Object.keys(by)) {
      const l = by[pid].sort((a, b) => a.s - b.s), own = m.pid[pid] = {};
      for (let i = 0; i < l.length; i++) {
        const a = l[i], w = U.decay(now - a.e, 21 * U.DAY), from = camKey(a.cam);
        let nx = null; for (let j = i + 1; j < l.length && !nx; j++) if (camKey(l[j].cam) !== from) nx = l[j]; else if (l[j].s - a.e < NEXT_MS) { nx = "same"; }
        if (nx === "same") continue;                                // even weg en terug bij dezelfde camera: zegt niets
        if (!nx && now - a.e < NEXT_MS) continue;                   // nog te vroeg om te weten
        const gap = nx ? Math.max(0, nx.s - a.e) : Infinity, to = gap < NEXT_MS ? camKey(nx.cam) : null;
        put(own, from, to, gap, w); put(m.all, from, to, gap, w);
      }
    }
    return m;
  }
  // -> { n, gone, list: [{ cam, p, eta, lo, hi }] }; eigen routes tellen zwaarder dan die van iedereen samen
  function next(m, pid, cam) {
    const from = camKey(cam), own = pid && m.pid[pid] && m.pid[pid][from], all = m.all[from], sum = {};
    let tot = 0;
    const K = 2, add = (r, w) => { if (!r || !r.n) return; tot += w; for (const c of Object.keys(r.to)) { const x = sum[c] || (sum[c] = { p: 0, gaps: null }); x.p += r.to[c].n / r.n * w; if (!x.gaps) x.gaps = r.to[c].gaps; } };
    add(own, own ? own.n / (own.n + K) : 0); add(all, own ? K / (own.n + K) : 1);
    if (!tot) return { n: 0, gone: 1, list: [] };
    const list = Object.keys(sum).map(c => { const g = sum[c].gaps.slice().sort((a, b) => a - b); return { cam: c, p: sum[c].p / tot, eta: quant(g, .5), lo: quant(g, .1), hi: quant(g, .9) }; }).sort((a, b) => b.p - a.p);
    return { n: all ? all.n : 0, gone: Math.max(0, 1 - list.reduce((s, x) => s + x.p, 0)), list };
  }

  C.forecast = { NEXT_MS, camKey, routes, next };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
