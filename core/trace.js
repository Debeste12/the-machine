// THE MACHINE // SPOOR (feature 65): onbekenden die steeds terugkomen.
// Een onbekend gezicht krijgt een tijdelijk spoor: een gezichtsafdruk, wanneer en waar, en één klein fotootje. Komt hetzelfde gezicht
// op meer dagen of bij meer camera's terug, dan is het geen voorbijganger en meldt The Machine het.
// Staat standaard uit (/trace on), en vergeet een spoor 14 dagen na de laatste keer.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const SAME = 0.46, KEEP_MS = 14 * U.DAY, MAX = 60, GAP = 10 * U.MIN, VISITS = 60, LEARN = 0.25;
  const camKey = t => String(t || "").replace(/^CAM_\d+_/, "");
  const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
  const round = d => Array.from(d, x => Math.round(x * 1e4) / 1e4);
  const empty = () => ({ seq: 0, list: [] });
  function sanitize(raw) {
    if (!raw || !Array.isArray(raw.list)) return empty();
    const list = raw.list.filter(t => t && t.nr && Array.isArray(t.d) && t.d.length === 128 && Array.isArray(t.visits) && t.visits.length);
    return { seq: Math.max(+raw.seq || 0, ...list.map(t => t.nr), 0), list };
  }
  const last = t => t.visits[t.visits.length - 1];
  function prune(st, now) {
    const n = st.list.length;
    st.list = st.list.filter(t => now - last(t).e < KEEP_MS);
    if (st.list.length > MAX) st.list = st.list.sort((a, b) => b.visits.length - a.visits.length || last(b).e - last(a).e).slice(0, MAX);
    return n - st.list.length;
  }
  // één goede waarneming van een onbekend gezicht -> { t, fresh: nieuw spoor, visit: nieuw bezoek }
  function see(st, d, cam, now) {
    let best = null, bd = Infinity;
    for (const t of st.list) { const x = dist(t.d, d); if (x < bd) { bd = x; best = t; } }
    cam = camKey(cam);
    if (!best || bd >= SAME) {
      const t = { nr: ++st.seq, d: round(d), visits: [{ cam, s: now, e: now }], told: 0 };
      st.list.push(t);
      return { t, fresh: true, visit: true };
    }
    // de afdruk schuift een beetje mee, alleen als het er duidelijk op lijkt (zo groeit een spoor niet naar iemand anders toe)
    if (bd < SAME * .8) best.d = round(best.d.map((x, i) => x + (d[i] - x) * LEARN * .4));
    const v = best.visits.slice().reverse().find(x => x.cam === cam);
    if (v && now - v.e < GAP) { v.e = now; return { t: best, fresh: false, visit: false }; }
    best.visits.push({ cam, s: now, e: now });
    if (best.visits.length > VISITS) best.visits.shift();
    return { t: best, fresh: false, visit: true };
  }
  // hoe opvallend is dit spoor? step 0 = voorbijganger, 1 = komt terug, 2 = patroon
  function verdict(t) {
    const days = new Set(t.visits.map(v => U.dayKey(v.s))).size, cams = [...new Set(t.visits.map(v => v.cam))];
    const night = t.visits.filter(v => { const h = new Date(v.s).getHours(); return h < 6 || h >= 23; }).length;
    const score = Math.round(100 * U.noisyOr([.3 * Math.min(1, (days - 1) / 2), .25 * Math.min(1, (cams.length - 1) / 2), .2 * Math.min(1, (t.visits.length - 1) / 5), .3 * Math.min(1, night / 2)]));
    const step = days >= 4 || days >= 3 && cams.length >= 2 || night >= 2 ? 2 : days >= 2 && t.visits.length >= 3 || t.visits.length >= 4 ? 1 : 0;
    const why = [`${t.visits.length} VISIT${t.visits.length === 1 ? "" : "S"}`, `${days} DAY${days === 1 ? "" : "S"}`, cams.join(" + ")];
    if (night) why.push(`${night}x AT NIGHT`);
    return { step, score, days, cams, night, why: why.join(" // ") };
  }
  // is dit spoor ondertussen iemand met een profiel? (descs = lijsten met scans)
  const matches = (t, descs) => descs.some(d => dist(t.d, d) < SAME * .95);
  C.trace = { SAME, KEEP_MS, GAP, MAX, dist, empty, sanitize, prune, see, verdict, matches, last };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
