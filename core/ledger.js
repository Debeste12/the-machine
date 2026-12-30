// THE MACHINE // ZEGEL (feature 63): een logboek waar niemand ongemerkt in kan knoeien.
// Van elke gebeurtenis wordt een vingerafdruk (SHA-256) bewaard, en elke vingerafdruk hangt aan de vorige: een ketting.
// Verandert of verdwijnt er later een regel, dan klopt de ketting niet meer en wijst /verify de plek aan.
// Eerlijk: wie ook de ketting zelf opnieuw uitrekent, valt pas door de mand als je het zegel (vier woorden) had opgeschreven.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const KEEP = 3000, D = 16;          // zoveel schakels, zoveel hex-tekens per vingerafdruk (64 bits)
  const K = new Uint32Array(64);
  (function () { let n = 0, c = 2; const frac = x => ((x - Math.floor(x)) * 4294967296) >>> 0; while (n < 64) { let p = true; for (let f = 2; f * f <= c; f++) if (c % f === 0) { p = false; break; } if (p) K[n++] = frac(Math.cbrt(c)); c++; } })();
  const utf8 = s => { const e = unescape(encodeURIComponent(s)), a = new Uint8Array(e.length); for (let i = 0; i < e.length; i++) a[i] = e.charCodeAt(i); return a; };
  function sha256(text) {
    const m = utf8(String(text)), L = m.length, n = ((L + 8) >> 6) + 1, b = new Uint8Array(n * 64), v = new DataView(b.buffer), w = new Uint32Array(64);
    b.set(m); b[L] = 0x80; v.setUint32(n * 64 - 8, Math.floor(L / 536870912)); v.setUint32(n * 64 - 4, (L << 3) >>> 0);
    let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const r = (x, k) => (x >>> k) | (x << (32 - k));
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = v.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
      let [a, c, d, e, f, q, s, t] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (t + (r(f, 6) ^ r(f, 11) ^ r(f, 25)) + ((f & q) ^ (~f & s)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
        t = s; s = q; q = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0;
      }
      h = [a, c, d, e, f, q, s, t].map((x, i) => (x + h[i]) | 0);
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }
  // vaste schrijfwijze: dezelfde gebeurtenis geeft altijd dezelfde vingerafdruk, ook na opslaan en laden
  const canon = e => JSON.stringify(Object.keys(e).filter(k => e[k] !== undefined).sort().map(k => [k, e[k]]));
  const digest = e => sha256(canon(e)).slice(0, D);
  const link = (prev, d) => sha256(prev + d).slice(0, D);

  // st = { start: vingerafdruk waar de ketting begint, since, d: [vingerafdruk], t: [tijd], head }
  const empty = now => ({ start: "0".repeat(D), since: now, cut: 0, d: [], t: [], head: "0".repeat(D) });
  function sanitize(raw, now) {
    return raw && Array.isArray(raw.d) && Array.isArray(raw.t) && raw.d.length === raw.t.length && typeof raw.head === "string" && typeof raw.start === "string"
      ? { start: raw.start, since: +raw.since || now, cut: +raw.cut || 0, d: raw.d.map(String), t: raw.t.map(Number), head: raw.head } : empty(now);
  }
  function put(st, d, ts) {
    st.d.push(d); st.t.push(ts); st.head = link(st.head, d);
    // begin van de ketting schuift op, het zegel blijft gelijk; cut = tot hier is niets meer te controleren
    while (st.d.length > KEEP) { const x = st.d.shift(), t = st.t.shift(); st.start = link(st.start, x); if (x[0] !== "-") st.cut = Math.max(st.cut || 0, t); }
    return st;
  }
  const add = (st, e) => put(st, digest(e), e.ts);
  // The Machine ruimt zelf oude regels op. Ook dat komt in de ketting ("-" + vingerafdruk), anders zou opruimen op knoeien lijken.
  const release = (st, e) => put(st, "-" + digest(e), e.ts);
  function verify(st, events) {
    let h = st.start;
    for (const d of st.d) h = link(h, d);
    const count = {}, forged = [], missing = [], own = st.d.map((d, i) => [d, st.t[i]]).filter(x => x[0][0] !== "-");
    own.forEach(([d]) => count[d] = (count[d] || 0) + 1);
    for (const d of st.d) if (d[0] === "-" && count[d.slice(1)]) count[d.slice(1)]--;
    const from = own.reduce((m, x) => Math.min(m, x[1]), Infinity);
    let checked = 0;
    for (const e of events) {
      if (e.ts < from || e.ts <= (st.cut || 0)) continue;          // van voor de ketting
      checked++;
      const d = digest(e);
      if (count[d]) count[d]--; else forged.push(e);
    }
    for (const [d, t] of own) if (count[d] > 0 && t > (st.cut || 0)) { count[d]--; missing.push(t); }
    return { ok: h === st.head && !forged.length && !missing.length, chain: h === st.head, checked, links: own.length, forged, missing };
  }
  // het zegel als vier woorden, om over te schrijven op papier
  const WORDS = ("ALPHA BRAVO CHARLIE DELTA ECHO FOXTROT GOLF HOTEL INDIA JULIET KILO LIMA MIKE NOVEMBER OSCAR PAPA QUEBEC ROMEO SIERRA TANGO UNIFORM VICTOR WHISKEY XRAY YANKEE ZULU " +
    "NORTH SOUTH EAST WEST BLACK WHITE GREEN AMBER SILVER COPPER IRON GLASS RIVER HARBOR BRIDGE TOWER SIGNAL MIRROR SHADOW WINTER SUMMER RAVEN FALCON BISHOP KNIGHT QUEEN ROOK PAWN LIBRARY SUBWAY PAYPHONE FERRY LANTERN ORACLE MORSE CIPHER VAULT ECLIPSE").split(" ").slice(0, 64);
  const seal = st => [0, 1, 2, 3].map(i => WORDS[parseInt(st.head.slice(i * 2, i * 2 + 2), 16) % 64]).join(" ");

  // stond dit zegel ooit op deze ketting? -> hoeveel schakels er sindsdien bijkwamen, of -1
  function contains(st, words) {
    const w = String(words).trim().toUpperCase().replace(/\s+/g, " ");
    let h = st.start, at = !/^0+$/.test(h) && seal({ head: h }) === w ? 0 : -1;   // een lege ketting heeft geen geldig zegel
    st.d.forEach((d, i) => { h = link(h, d); if (seal({ head: h }) === w) at = i + 1; });
    return at < 0 ? -1 : st.d.length - at;
  }
  C.ledger = { KEEP, WORDS, sha256, canon, digest, empty, sanitize, add, release, verify, seal, contains };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
