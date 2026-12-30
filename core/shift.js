// THE MACHINE // GEDRAGSVERANDERING (feature 82): sinds wanneer doet iemand anders dan anders?
// Vergelijkt de laatste dagen met de weken ervoor: aankomst, vertrek, aantal bezoeken, en helemaal niet meer komen.
// Eén rare dag telt niet. Alleen werkdagen worden vergeleken, zodat een weekend geen verandering lijkt.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, WINDOW = 28, MIN_BEFORE = 7, MIN_AFTER = 4, MAX_AFTER = 12, ALPHA = 0.006, UP_HOURS = 6;
  const med = l => { const s = l.slice().sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
  const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
  // Mann-Whitney: kans dat twee groepen toch gelijk zijn (tweezijdig, met correctie voor gelijke waarden)
  function mw(a, b) {
    const n = a.length, m = b.length, all = [...a.map(v => [v, 0]), ...b.map(v => [v, 1])].sort((x, y) => x[0] - y[0]); let r = 0, ties = 0;
    for (let i = 0; i < all.length;) { let j = i; while (j < all.length && all[j][0] === all[i][0]) j++; const k = j - i; ties += k ** 3 - k; for (let q = i; q < j; q++) if (!all[q][1]) r += (i + j + 1) / 2; i = j; }
    const N = n + m, u = r - n * (n + 1) / 2, sd = Math.sqrt(n * m / 12 * (N + 1 - ties / (N * (N - 1)))); if (!sd) return 1;
    const z = Math.max(0, Math.abs(u - n * m / 2) - .5) / sd, t = 1 / (1 + .2316419 * z);
    return Math.min(1, 2 * .3989423 * Math.exp(-z * z / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))));
  }
  // werkdagen waarop The Machine lang genoeg keek -> [{ day, first, last, n }] (first/last = minuten na 04:00, null = niet gezien)
  function days(o, pid) {
    const today = U.startOfDay(o.now), l = o.sightings.filter(s => s.pid === pid), out = [];
    for (let i = WINDOW; i >= 1; i--) {
      const day = U.startOfDay(today - i * U.DAY + 12 * U.HOUR), wd = new Date(day).getDay(); if (wd === 0 || wd === 6) continue;
      const a = day + 4 * U.HOUR, b = a + U.DAY, s = l.filter(x => x.s >= a && x.s < b);
      if (!s.length && bits((o.up || {})[U.dayKey(day)] || 0) < UP_HOURS) continue;
      const v = []; for (const x of s) if (!v.length || x.s - v[v.length - 1] > 10 * U.MIN) v.push(x.e); else v[v.length - 1] = Math.max(v[v.length - 1], x.e);
      out.push({ day, first: s.length ? (Math.min(...s.map(x => x.s)) - a) / U.MIN : null, last: s.length ? (Math.max(...s.map(x => x.e)) - a) / U.MIN : null, n: v.length });
    }
    const f = out.findIndex(d => d.n); return f < 0 ? [] : out.slice(f);
  }
  // -> [{ pid, kind: "ARRIVES" | "LEAVES" | "VISITS" | "GONE", since, was, now, p }]
  function find(o) {
    const out = [];
    for (const pid of o.pids) {
      const D = days(o, pid); if (D.length < MIN_BEFORE + MIN_AFTER) continue;
      let q = 0; for (let i = D.length - 1; i >= 0 && !D[i].n; i--) q++;
      const old = D.slice(0, D.length - q), rate = old.filter(d => d.n).length / (old.length || 1);
      if (q >= MIN_AFTER && old.length >= MIN_BEFORE) { const p = Math.pow(1 - rate, q); if (p < ALPHA) out.push({ pid, kind: "GONE", since: D[D.length - q].day, was: rate, now: 0, days: q, p }); continue; }
      for (const [kind, key, min, ratio] of [["ARRIVES", "first", 45, 0], ["LEAVES", "last", 45, 0], ["VISITS", "n", 1, 1.6]]) {
        const l = D.filter(d => key === "n" || d[key] != null); let best = null;
        for (let k = MIN_AFTER; k <= Math.min(MAX_AFTER, l.length - MIN_BEFORE); k++) {
          const a = l.slice(0, -k).map(d => d[key]), b = l.slice(-k).map(d => d[key]), x = med(a), y = med(b), p = mw(a, b);
          if (p >= ALPHA || Math.abs(y - x) < min || ratio && Math.max(x, y) < ratio * Math.max(.5, Math.min(x, y))) continue;
          if (!best || p < best.p) best = { pid, kind, since: l[l.length - k].day, was: x, now: y, days: k, p };
        }
        if (best) out.push(best);
      }
    }
    return out.sort((a, b) => a.p - b.p);
  }
  C.shift = { med, mw, days, find };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
