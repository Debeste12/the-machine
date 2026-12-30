// THE MACHINE // ALLEEN VOOR JOUW OGEN (feature 116): bepaalt of je echt naar het scherm kijkt, en maakt tekst onleesbaar zonder de vorm te veranderen.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const YAW = .2, PITCH = .2, SHUT = 350, med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
  // eerst leert ze hoe jij recht naar je scherm kijkt (6 metingen), daarna: weg = dicht. see(stand of null, alleen?, tijd) -> leesbaar?
  function watcher() {
    let first = [], base = null, good = 0, last = -1e9, open = false;
    return { ready: () => !!base, see(p, alone, now) {
      if (!alone) { open = false; good = 0; return false; }                              // iemand erbij: meteen dicht, geen genade
      if (!base) { if (p && Math.abs(p.roll) < 25) first.push(p); if (first.length >= 6) base = { yaw: med(first.map(x => x.yaw)), pitch: med(first.map(x => x.pitch)) }; return false; }
      if (p && Math.abs(p.yaw - base.yaw) < YAW && Math.abs(p.pitch - base.pitch) < PITCH) { good++; last = now; if (good >= 2) open = true; } else { good = 0; if (now - last > SHUT) open = false; } return open;
    } };
  }
  // zelfde lengte en regels, andere letters: een foto van het scherm levert niets op. Hoofdletters en cijfers verraden ook niets
  const ABC = "abcdefghijklmnopqrstuvwxyz"; const mask = (t, rnd = Math.random) => t.replace(/[^\s]/gu, () => ABC[Math.floor(rnd() * 26)]);
  C.eyes = { watcher, mask, YAW, PITCH };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
