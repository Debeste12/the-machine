// THE MACHINE // BEWAAKT VOORWERP (feature 71): is iets op je bureau verplaatst?
// Van het aangewezen stukje beeld wordt een vlakje van 24x24 grijstinten bewaard. Vergelijken gebeurt op vorm, niet op
// helderheid (correlatie), dus een lamp of een wolk telt niet mee. Pas als het beeld een paar seconden stil en anders is, telt het.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const N = 24, SAME = 0.8, GONE = 0.62, STILL = 0.93, MIN_STD = 5, HOLD = 4000;
  function gray(px) { const y = new Array(px.length / 4); for (let i = 0; i < y.length; i++) y[i] = Math.round(.299 * px[i * 4] + .587 * px[i * 4 + 1] + .114 * px[i * 4 + 2]); return y; }
  function stats(a) { let s = 0, q = 0; for (const v of a) { s += v; q += v * v; } const m = s / a.length; return { m, sd: Math.sqrt(Math.max(0, q / a.length - m * m)) }; }
  // 1 = zelfde vorm, 0 = niets gemeen
  function same(a, b) {
    const A = stats(a), B = stats(b); if (A.sd < 1e-6 || B.sd < 1e-6) return 0;
    let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - A.m) * (b[i] - B.m);
    return Math.max(0, s / a.length / A.sd / B.sd);
  }
  // genoeg te zien om te bewaken? een egaal vlak (lege muur, donker) kan niet
  const usable = a => stats(a).sd >= MIN_STD;
  const start = ref => ({ ref, moved: false, prev: null, since: 0 });
  // o: { patch, now, blocked: er zit iemand voor, admin: de ADMIN zit aan het bureau }
  // -> null | "moved" | "back" | "accepted" (door de ADMIN zelf verplaatst: het nieuwe beeld is voortaan normaal)
  function step(st, o) {
    if (o.blocked) { st.prev = null; st.since = 0; return null; }
    const dark = !usable(o.patch) && stats(o.patch).m < 25;
    if (dark) { st.prev = null; st.since = 0; return null; }         // licht uit: niets te zeggen
    const still = st.prev && (same(st.prev, o.patch) >= STILL || !usable(st.prev) && !usable(o.patch));
    st.prev = o.patch;
    if (!still) { st.since = o.now; return null; }
    if (o.now - st.since < HOLD) return null;
    const s = same(st.ref, o.patch);
    if (!st.moved && s < GONE) {
      if (o.admin) { if (!usable(o.patch)) return null; st.ref = o.patch; return "accepted"; }
      st.moved = true; return "moved";
    }
    if (st.moved && s >= SAME) { st.moved = false; return "back"; }
    if (!st.moved && s >= SAME) st.ref = st.ref.map((v, i) => v + (o.patch[i] - v) * .02);     // daglicht schuift langzaam mee
    return null;
  }
  // Zelfde voorwerp op meer camera's. views: "moved" | "place" | "blind" (iemand ervoor, donker, camera uit). Ziet er één het nog gewoon staan,
  // dan is er waarschijnlijk een camera verschoven en niet het voorwerp.
  const verdict = views => !views.includes("moved") ? "place" : views.includes("place") ? "doubt" : "moved";
  C.guard = { verdict, N, HOLD, gray, stats, same, usable, start, step };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
