// THE MACHINE // ALIBI (feature 80): kan deze persoon op dat moment bij die camera geweest zijn?
// Gerekend met waar iemand vlak ervoor en vlak erna gezien is, en hoe snel er ooit van de ene naar de andere camera gelopen is.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, P = C.patterns, camKey = t => String(t || "").replace(/^CAM_\d+_/, ""), FAST = 5000, NEAR = 6 * U.HOUR;
  // snelste looptijden tussen camera's, uit alle waarnemingen
  function travel(sightings) {
    const by = {}, t = {};
    for (const s of sightings) (by[s.pid] = by[s.pid] || []).push(s);
    for (const l of Object.values(by)) { l.sort((a, b) => a.s - b.s); for (let i = 1; i < l.length; i++) { const a = camKey(l[i - 1].cam), b = camKey(l[i].cam), g = l[i].s - l[i - 1].e; if (a !== b && g >= 0 && g < 10 * U.MIN) (t[[a, b].sort().join("|")] = t[[a, b].sort().join("|")] || []).push(g); } }
    return (a, b) => { if (a === b) return 0; const l = t[[a, b].sort().join("|")]; return l && l.length >= 3 ? Math.max(FAST, Math.min(...l)) : FAST; };   // nooit gelopen: ruim nemen, in het voordeel van de twijfel
  }
  // -> { v: "THERE" | "IMPOSSIBLE" | "POSSIBLE" | "UNSEEN" | "OFF", at, prev, next, free }
  function check(o) {
    const cam = camKey(o.cam), l = o.sightings.filter(s => s.pid === o.pid).sort((a, b) => a.s - b.s), cover = l.filter(s => s.s <= o.t && s.e >= o.t);
    if (cover.some(s => camKey(s.cam) === cam)) return { v: "THERE", at: cam };
    let prev = null, next = null; for (const s of l) { if (s.e < o.t && (!prev || s.e > prev.e)) prev = s; if (s.s > o.t && !next) next = s; }
    if (cover.length) return { v: "IMPOSSIBLE", at: camKey(cover[0].cam), prev, next };
    if (o.up && !P.upAt(o.up, o.t)) return { v: "OFF", prev, next };
    if (prev && o.t - prev.e > NEAR) prev = null; if (next && next.s - o.t > NEAR) next = null;
    const a = prev ? o.travel(camKey(prev.cam), cam) : 0, b = next ? o.travel(cam, camKey(next.cam)) : 0;
    if (prev && prev.e + a > o.t || next && o.t + b > next.s) return { v: "IMPOSSIBLE", prev, next };
    if (!prev && !next) return { v: "UNSEEN" };
    return { v: "POSSIBLE", prev, next, free: prev && next ? next.s - prev.e - a - b : null };
  }
  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], DAGEN = ["zo", "ma", "di", "wo", "do", "vr", "za"];
  // "[gisteren|mon] 17:30" -> tijdstip in het verleden, of null
  function when(words, now) {
    const w = words.map(x => x.toLowerCase()), m = w.map(x => /^(\d{1,2})[:.](\d\d)$/.exec(x)).find(Boolean); if (!m || +m[1] > 23 || +m[2] > 59) return null;
    let back = null; const today = new Date(now).getDay();
    for (const x of w) { if (/^(yesterday|gisteren)$/.test(x)) back = 1; else if (/^(today|vandaag)$/.test(x)) back = 0; else { let i = DAYS.indexOf(x.slice(0, 3)); if (i < 0 && x.length >= 2 && !/\d/.test(x)) i = DAGEN.indexOf(x.slice(0, 2)); if (i >= 0) back = (today - i + 7) % 7 || 7; } }
    const at = b => { const d = new Date(now); d.setDate(d.getDate() - b); d.setHours(+m[1], +m[2], 30, 0); return d.getTime(); };
    if (back == null) back = at(0) > now ? 1 : 0;
    return at(back) > now ? null : at(back);
  }
  C.alibi = { travel, check, when, camKey };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
