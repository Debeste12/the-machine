// THE MACHINE // GELUIDSLOGBOEK (feature 97): van geluidssterkte (dB, tien keer per seconde) naar "14:03, harde klap". Alleen getallen, nooit geluid zelf.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const OVER = 14, JOIN = 3000, SLOT = 5 * 60000;
  const db = rms => Math.max(-90, 20 * Math.log10(Math.max(rms, 1e-6)));
  // houdt zelf bij hoe stil de kamer normaal is: zakt snel mee, stijgt langzaam
  function detector() {
    let bg = null, ev = null, hot = 0;
    const close = () => { const e = ev; ev = null; return e && { s: e.s, e: e.e, over: Math.round(e.peak - e.bg), loud: e.loud }; };
    return { bg: () => bg, flush: close, push(level, t) {
      if (bg == null) { bg = level; return null; }
      const over = level - bg; let done = null;
      if (over > OVER) { if (!ev) { ev = { s: t, e: t, peak: level, bg, loud: 0 }; } ev.e = t; ev.loud++; ev.peak = Math.max(ev.peak, level); hot++; } else { hot = 0; if (ev && t - ev.e > JOIN) done = close(); }
      bg += (level - bg) * (level < bg ? .1 : over > OVER ? hot > 600 ? .01 : .0005 : .01);     // een minuut lang hard = zo klinkt de kamer nu
      return done;
    } };
  }
  const kind = x => x.e - x.s < 700 ? x.over > 30 ? "LOUD BANG" : "SHORT SOUND" : x.e - x.s < 8000 ? x.over > 30 ? "LOUD NOISE" : "NOISE" : "LONG NOISE";
  // per vijf minuten de hardste piek boven de stilte, voor de grafiek; ouder dan twee dagen gaat weg
  function slot(map, over, t) { const k = Math.floor(t / SLOT); map[k] = Math.max(map[k] || 0, Math.max(0, Math.round(over))); for (const x of Object.keys(map)) if (+x < k - 576) delete map[x]; }
  // in de audio-thread (AudioWorklet): alleen de sterkte van elke 100 ms gaat naar de pagina, het geluid zelf nooit
  if (typeof registerProcessor === "function") registerProcessor("noise-level", class extends AudioWorkletProcessor {
    constructor() { super(); this.sum = 0; this.n = 0; }
    process(inputs) { const x = inputs[0][0]; if (x) { for (const v of x) this.sum += v * v; this.n += x.length; if (this.n >= sampleRate / 10) { this.port.postMessage(Math.sqrt(this.sum / this.n)); this.sum = this.n = 0; } } return true; }
  });
  C.noise = { OVER, SLOT, db, detector, kind, slot };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
