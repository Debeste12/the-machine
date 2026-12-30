// THE MACHINE // CORE: gezicht groeit mee (feature 36).
// Verandert iemand langzaam (bril, baard, kapsel), dan wordt de herkenning stilletjes zwakker.
// - record: per persoon per dag de beste (laagste) afstand tussen gezicht en profiel bewaren, 14 dagen.
// - trend: laatste 3 dagen tegen de oudere dagen. Duidelijk slechter = drift.
// - shouldAdd: mag er nu een drift-scan bij? Alleen als het zeker die persoon is, en hooguit één per dag.
// - addRecent: aparte bak met maximaal 5 recente scans; de oudste niet-bevestigde gaat eruit.
// - summary: de regel voor het dossier, plus of een nieuwe scan verstandig is.
// Geen DOM, geen opslag: alleen rekenen, zodat alles te testen is.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const CFG = { keepDays: 14, recentDays: 3, minRecent: 2, minBase: 3, rise: 0.05, recentMax: 5, margin: 0.06, strictMargin: 0.1 };

  // hist = { "2026-12-21": 0.31, ... }; geeft een nieuwe hist terug
  function record(hist, ts, dist) {
    const k = U.dayKey(ts), h = Object.assign({}, hist || {});
    if (!(h[k] <= dist)) h[k] = dist;
    const days = Object.keys(h).sort();
    for (const d of days.slice(0, Math.max(0, days.length - CFG.keepDays))) delete h[d];
    return h;
  }
  function median(xs) {
    const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  // state: NEW (te weinig gegevens), STABLE, WEAKER (drift) of STRONGER
  function trend(hist, now) {
    const cut = U.dayKey(now - (CFG.recentDays - 1) * U.DAY), days = Object.keys(hist || {}).sort();
    const recent = days.filter(d => d >= cut).map(d => hist[d]), base = days.filter(d => d < cut).map(d => hist[d]);
    if (recent.length < CFG.minRecent || base.length < CFG.minBase) return { state: "NEW", drifting: false, from: null, to: null, delta: 0 };
    const from = median(base), to = median(recent), delta = to - from;
    const state = delta >= CFG.rise ? "WEAKER" : delta <= -CFG.rise ? "STRONGER" : "STABLE";
    return { state, drifting: state === "WEAKER", from, to, delta };
  }
  // o = { hist, now, lastAt, dist, second, hold, strict, alone, steady, frontal } -> { ok, why }
  function shouldAdd(o) {
    const no = why => ({ ok: false, why });
    if (!trend(o.hist, o.now).drifting) return no("NO DRIFT");
    if (o.lastAt && U.dayKey(o.lastAt) === U.dayKey(o.now)) return no("TODAY DONE");
    if (!o.frontal) return no("BAD SHOT");
    if (!o.alone) return no("NOT ALONE");
    if (!o.steady) return no("NOT STEADY");
    if (!(o.dist <= o.hold)) return no("TOO FAR");
    if (o.second - o.dist < (o.strict ? CFG.strictMargin : CFG.margin)) return no("CLOSE SECOND");
    return { ok: true, why: "DRIFT" };
  }
  // recent = [{ d, ts, c? }]; c = door de ADMIN bevestigd
  function addRecent(recent, entry, max = CFG.recentMax) {
    const r = (recent || []).concat([entry]);
    while (r.length > max) { const i = r.findIndex((x, j) => !x.c && j < r.length - 1); r.splice(i >= 0 ? i : 0, 1); }   // de nieuwe zelf blijft altijd
    return r;
  }
  // limit = herkenningsgrens van deze persoon; added = aantal scans in de bak "recent"
  function summary(hist, now, added, limit) {
    const t = trend(hist, now);
    if (t.state === "NEW") return { line: "NOT ENOUGH DATA", consider: false, trend: t };
    const line = `${t.from.toFixed(2)} → ${t.to.toFixed(2)} (${t.state})` + (added ? ` // ${added} RECENT SCAN${added === 1 ? "" : "S"} ADDED` : "");
    return { line, consider: t.to > limit, trend: t };
  }

  C.facedrift = { CFG, record, trend, shouldAdd, addRecent, summary };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
