// THE MACHINE // HALF GESCHREVEN TEKST (150): Esc per ongeluk in een geheime brief is niet meer erg. Geen DOM.
// Alleen in het geheugen (nooit op schijf), alleen terug voor wie het schreef, en na een half uur weg.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {}, KEEP = 30 * 60000;
  function store() {
    const m = new Map();
    return {
      // v: { veld: tekst }, x: iets anders erbij (een gekozen foto). false = er was niets om te bewaren
      put(id, by, v, now, x) { m.delete(id); if (!by || !x && !Object.values(v).some(t => String(t || "").trim())) return false; m.set(id, { by, v: { ...v }, x: x || null, at: now }); return true; },
      get(id, by, now) { const d = m.get(id); if (!d) return null; if (now - d.at > KEEP) { m.delete(id); return null; } return by && d.by === by ? d : null; },
      drop: id => { m.delete(id); }, clear: () => m.clear(),
    };
  }
  C.draft = { KEEP, store };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
