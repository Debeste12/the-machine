// THE MACHINE // CORE: nachtzicht. Geen DOM, werkt in de browser en in Node (tests).
// - luma(): hoe licht een (piepklein) beeld gemiddeld is, 0-255
// - step(): per camera beslissen of NIGHT aan of uit moet (met marge en wachttijd, zodat het niet heen en weer springt)
// - lut() + enhance(): een donker beeld ophelderen voor de gezichtsherkenning (donkerste en lichtste delen
//   oprekken over het hele bereik, met gamma zodat het gemiddelde rond het midden komt). Kleur blijft behouden,
//   want de opgeslagen gezichten zijn ook in kleur gemaakt.
// - tegenlicht (cells, shaded, mask, lightAt, pool): met een fel raam achter je is het beeld gemiddeld licht genoeg, maar je gezicht bijna zwart.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};

  const CFG = {
    on: 60,          // gemiddelde helderheid (0-255) waaronder NIGHT aan gaat
    off: 80,         // en waarboven NIGHT weer uit gaat (hoger dan `on`: marge tegen heen en weer springen)
    hold: 1500,      // zo lang (ms) moet het donker/licht blijven voordat er omgeschakeld wordt
    ema: 0.35,       // gladstrijken van de metingen (0-1, hoger = sneller)
    lo: 0.01,        // percentiel dat zwart wordt
    hi: 0.99,        // percentiel dat wit wordt
    minRange: 48,    // nooit verder oprekken dan dit bereik (anders wordt ruis een sneeuwstorm)
    target: 0.47,    // gemiddelde helderheid na ophelderen (0-1)
    gMin: 0.35, gMax: 1,
  };
  const MODES = ["auto", "on", "off"];

  // gemiddelde helderheid van RGBA-pixels (Rec. 601)
  function luma(px) {
    let s = 0;
    const n = px.length >> 2;
    if (!n) return 0;
    for (let i = 0; i < px.length; i += 4) s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    return s / n;
  }

  // st = { ema, night, since } (since = sinds wanneer de andere kant aanhoudt). Geeft een nieuwe toestand terug.
  function step(st, l, now, mode, cfg = CFG) {
    st = st || { ema: null, night: false, since: null };
    const ema = st.ema == null ? l : st.ema + cfg.ema * (l - st.ema);
    if (mode === "on") return { ema, night: true, since: null };
    if (mode === "off") return { ema, night: false, since: null };
    const want = st.night ? !(ema > cfg.off) : ema < cfg.on;
    if (want === st.night) return { ema, night: st.night, since: null };
    const since = st.since == null ? now : st.since;
    if (now - since >= cfg.hold) return { ema, night: want, since: null };
    return { ema, night: st.night, since };
  }

  // opzoektabel 0-255 -> 0-255 op basis van een helderheids-histogram (256 vakjes)
  function lut(hist, cfg = CFG) {
    let total = 0;
    for (let i = 0; i < 256; i++) total += hist[i];
    const out = new Uint8ClampedArray(256);
    if (!total) { for (let i = 0; i < 256; i++) out[i] = i; return out; }
    const at = q => { let acc = 0; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= q * total) return i; } return 255; };
    let lo = at(cfg.lo), hi = at(cfg.hi);
    // te klein bereik (bijna egaal vlak): venster rond de pixels leggen in plaats van ruis op te blazen
    if (hi - lo < cfg.minRange) { const mid = (lo + hi) / 2; lo = Math.max(0, Math.min(255 - cfg.minRange, mid - cfg.minRange / 2)); hi = lo + cfg.minRange; }
    const r = hi - lo;
    // gemiddelde na het oprekken, en de gamma die dat naar `target` brengt
    let s = 0;
    for (let i = 0; i < 256; i++) if (hist[i]) s += hist[i] * Math.min(1, Math.max(0, (i - lo) / r));
    const m = Math.min(0.99, Math.max(0.01, s / total));
    const gm = Math.min(cfg.gMax, Math.max(cfg.gMin, Math.log(cfg.target) / Math.log(m)));
    for (let i = 0; i < 256; i++) out[i] = Math.round(255 * Math.pow(Math.min(1, Math.max(0, (i - lo) / r)), gm));
    return out;
  }

  // helderheids-histogram, op elke `stride`-de pixel (sneller, en ruim genoeg voor percentielen)
  function histogram(px, stride = 4) {
    const h = new Uint32Array(256), step4 = 4 * stride;
    for (let i = 0; i < px.length; i += step4) h[(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) | 0]++;
    return h;
  }

  // RGBA-pixels ter plekke ophelderen. Geeft de gebruikte tabel terug.
  function enhance(px, cfg = CFG) {
    const t = lut(histogram(px), cfg);
    for (let i = 0; i < px.length; i += 4) { px[i] = t[px[i]]; px[i + 1] = t[px[i + 1]]; px[i + 2] = t[px[i + 2]]; }
    return t;
  }

  /* ---------- tegenlicht ---------- */
  // Gemeten op de laptop met een fel raam achter de stoel (28 december): beeld gemiddeld 131, gezicht 26 tot 32. Het model vond dat gezicht 0 van de 12 keer, na dit ophelderen
  // 12 van de 12 keer, en in een lege kamer niets. Het hele beeld lichter maken werkt veel minder goed: dan loopt het raam over het gezicht heen.
  const LIFT = {
    w: 32, h: 18,    // zo grof kijkt ze waar het donker is
    soft: 3,         // zo vaak wordt dat glad gemaakt: geen harde randen in het beeld
    target: 140,     // hier gaat elke donkere plek naartoe (0-255)
    max: 6,          // hooguit zoveel keer zo licht: daarboven zie je alleen nog ruis
    dark: 90,        // donkerder dan dit: het model begint gezichten te missen (gemeten: bij 64 al vaak)
    part: 0.03,      // vanaf dit deel van het beeld is het de moeite waard; een gezicht dichtbij is ongeveer 6%
    dim: 70,         // zo donker is het gezicht zelf: dan telt een los beeld niet, maar het gemiddelde van een paar
  };
  // helderheid per vakje
  function cells(px) { const o = new Float32Array(px.length >> 2); for (let i = 0; i < o.length; i++) o[i] = 0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2]; return o; }
  function smooth(l, n = LIFT.soft) {
    const { w, h } = LIFT; for (let r = 0; r < n; r++) {
      const o = new Float32Array(l.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let s = 0, k = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, q = (i ? 1 : 2) * (j ? 1 : 2); if (X >= 0 && Y >= 0 && X < w && Y < h) { s += l[Y * w + X] * q; k += q; } } o[y * w + x] = s / k;
      } l = o;
    } return l;
  }
  // zit er een donkere plek in die zo groot is dat er een gezicht in kan zitten?
  const shaded = l => { const s = smooth(l); let n = 0; for (const v of s) if (v < LIFT.dark) n++; return n >= s.length * LIFT.part; };
  // grijswaarde per vakje voor de mengstand color-dodge: beeld / (1 - grijs), dus 0 = niets doen
  const mask = l => Uint8ClampedArray.from(smooth(l), v => 255 * (1 - 1 / Math.min(LIFT.max, Math.max(1, LIFT.target / Math.max(1, v)))));
  // hoe licht is het midden van een kader? b: { x, y, w, h } als deel van het beeld (0-1)
  function lightAt(l, b) {
    const { w, h } = LIFT, at = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v * n))), x0 = at(b.x + b.w * .25, w), x1 = Math.max(x0, at(b.x + b.w * .75, w)), y0 = at(b.y + b.h * .25, h), y1 = Math.max(y0, at(b.y + b.h * .75, h));
    let s = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) s += l[y * w + x]; return s / ((x1 - x0 + 1) * (y1 - y0 + 1));
  }
  // Een donker gezicht geeft per beeld een net iets andere uitkomst. Het gemiddelde van een paar tellen is een stuk zekerder (gemeten: afstand .45 los, .41 samen; de grens blijft .435).
  // l: [{ at, d }] van één gezicht dat ze volgt. Zit er ineens iemand anders, dan begint ze opnieuw
  const POOL = { every: 400, max: 12, ms: 20000, other: 0.45, sure: 5 };      // sure: vanaf zoveel beelden is het gemiddelde zo zeker dat ze er zelf van mag leren
  function mean(l) { const o = new Float32Array(l[0].d.length); for (const x of l) for (let i = 0; i < o.length; i++) o[i] += x.d[i] / l.length; return o; }
  function pool(l, d, now) {
    l = (l || []).filter(x => now - x.at < POOL.ms); if (l.length) { const m = mean(l); let s = 0; for (let i = 0; i < m.length; i++) s += (m[i] - d[i]) ** 2; if (Math.sqrt(s) > POOL.other) l = []; }
    const last = l[l.length - 1]; if (last && now - last.at < POOL.every) return [...l.slice(0, -1), { at: last.at, d }]; return [...l, { at: now, d }].slice(-POOL.max);
  }

  C.night = { CFG, MODES, luma, step, lut, histogram, enhance, LIFT, POOL, cells, shaded, mask, lightAt, pool, mean };
})(typeof globalThis !== "undefined" ? globalThis : self);
