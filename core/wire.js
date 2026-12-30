// THE MACHINE // STRUIKELDRAAD (feature 92): een getekende lijn in het camerabeeld. Wie loopt erover, wanneer en welke kant op?
// Iemand telt pas als die duidelijk aan de andere kant is, dus heen en weer wiebelen op de lijn geeft geen meldingen.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  // w: { a: [x, y], b: [x, y] (0-1 van het beeld), ar: breedte / hoogte, flip }
  const EDGE = 0.025, AGAIN = 3000, LOST = 2500;
  // afstand tot de lijn met teken: positief = de IN-kant (rechts van a naar b, gezien in beeldpunten)
  function side(w, p) { const dx = (w.b[0] - w.a[0]) * w.ar, dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy) || 1; return (dx * (p[1] - w.a[1]) - dy * (p[0] - w.a[0]) * w.ar) / l * (w.flip ? -1 : 1); }
  // kruist de weg van p naar q het lijnstuk zelf (en niet het verlengde)?
  function hits(w, p, q) { const s1 = side(w, p), s2 = side(w, q); if (s1 === s2) return false; const t = s1 / (s1 - s2), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], u = ((x - w.a[0]) * dx + (y - w.a[1]) * dy) / (dx * dx + dy * dy || 1); return u >= -.05 && u <= 1.05; }
  // st: Map id -> laatste duidelijke plek. pts: [{ id, x, y }] van nu -> [{ id, dir: "IN" | "OUT" }]
  function step(st, w, pts, now) {
    const out = [];
    for (const p of pts) {
      const q = [p.x, p.y], s = side(w, q), o = st.get(p.id); if (o) o.t = now; if (Math.abs(s) < EDGE) continue;
      if (o && Math.sign(o.s) !== Math.sign(s) && hits(w, o.p, q) && now - o.at > AGAIN) { out.push({ id: p.id, dir: s > 0 ? "IN" : "OUT" }); st.set(p.id, { p: q, s, t: now, at: now }); }
      else if (!o || Math.sign(o.s) === Math.sign(s) || !hits(w, o.p, q)) st.set(p.id, { p: q, s, t: now, at: o ? o.at : -1e9 });
    }
    for (const [k, o] of st) if (now - o.t > LOST) st.delete(k);
    return out;
  }
  C.wire = { side, hits, step };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
