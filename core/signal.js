// THE MACHINE // GEHEIM GEBAAR (feature 70): een hoofdbeweging die alleen jij kent, bijvoorbeeld links, rechts, links.
// De camera ziet hoe ver de neus naast het midden van de ogen staat. Dit leest daar duidelijke draaien uit:
// een draai telt pas als het hoofd echt opzij ging (ON) en daarna weer naar voren kwam (OFF), niet te traag.
// Rustig rondkijken geeft dus geen gebaar: de hele reeks moet binnen een paar seconden af zijn.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const ON = 0.24, OFF = 0.13, HOLD_MAX = 1600, SEQ_MAX = 6000, MIN_LEN = 3, MAX_LEN = 5;
  const parse = s => { const t = String(s).toUpperCase().split(/[\s,>-]+/).filter(Boolean).map(w => ({ L: "L", LEFT: "L", LINKS: "L", R: "R", RIGHT: "R", RECHTS: "R" })[w]); return t.length >= MIN_LEN && t.length <= MAX_LEN && t.every(Boolean) ? t.join("") : null; };
  const words = p => [...p].map(c => c === "L" ? "LEFT" : "RIGHT").join(" ");
  const start = () => ({ side: null, at: 0, seq: [] });
  // yaw: negatief = links, positief = rechts (vanuit de persoon zelf). true = het gebaar is net afgemaakt
  function step(st, yaw, now, pattern) {
    st.seq = st.seq.filter(x => now - x.t < SEQ_MAX);
    if (yaw == null) { if (now - st.at > HOLD_MAX) st.side = null; return false; }
    const side = yaw <= -ON ? "L" : yaw >= ON ? "R" : null;
    if (side && side !== st.side) {                            // naar opzij (of in één keer door naar de andere kant)
      if (st.side && now - st.at <= HOLD_MAX) st.seq.push({ c: st.side, t: st.at });
      st.side = side; st.at = now;
      return false;
    }
    if (!st.side || Math.abs(yaw) > OFF) return false;
    if (now - st.at <= HOLD_MAX) st.seq.push({ c: st.side, t: st.at }); else st.seq = [];   // te lang opzij gekeken: geen gebaar
    st.side = null;
    if (st.seq.map(x => x.c).join("").endsWith(pattern)) { st.seq = []; return true; }
    return false;
  }
  C.signal = { ON, OFF, HOLD_MAX, SEQ_MAX, parse, words, start, step };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
