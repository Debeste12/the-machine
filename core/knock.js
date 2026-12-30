// THE MACHINE // CORE: geheime klop (feature 49). Geen DOM, werkt in de browser en in Node (tests).
// - Detector:      microfoon-samples -> tijden van tikken (korte, scherpe geluiden die snel uitsterven).
//                  Praten (aanhoudende klank) en een deur (lange galm) sterven niet snel genoeg uit en tellen niet.
// - Listener:      losse tikken -> een reeks; de reeks is af na CFG.endGapMs stilte.
// - learn(takes):  drie keer hetzelfde ritme -> patroon (verhoudingen tussen de pauzes, tempo maakt niet uit).
// - match(p, seq): klopt deze reeks met het patroon?
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const CFG = {
    frameMs: 5,          // energie per 5 ms
    hpHz: 200,           // brom en dreun eruit
    minRms: 0.012,       // nooit een tik onder dit niveau (stille kamer)
    rise: 6,             // zoveel keer boven het achtergrondniveau
    jump: 3,             // en zoveel keer boven de 20 ms ervoor (scherpe aanzet)
    decayMs: 50,         // na zoveel ms na de piek...
    decayTo: 0.3,        // ...moet het geluid onder 30% van de piek zijn (rms), anders is het geen tik
    refractMs: 90,       // twee tikken minstens zo ver uit elkaar
    endGapMs: 1500,      // zo lang stil = reeks af
    maxTaps: 16,         // langere reeks = typen of getrommel, nooit een klop
    minTaps: 4,          // een klop heeft minstens 4 tikken
    tol: 0.06,           // max. afwijking per pauze, als deel van de hele reeks
    rel: 0.3,            // en max. 30% van die pauze zelf
    span: [0.55, 1.8],   // hele reeks mag zoveel sneller/langzamer zijn dan geleerd
  };

  class Detector {
    constructor(sr) {
      this.sr = sr; this.fl = Math.max(1, Math.round(sr * CFG.frameMs / 1000));
      const rc = 1 / (2 * Math.PI * CFG.hpHz), dt = 1 / sr; this.a = rc / (rc + dt);
      this.xp = 0; this.yp = 0; this.acc = 0; this.cnt = 0; this.frame = 0;
      this.floor = 0; this.hist = [];           // laatste 4 frames (20 ms)
      this.cand = null; this.quietUntil = -1;   // kandidaat-tik; na een tik even niet opnieuw
    }
    push(block) {
      const out = [];
      for (let i = 0; i < block.length; i++) {
        const x = block[i], y = this.a * (this.yp + x - this.xp); this.xp = x; this.yp = y;
        this.acc += y * y;
        if (++this.cnt === this.fl) { const t = this._frame(Math.sqrt(this.acc / this.fl)); if (t != null) out.push(t); this.acc = 0; this.cnt = 0; }
      }
      return out;
    }
    _frame(e) {
      const f = this.frame++, ms = f * CFG.frameMs, prev = this.hist.length ? this.hist.reduce((s, v) => s + v, 0) / this.hist.length : e;
      this.hist.push(e); if (this.hist.length > 4) this.hist.shift();
      let hit = null;
      if (this.cand) {
        const c = this.cand;
        if (e > c.peak) { c.peak = e; c.peakF = f; }
        const after = (f - c.peakF) * CFG.frameMs;
        if (after >= CFG.decayMs) {
          // gemiddelde van de laatste 20 ms (meer dan twee trillingen van een stem), niet één frame
          const tail = this.hist.reduce((s, v) => s + v, 0) / this.hist.length;
          if (tail < c.peak * CFG.decayTo) hit = c.ms;
          this.cand = null; this.quietUntil = Math.max(this.quietUntil, (hit != null ? c.ms + CFG.refractMs : ms));
          this.hold = c.peak;                   // aanhoudend geluid: wachten tot het wegzakt
        } else if (f - c.f > 30) this.cand = null;   // piek blijft maar stijgen: geen tik
      } else if (ms >= this.quietUntil && e > Math.max(CFG.minRms, this.floor * CFG.rise) && e > prev * CFG.jump && !(this.hold && e < this.hold * 0.5 && e > this.floor * CFG.rise)) {
        this.cand = { f, ms, peak: e, peakF: f };
      }
      if (this.hold && e < Math.max(this.floor * 2, CFG.minRms * 0.5)) this.hold = 0;
      // achtergrondniveau: langzaam meegaan, sneller omlaag dan omhoog
      if (!this.cand) this.floor = this.floor === 0 ? e : e < this.floor ? this.floor * 0.9 + e * 0.1 : this.floor * 0.995 + e * 0.005;
      return hit;
    }
  }
  function detectOnsets(samples, sr) { return new Detector(sr).push(samples); }

  class Listener {
    constructor() { this.seq = []; }
    tap(ms) { this.seq.push(ms); }
    // geeft de afgesloten reeks terug (of null); te lange reeksen vallen weg
    tick(nowMs) {
      if (!this.seq.length || nowMs - this.seq[this.seq.length - 1] < CFG.endGapMs) return null;
      const s = this.seq; this.seq = [];
      return s.length > CFG.maxTaps ? null : s;
    }
    clear() { this.seq = []; }
  }

  const gaps = t => t.slice(1).map((v, i) => v - t[i]);
  const norm = t => { const g = gaps(t), sum = g.reduce((s, v) => s + v, 0); return { r: g.map(v => v / sum), span: sum }; };

  function match(p, seq) {
    if (!p || !p.ratios || !seq || seq.length !== p.n) return { ok: false, err: Infinity };
    const { r, span } = norm(seq);
    const err = Math.max(...r.map((v, i) => Math.abs(v - p.ratios[i])));
    const rel = Math.max(...r.map((v, i) => Math.abs(v - p.ratios[i]) / p.ratios[i]));
    const ok = err <= (p.tol || CFG.tol) && rel <= CFG.rel && span >= p.spanMs * CFG.span[0] && span <= p.spanMs * CFG.span[1];
    return { ok, err };
  }

  function learn(takes) {
    if (!Array.isArray(takes) || takes.length < 2) return { error: "SHORT" };
    const n = takes[0].length;
    if (takes.some(t => t.length !== n)) return { error: "COUNT" };
    if (n < CFG.minTaps) return { error: "SHORT" };
    if (takes.some(t => gaps(t).some(v => v >= CFG.endGapMs))) return { error: "GAP" };
    const ns = takes.map(norm);
    const ratios = ns[0].r.map((_, i) => ns.reduce((s, x) => s + x.r[i], 0) / ns.length);
    const sum = ratios.reduce((s, v) => s + v, 0); for (let i = 0; i < ratios.length; i++) ratios[i] /= sum;
    const spanMs = ns.reduce((s, x) => s + x.span, 0) / ns.length;
    const p = { n, ratios, spanMs, tol: CFG.tol };
    if (takes.some(t => !match(p, t).ok)) return { error: "UNSTEADY" };
    // gelijkmatig tikken is te makkelijk per ongeluk na te doen: waarschuwen (wel toegestaan)
    p.even = Math.max(...ratios) - Math.min(...ratios) < 0.08;
    return p;
  }

  C.knock = { CFG, Detector, detectOnsets, Listener, learn, match };

  // In een AudioWorklet (audio.addModule("core/knock.js")): tikken zoeken op de audio-thread.
  // Zo gaan er geen tikken verloren als de pagina even bezig is met gezichtsherkenning.
  // Stuurt { taps: [ms] } bij elke tik en elke ~100 ms { now: ms, peak } (tijd = audio-tijd sinds de start).
  if (typeof registerProcessor === "function" && typeof AudioWorkletProcessor === "function") {
    registerProcessor("knock-detector", class extends AudioWorkletProcessor {
      constructor() { super(); this.d = new Detector(sampleRate); this.n = 0; this.peak = 0; }
      process(inputs) {
        const x = inputs[0] && inputs[0][0];
        if (x) {
          for (let i = 0; i < x.length; i += 4) { const v = Math.abs(x[i]); if (v > this.peak) this.peak = v; }
          const t = this.d.push(x);
          if (t.length) this.port.postMessage({ taps: t });
        }
        if (++this.n % 32 === 0) { this.port.postMessage({ now: this.d.frame * CFG.frameMs, peak: this.peak }); this.peak = 0; }
        return true;
      }
    });
  }
})(typeof window !== "undefined" ? window : globalThis);
