// THE MACHINE // CORE: leren van correcties in het review-scherm (/review).
// - Elke ✘ (of verplaatsing weg van iemand) maakt de herkenningsgrens van die persoon 0.01 strenger, tot hooguit 0.06.
// - Komen de fouten vooral van één camera (minstens 2, en minstens 2/3 van alle fouten), dan geldt dat deel alleen voor die camera.
// - Elke 5 ✔ bij twijfelgevallen maakt de grens 0.01 ruimer, tot hooguit 0.03. Nooit voor strenge types (ADMIN e.d.).
// - Een verplaatsing van A naar B onthoudt het paar: het verschil tussen A en B moet dan groter zijn (0.04, +0.02 per keer, hooguit 0.10).
// - Alleen correcties van de laatste 30 dagen tellen mee.
// Geen DOM, geen opslag: alleen rekenen, zodat alles te testen is.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const DAY = 86400000;
  const WINDOW = 30 * DAY, STEP = 0.01, MAX_STRICT = 0.06, MAX_LOOSE = 0.03, OK_PER_STEP = 5, UNSURE = 0.75;
  const CAM_MIN = 2, CAM_SHARE = 2 / 3;
  const BASE_MARGIN = 0.04, PAIR_STEP = 0.02, MAX_MARGIN = 0.10;
  const r2 = x => Math.round(x * 100) / 100;
  const pairKey = (a, b) => a < b ? a + "|" + b : b + "|" + a;
  const isWrong = c => c.act === "wrong" || c.act === "move";

  // corr = [{ ts, pid, act: "ok"|"wrong"|"move", cam, conf?, to? }]
  function compute(corr, now) {
    const byPid = {}, pairs = {};
    const of = pid => byPid[pid] || (byPid[pid] = { n: 0, wrong: 0, okUnsure: 0, cams: {} });
    for (const c of corr || []) {
      if (!c || !c.pid || now - c.ts > WINDOW || c.ts > now + DAY) continue;
      const s = of(c.pid);
      s.n++;
      if (isWrong(c)) { s.wrong++; const k = c.cam || "CAM"; s.cams[k] = (s.cams[k] || 0) + 1; }
      else if (c.act === "ok" && c.conf != null && c.conf < UNSURE) s.okUnsure++;
      if (c.act === "move" && c.to) { const k = pairKey(c.pid, c.to); pairs[k] = (pairs[k] || 0) + 1; }
    }
    for (const pid of Object.keys(byPid)) {
      const s = byPid[pid];
      const top = Object.entries(s.cams).sort((a, b) => b[1] - a[1])[0];
      s.cam = top && top[1] >= CAM_MIN && top[1] >= s.wrong * CAM_SHARE - 1e-9 ? top[0] : null;
      s.camN = s.cam ? top[1] : 0;
      s.loose = Math.min(MAX_LOOSE, Math.floor(s.okUnsure / OK_PER_STEP) * STEP);
    }
    return { byPid, pairs };
  }
  // hoeveel de grens verschuift voor pid op camera cam (negatief = strenger)
  function delta(st, pid, cam, strict) {
    const s = st && st.byPid[pid];
    if (!s) return 0;
    const n = s.wrong - s.camN + (s.cam && cam === s.cam ? s.camN : 0);
    const d = -Math.min(MAX_STRICT, n * STEP) + (strict ? 0 : s.loose);
    return r2(d) || 0;
  }
  // verschil dat nodig is tussen a en b voordat The Machine een van beiden kiest
  function margin(st, a, b) {
    if (!st || !a || !b) return BASE_MARGIN;
    const n = st.pairs[pairKey(a, b)] || 0;
    return r2(Math.min(MAX_MARGIN, BASE_MARGIN + n * PAIR_STEP));
  }
  // samenvatting voor het dossier en /tune; null als er niets is aangepast
  function info(st, pid, strict) {
    const s = st && st.byPid[pid];
    const pairs = st ? Object.keys(st.pairs).filter(k => k.split("|").includes(pid)).map(k => k.split("|").find(x => x !== pid)) : [];
    const d = delta(st, pid, null, strict), camDelta = s && s.cam ? r2(delta(st, pid, s.cam, strict) - d) : 0;
    if (!s || (!d && !camDelta && !pairs.length)) return null;
    return { n: s.n, wrong: s.wrong, okUnsure: s.okUnsure, delta: d, cam: s.cam, camDelta, pairs };
  }
  // alles van pid weg; een verplaatsing van iemand anders naar pid blijft een ✘ voor die ander, maar zonder paar
  const reset = (corr, pid) => (corr || []).filter(c => c.pid !== pid).map(c => c.to === pid ? Object.assign({}, c, { act: "wrong", to: undefined }) : c);
  // oude correcties en correcties van verwijderde personen weg
  const prune = (corr, now, ids) => (corr || []).filter(c => c && now - c.ts <= WINDOW && ids.has(c.pid) && (!c.to || ids.has(c.to)));

  C.tuning = { compute, delta, margin, info, reset, prune, pairKey, BASE_MARGIN, WINDOW, UNSURE };
})(typeof globalThis !== "undefined" ? globalThis : self);
