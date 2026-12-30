// THE MACHINE // TYPRITME (feature 72): iedereen typt anders. Hoe lang je een toets indrukt en hoe snel de volgende komt, is bijna een handtekening.
// Bewaard worden alleen gemiddelde tijden per toets en per lettercombinatie, nooit wat er getypt is.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const LEARN = 500, WIN = 80, MIN_CMP = 50, PAUSE = 700, CAP = 4, FLOOR = 12;
  const key = k => k === " " ? "_" : k.length === 1 ? k.toLowerCase() : null;
  const empty = () => ({ n: 0, f: {}, own: [], limit: null });
  function sanitize(r) { return r && typeof r === "object" && r.f && typeof r.f === "object" && Number.isFinite(r.n) ? { n: r.n, f: r.f, own: Array.isArray(r.own) ? r.own : [], limit: Number.isFinite(r.limit) ? r.limit : null } : empty(); }
  // toetsaanslagen -> metingen [kenmerk, ms]. h:a = a ingedrukt houden, d:ab = van a naar b
  function recorder() {
    const down = new Map(); let last = null;
    return {
      down(k, t) { k = key(k); if (!k) { last = null; return []; } down.set(k, t); const out = []; if (last && t - last.t < PAUSE && t > last.t) out.push(["d:" + last.k + k, t - last.t]); last = { k, t }; return out; },
      up(k, t) { k = key(k); const a = k && down.get(k); if (a == null || !k) return []; down.delete(k); return t - a < PAUSE ? [["h:" + k, t - a]] : []; },
      reset() { down.clear(); last = null; },
    };
  }
  // [aantal, gemiddelde, spreiding]: voor het kenmerk zelf, en een vangnet voor alle toetsen samen
  function put(m, name, v) { const x = m.f[name] || (m.f[name] = [0, v, 25]), a = Math.max(1 / (x[0] + 1), .02); x[2] += (Math.abs(v - x[1]) - x[2]) * Math.max(1 / (x[0] + 2), .02); x[1] += (v - x[1]) * a; x[0]++; }
  // afwijking van een venster: 0 = precies zoals altijd. Te weinig te vergelijken = null
  function score(m, win) {
    let s = 0, n = 0;
    for (const [name, v] of win) { const x = m.f[name]; if (!x || x[0] < 5) continue; s += Math.min(CAP, Math.abs(v - x[1]) / Math.max(FLOOR, x[2])); n++; }
    return n >= MIN_CMP ? s / n : null;
  }
  function learn(m, win) {
    // eerst meten hoe ver je van jezelf afwijkt, dan pas leren: zo is de grens eerlijk
    const s = m.n >= LEARN / 2 ? score(m, win) : null;
    if (s != null) { m.own.push(+s.toFixed(3)); if (m.own.length > 30) m.own.shift(); }
    for (const [name, v] of win) put(m, name, v);
    m.n += win.length;
    if (m.own.length >= 3) { const a = m.own.reduce((x, y) => x + y, 0) / m.own.length, sd = Math.sqrt(m.own.reduce((x, y) => x + (y - a) ** 2, 0) / m.own.length); m.limit = a + Math.max(.35, 3 * sd); }
    return m;
  }
  const ready = m => m.n >= LEARN && m.limit != null;
  // twee vensters achter elkaar te ver weg = iemand anders
  function judge(m, st, win) {
    const s = ready(m) ? score(m, win) : null; if (s == null) return null;
    st.bad = s > m.limit ? (st.bad || 0) + 1 : 0;
    return { s, limit: m.limit, other: st.bad >= 2, match: s <= m.limit };
  }
  C.typist = { LEARN, WIN, empty, sanitize, recorder, score, learn, ready, judge };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
