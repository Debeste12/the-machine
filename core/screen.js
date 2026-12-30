// THE MACHINE // SCHERMWACHT (feature 94): beslist of een stukje scherm echt veranderd is, of juist klaar is met bewegen. Geen DOM.
// Een beeld is een rijtje grijswaarden (W x H). Een knipperende cursor of een klok van een paar puntjes telt niet mee.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const W = 48, H = 27, STEP = 14, MIN = .012, STILL_MS = 8000;
  const gray = d => { const o = new Uint8Array(d.length / 4); for (let i = 0; i < o.length; i++) o[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; return o; };
  // welk deel van de puntjes is duidelijk anders
  function diff(a, b) { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > STEP) n++; return n / a.length; }
  // kind "change": anders dan bij de start, twee keer achter elkaar. kind "still": eerst beweging, daarna STILL_MS rust
  function watcher(kind) {
    let base = null, last = null, hits = 0, moved = false, quiet = 0;
    return { push(f, t) {
      if (!base) { base = last = f; quiet = t; return { fire: false, d: 0, moved }; }
      const d = diff(kind === "still" ? last : base, f); let fire = false;
      if (kind === "still") { if (d >= .002) { moved = true; quiet = t; } fire = moved && t - quiet >= STILL_MS; } else { hits = d >= MIN ? hits + 1 : 0; fire = hits >= 2; }
      last = f; return { fire, d, moved };
    } };
  }
  C.screen = { W, H, STILL_MS, gray, diff, watcher };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
