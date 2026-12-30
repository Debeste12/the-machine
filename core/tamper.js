// THE MACHINE // CORE: sabotage-melding. Geen DOM, werkt in de browser en in Node (tests).
// Per camera wordt een paar keer per seconde een piepklein grijs beeldje (64x48) bekeken en vergeleken met
// hoe het beeld er normaal uitziet (de referentie). Drie soorten sabotage:
// - OBSTRUCTED: lens afgedekt (hand, tape, doek). Beeld wordt ineens egaal: bijna geen randen meer, of pikzwart.
//   Verschil met schemer: schemer maakt het beeld donkerder maar de randen blijven (in verhouding) even scherp.
// - ALTERED:    camera weggedraaid, of er wordt iets (een foto) voor gehouden. Bijna alle vakjes van het beeld
//   lijken niet meer op de referentie. Iemand die gewoon voor de camera loopt, bedekt maar een deel.
// - FROZEN:     beeld staat stil: pixel voor pixel hetzelfde. Een echte camera heeft altijd een beetje ruis,
//   dus dit is een vastgelopen of nagespeelde stream.
// step() is een toestandsmachine met wachttijden, zodat één raar beeldje geen melding geeft.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};

  const W = 64, H = 48, GX = 4, GY = 3;      // meetbeeldje en het raster van vakjes voor ALTERED
  const CFG = {
    warm: 3000,        // zo lang (ms) na de start eerst kijken voordat er een referentie is (camera stelt belichting in)
    black: 8,          // gemiddelde helderheid (0-255) waaronder het beeld als afgedekt telt
    flat: 0.02,        // randen / helderheid waaronder het beeld egaal is (afgedekt), los van de referentie
    dropRel: 0.6,      // ... of: randen onder dit deel van de referentie én
    dropLuma: 0.5,     //     helderheid onder dit deel (hand voor de lens: donker én wazig; schemer of een lamp
                       //     uit maakt het beeld wel donker, maar de randen blijven in verhouding even sterk)
    cellFlat: 0.03,    // vakje zonder structuur (std / gemiddelde helderheid)
    cellMean: 0.25,    // zo veel mag de (relatieve) helderheid van een egaal vakje verschillen
    ncc: 0.45,         // correlatie waaronder een vakje met structuur "anders" is
    alter: 0.75,       // dit deel van de vakjes anders = beeld veranderd
    holdObstruct: 1200,// zo lang moet het afgedekt blijven voor een melding
    holdAlter: 3000,   // zo lang moet het beeld anders blijven (iemand die even langs de lens loopt telt niet)
    frozen: 8000,      // zo lang pixel voor pixel hetzelfde = stilstaand beeld
    holdOk: 1500,      // zo lang moet het weer normaal zijn voor VIEW RESTORED
    learn: 0.03,       // hoe snel de referentie meegroeit met langzame veranderingen (per meting, alleen als alles klopt)
    adopt: 10 * 60000, // na zo lang ALTERED wordt het nieuwe beeld de referentie (camera is bewust verplaatst)
  };
  const KINDS = ["OBSTRUCTED", "ALTERED", "FROZEN"];

  // RGBA (W x H) -> meetgegevens
  function frame(px, w = W, h = H) {
    const n = w * h, gray = new Float32Array(n);
    let sum = 0, hash = 2166136261;
    for (let i = 0, j = 0; j < n; i += 4, j++) {
      const v = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      gray[j] = v; sum += v;
      hash = Math.imul(hash ^ px[i], 16777619); hash = Math.imul(hash ^ px[i + 1], 16777619); hash = Math.imul(hash ^ px[i + 2], 16777619);
    }
    const luma = sum / n;
    // randen gemeten op een half zo groot beeldje (2x2 gemiddeld): cameraruis telt dan veel minder mee
    const w2 = w >> 1, h2 = h >> 1, half = new Float32Array(w2 * h2);
    for (let y = 0; y < h2 * 2; y++) for (let x = 0; x < w2 * 2; x++) half[(y >> 1) * w2 + (x >> 1)] += gray[y * w + x] / 4;
    let det = 0;
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
      const k = y * w2 + x;
      if (x + 1 < w2) det += Math.abs(half[k + 1] - half[k]);
      if (y + 1 < h2) det += Math.abs(half[k + w2] - half[k]);
    }
    const detail = det / (w2 * h2);
    return { gray, w, h, luma, detail, rel: detail / Math.max(luma, 16), hash: hash >>> 0 };
  }

  // welk deel van de vakjes lijkt niet meer op de referentie? (beide genormaliseerd op hun eigen helderheid,
  // zodat een lamp aan/uit of de belichting van de camera niets uitmaakt)
  function cellDiff(ref, cur, cfg = CFG) {
    const w = ref.w, h = ref.h, cw = w / GX | 0, ch = h / GY | 0;
    const gr = 1 / Math.max(ref.luma, 1), gc = 1 / Math.max(cur.luma, 1);
    let bad = 0;
    for (let cy = 0; cy < GY; cy++) for (let cx = 0; cx < GX; cx++) {
      let sr = 0, sc = 0, srr = 0, scc = 0, src = 0, n = 0;
      for (let y = cy * ch; y < (cy + 1) * ch; y++) for (let x = cx * cw; x < (cx + 1) * cw; x++) {
        const a = ref.gray[y * w + x] * gr, b = cur.gray[y * w + x] * gc;
        sr += a; sc += b; srr += a * a; scc += b * b; src += a * b; n++;
      }
      const mr = sr / n, mc = sc / n;
      const vr = Math.max(0, srr / n - mr * mr), vc = Math.max(0, scc / n - mc * mc), cov = src / n - mr * mc;
      const dr = Math.sqrt(vr), dc = Math.sqrt(vc);
      let diff;
      if (dr < cfg.cellFlat && dc < cfg.cellFlat) diff = Math.abs(mr - mc) > cfg.cellMean;          // twee egale vlakken: alleen helderheid
      else if (dr < cfg.cellFlat || dc < cfg.cellFlat) diff = Math.abs(dr - dc) > cfg.cellFlat * 1.5 || Math.abs(mr - mc) > cfg.cellMean;
      else diff = cov / (dr * dc) < cfg.ncc || Math.abs(mr - mc) > cfg.cellMean * 2;
      if (diff) bad++;
    }
    return bad / (GX * GY);
  }

  function obstructed(fr, st, cfg = CFG) {
    if (fr.luma < cfg.black) return true;
    if (fr.rel < cfg.flat) return true;
    return !!(st && st.ref && fr.rel < cfg.dropRel * st.ref.rel && fr.luma < cfg.dropLuma * st.ref.luma);
  }

  // referentie langzaam laten meegroeien
  function blend(ref, cur, a) {
    const gray = new Float32Array(ref.gray.length);
    for (let i = 0; i < gray.length; i++) gray[i] = ref.gray[i] + a * (cur.gray[i] - ref.gray[i]);
    return { gray, w: ref.w, h: ref.h, luma: ref.luma + a * (cur.luma - ref.luma), detail: ref.detail + a * (cur.detail - ref.detail),
             rel: ref.rel + a * (cur.rel - ref.rel) };
  }

  // st: toestand per camera (null = nieuw). fr: frame(). Geeft { st, ev } terug; ev is null of
  //   { type: "start", kind, at }            sabotage begint (at = wanneer het begon, voor de foto van vlak ervoor)
  //   { type: "end", kind, ms }              beeld weer normaal na ms
  //   { type: "adopt" }                      na lang ALTERED: nieuw beeld als referentie genomen
  function step(st, fr, now, cfg = CFG) {
    st = st ? { ...st } : { t0: now, ref: null, state: "OK", since: now, cand: null, candAt: 0, hash: null, sameAt: now, diff: 0 };
    // stilstaand: zelfde pixels als vorige keer
    if (fr.hash !== st.hash) { st.hash = fr.hash; st.sameAt = now; }
    const obs = obstructed(fr, st, cfg);
    const frozen = !obs && now - st.sameAt >= cfg.frozen;
    // nog geen referentie: wachten tot de camera stabiel is en het beeld niet afgedekt
    if (!st.ref) {
      if (now - st.t0 >= cfg.warm && !obs && now - st.sameAt < cfg.frozen) { st.ref = { gray: fr.gray.slice(), w: fr.w, h: fr.h, luma: fr.luma, detail: fr.detail, rel: fr.rel }; }
      else if (now - st.t0 >= cfg.warm && (obs || frozen)) { /* al bij de start afgedekt of stilstaand: wel melden */ }
      else return { st, ev: null };
    }
    st.diff = st.ref && !obs ? cellDiff(st.ref, fr, cfg) : st.diff;
    const want = obs ? "OBSTRUCTED" : frozen ? "FROZEN" : st.ref && st.diff >= cfg.alter ? "ALTERED" : "OK";
    let ev = null;
    if (want === st.state) st.cand = null;
    else {
      if (st.cand !== want) { st.cand = want; st.candAt = now; }
      const hold = want === "OK" ? cfg.holdOk : want === "OBSTRUCTED" ? cfg.holdObstruct : want === "ALTERED" ? cfg.holdAlter : 0;
      if (now - st.candAt >= hold) {
        const prev = st.state, began = want === "FROZEN" ? st.sameAt : st.candAt;
        if (want === "OK") ev = { type: "end", kind: prev, ms: now - st.since };
        else ev = { type: "start", kind: want, at: began, from: prev };
        st.state = want; st.since = want === "OK" ? now : began; st.cand = null;
      }
    }
    // zonder referentie (al afgedekt bij de start): eerste goede beeld wordt de referentie
    if (!st.ref && st.state === "OK" && !obs && !frozen) st.ref = { gray: fr.gray.slice(), w: fr.w, h: fr.h, luma: fr.luma, detail: fr.detail, rel: fr.rel };
    if (st.ref && st.state === "OK" && want === "OK" && !obs) st.ref = blend(st.ref, fr, cfg.learn);
    // camera bewust verplaatst: na lange tijd ALTERED het nieuwe beeld accepteren
    if (st.state === "ALTERED" && !ev && now - st.since >= cfg.adopt) { st = adopt(st, fr, now); ev = { type: "adopt" }; }
    return { st, ev };
  }

  // huidige beeld als nieuwe referentie (ook voor /tamper accept)
  function adopt(st, fr, now) {
    return { ...st, ref: { gray: fr.gray.slice(), w: fr.w, h: fr.h, luma: fr.luma, detail: fr.detail, rel: fr.rel }, state: "OK", since: now, cand: null, diff: 0 };
  }

  C.tamper = { W, H, CFG, KINDS, frame, cellDiff, obstructed, step, adopt };
})(typeof globalThis !== "undefined" ? globalThis : self);
