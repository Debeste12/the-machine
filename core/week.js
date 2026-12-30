// THE MACHINE // WEEK (feature 123): zeven dagen in cijfers die ze echt gemeten heeft. Weet ze iets niet (ze stond uit), dan staat dat er ook zo.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {}, U = C.util, GAP = 3 * 60000; const camKey = t => String(t || "").replace(/^CAM_\d+_/, "");      // CAM_01_DESK en DESK zijn dezelfde camera
  // stukken die elkaar raken of bijna raken worden één
  function merge(l, gap = GAP) { const o = []; for (const [s, e] of l.slice().sort((a, b) => a[0] - b[0])) { const p = o[o.length - 1]; if (p && s - p[1] <= gap) p[1] = Math.max(p[1], e); else o.push([s, e]); } return o; }
  const start = (now, back) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); return d.getTime(); };
  // x: { now, off (weken terug), admin, cam, sightings, focus: [{ ts, min }], up: { dag: ... } }
  function build(x) {
    const mine = merge(x.sightings.filter(s => s.pid === x.admin && (!x.cam || camKey(s.cam) === camKey(x.cam))).map(s => [s.s, s.e])), days = [];
    for (let i = 6; i >= 0; i--) {
      const b = i + x.off * 7, s = start(x.now, b), e = Math.min(start(x.now, b - 1), x.now), k = U.dayKey(s + 12 * 3600000), segs = mine.filter(m => m[1] > s && m[0] < e).map(m => [Math.max(s, m[0]), Math.min(e, m[1])]);
      days.push({ k, s, e, segs, desk: segs.reduce((n, m) => n + m[1] - m[0], 0), focus: (x.focus || []).filter(f => f.ts >= s && f.ts < e).reduce((n, f) => n + f.min, 0), on: segs.length > 0 || !!(x.up || {})[k] });
    }
    const total = days.reduce((n, d) => n + d.desk, 0), used = days.filter(d => d.desk > 0).length, all = days.flatMap(d => d.segs), longest = all.reduce((m, q) => !m || q[1] - q[0] > m[1] - m[0] ? q : m, null), from = days[0].s, to = days[6].e, seen = {};
    for (const s of x.sightings) if (s.pid !== x.admin && s.e > from && s.s < to) (seen[s.pid] = seen[s.pid] || []).push([Math.max(from, s.s), Math.min(to, s.e)]);
    return { days, total, used, focus: days.reduce((n, d) => n + d.focus, 0), longest, seen: Object.entries(seen).map(([pid, l]) => ({ pid, ms: merge(l, 0).reduce((n, q) => n + q[1] - q[0], 0), days: new Set(l.map(q => U.dayKey(q[0]))).size })).sort((a, b) => b.ms - a.ms) };
  }
  // vergelijken mag alleen met genoeg dagen aan beide kanten; per gebruikte dag, want een halve week is geen luie week
  function versus(a, b) { if (a.used < 3 || b.used < 3) return null; return a.total / a.used - b.total / b.used; }
  const text = ms => { const m = Math.round(ms / 60000); return m < 60 ? `${m} MIN` : `${Math.floor(m / 60)} H ${String(m % 60).padStart(2, "0")}`; };
  C.week = { merge, build, versus, text };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
