// THE MACHINE // NADERING (feature 83): wie is er naar jou onderweg, en over hoeveel seconden is die er?
// Iemand die net bij een camera wegliep van waar vaak naar het bureau gelopen wordt, telt mee tot de verwachte aankomst voorbij is.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const F = C.forecast, MIN_P = 0.35, MIN_N = 4, LOST = 2500, LATE = 25000;
  // o: { routes, last: [{ id, name, cam, e }] (laatste keer gezien), desk, now } -> [{ id, name, from, p, eta, left }] eerste aankomst eerst
  function coming(o) {
    const out = [];
    for (const x of o.last) {
      const gone = o.now - x.e, from = F.camKey(x.cam); if (gone < LOST || gone > F.NEXT_MS || from === o.desk) continue;
      const r = F.next(o.routes, x.id, x.cam), d = r.list.find(l => l.cam === o.desk); if (!d || d.p < MIN_P || r.n < MIN_N) continue;
      const eta = Math.max(d.eta, 3000); if (gone > Math.max(d.hi, eta) + LATE) continue;
      out.push({ id: x.id, name: x.name, from, p: d.p, eta, left: eta - gone });
    }
    return out.sort((a, b) => a.left - b.left);
  }
  C.approach = { coming };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
