// THE MACHINE // HOOFD (features 98 en 100): van 68 punten op een gezicht naar knikken (ja), schudden (nee) en je hoofd schuin houden.
// Alles in verhouding tot de grootte van het gezicht, dus afstand tot de camera maakt niet uit.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const mid = (p, a, b) => { let x = 0, y = 0; for (let i = a; i < b; i++) { x += p[i].x; y += p[i].y; } return { x: x / (b - a), y: y / (b - a) }; };
  // yaw: neus naast het midden van de ogen. pitch: hoe hoog de neus zit tussen ogen en mond. roll: graden, plus = naar de linkerschouder van de persoon (rechts in het camerabeeld)
  function pose(p) {
    const l = mid(p, 36, 42), r = mid(p, 42, 48), m = mid(p, 48, 60), n = p[30], w = Math.hypot(r.x - l.x, r.y - l.y) || 1, e = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 }, ux = (r.x - l.x) / w, uy = (r.y - l.y) / w, dx = n.x - e.x, dy = n.y - e.y, h = -(m.x - e.x) * uy + (m.y - e.y) * ux || 1;
    return { yaw: (dx * ux + dy * uy) / w, pitch: (-dx * uy + dy * ux) / h, roll: Math.atan2(uy, ux) * 180 / Math.PI };
  }
  // hoe vaak draait een reeks om, met uitslagen van minstens amp
  function turns(v, amp) { let n = 0, dir = 0, lo = v[0], hi = v[0]; for (const x of v) { if (dir >= 0) { hi = Math.max(hi, x); if (x < hi - amp) { if (dir) n++; dir = -1; lo = x; } } if (dir <= 0) { lo = Math.min(lo, x); if (x > lo + amp) { if (dir) n++; dir = 1; hi = x; } } } return dir ? n + 1 : 0; }
  const NOD = .07, SHAKE = .13, WIN = 2200, TILT = 18, HOLD = 1500;
  // push(pose, t) -> "yes" | "no" | null. Twee keer op en neer (of heen en weer) binnen twee tellen; de andere richting moet stil blijven
  function nodder() {
    let l = [], quiet = 0;
    return { push(p, t) {
      l.push({ ...p, t }); l = l.filter(x => t - x.t <= WIN); if (t < quiet || l.length < 6) return null; const y = turns(l.map(x => x.yaw), SHAKE), n = turns(l.map(x => x.pitch), NOD), span = k => Math.max(...l.map(x => x[k])) - Math.min(...l.map(x => x[k]));
      const r = y >= 3 && span("yaw") / SHAKE > span("pitch") / NOD ? "no" : n >= 3 && span("yaw") < SHAKE * 1.2 ? "yes" : null; if (r) { quiet = t + 1500; l = []; } return r;
    } };
  }
  // push(pose, t) -> "left" | "right" | null: hoofd HOLD ms schuin, gezien vanuit de persoon zelf. Pas weer nadat het hoofd recht is geweest
  function tilter() {
    let side = null, since = 0, done = false, last = 0;
    return { push(p, t) { const s = p.roll > TILT ? "left" : p.roll < -TILT ? "right" : Math.abs(p.roll) < TILT * .6 ? null : side; if (t - last > 700) { side = null; done = false; } last = t; if (s !== side) { side = s; since = t; done = false; } if (!side || done || t - since < HOLD) return null; done = true; return side; } };
  }
  C.head = { pose, turns, nodder, tilter, TILT, HOLD };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
