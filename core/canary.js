// THE MACHINE // LEKDETECTOR (feature 76): de truc van echte geheime diensten. Iedereen krijgt dezelfde tekst, maar net anders geschreven.
// Duikt de tekst ergens op, dan verraadt de woordkeuze wie hem doorgaf, ook als hij is overgetypt of maar half is gelekt.
// Daarnaast zit er in elke kopie een onzichtbaar merk: dat werkt zolang er geknipt en geplakt wordt.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  // alleen paren die in elke zin passen: geen woorden met twee betekenissen, geen de/het- of a/an-verschil
  const pairs = t => t.split(";").map(p => p.split("|").map(s => s.split(" ")));
  const PAIRS_NL = pairs("misschien|wellicht;meteen|direct;ongeveer|circa;omdat|aangezien;heel|erg;bijvoorbeeld|bijv;alleen|enkel;starten|beginnen;nu|op dit moment;auto|wagen;krijgt|ontvangt;krijgen|ontvangen;laten zien|tonen;telefoon|mobiel;foto|afbeelding;snel|vlug;opnieuw|nog een keer;geen probleem|geen punt;kopen|aanschaffen;gebruiken|benutten;steeds|telkens;tegen niemand|aan niemand;hoi|hey;dank je|bedankt;daarna|vervolgens;van tevoren|vooraf;vanavond|deze avond;meenemen|meebrengen;sturen|verzenden;praten|spreken;tot straks|tot zo");
  const PAIRS_EN = pairs("maybe|perhaps;immediately|right away;because|since;to start|to begin;starts|begins;to buy|to purchase;to help|to assist;phone|telephone;photo|picture;do not|don't;cannot|can't;will not|won't;did not|didn't;does not|doesn't;is not|isn't;it is|it's;that is|that's;i am|i'm;i will|i'll;we will|we'll;we are|we're;you are|you're;again|once more;very important|really important;hi|hello;thanks|thank you;everybody|everyone;nobody|no one;meeting|get-together;finished|done;currently|right now;afterwards|after that");
  const NUM = ["", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf"], NUM_EN = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const norm = w => w.toLowerCase().replace(/[\u200b-\u200d\u2060\ufeff]/g, "").replace(/[\u2018\u2019]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const DUTCH = /\b(de|het|een|en|ik|je|niet|van|op|om|dat|zijn|met|voor|naar)\b/gi, ENGLISH = /\b(the|a|and|you|i|to|of|at|it|we|not|that|for|with|my)\b/gi, count = (t, r) => (t.match(r) || []).length;
  // tekst -> stukjes: gewone tekst, of een plek waar je kunt kiezen { a, b } (precies zoals het er staat, met hoofdletters)
  function template(text) {
    const tok = String(text).split(/(\s+)/), dutch = count(String(text), DUTCH) > count(String(text), ENGLISH), out = [];
    for (let i = 0; i < tok.length; i++) {
      if (i % 2) { out.push(tok[i]); continue; }
      let hit = null;
      for (const p of dutch ? PAIRS_NL : PAIRS_EN) for (const s of [0, 1]) { const f = p[s]; if ((!hit || f.length > hit.n) && f.every((w, j) => norm(tok[i + 2 * j] || "") === w && (j === f.length - 1 || !/[^\p{L}\p{N}]$/u.test(tok[i + 2 * j])))) hit = { n: f.length, alt: p[1 - s].join(" ") }; }
      const w = norm(tok[i]), row = /\d/.test(tok[i - 2] || "") || /\d/.test(tok[i + 2] || "");      // cijfers naast cijfers: een telefoonnummer, afblijven
      if (!hit && !row && /^\d{1,2}$/.test(w) && +w >= 1 && +w <= 12) hit = { n: 1, alt: (dutch ? NUM : NUM_EN)[+w] };
      if (!hit && !(dutch && w === "een")) { const n = (dutch ? NUM : NUM_EN).indexOf(w); if (n > 0) hit = { n: 1, alt: String(n) }; }
      if (!hit) { out.push(tok[i]); continue; }
      const raw = tok.slice(i, i + 2 * hit.n - 1).join(""), pre = raw.match(/^[^\p{L}\p{N}]*/u)[0], post = raw.match(/[^\p{L}\p{N}]*$/u)[0], mid = raw.slice(pre.length, raw.length - post.length);
      const alt = /^i\b/.test(hit.alt) && !dutch ? "I" + hit.alt.slice(1) : mid[0] !== mid[0].toLowerCase() ? hit.alt[0].toUpperCase() + hit.alt.slice(1) : hit.alt;
      out.push({ a: raw, b: pre + alt + post }); i += 2 * hit.n - 2;
    }
    return out;
  }
  const slots = t => t.filter(x => typeof x !== "string").length;
  // codes die zo ver mogelijk uit elkaar liggen
  function codes(n, k, rnd) {
    const out = [], r = rnd || Math.random;
    for (let i = 0; i < n; i++) { let best = null, bd = -1; for (let t = 0; t < 400; t++) { const c = Array.from({ length: k }, () => r() < .5 ? 0 : 1), d = out.length ? Math.min(...out.map(o => o.reduce((s, x, j) => s + (x !== c[j]), 0))) : k; if (d > bd) { bd = d; best = c; } } out.push(best); }
    return out;
  }
  // onzichtbaar merk: nummer 0-255 als acht tekens zonder breedte, een paar keer in de tekst
  const Z = ["\u200b", "\u200c"], END = "\u200d", mark = n => Array.from({ length: 8 }, (_, i) => Z[n >> (7 - i) & 1]).join("") + END;
  function unmark(t) { const m = String(t).match(/([\u200b\u200c]{8})\u200d/); return m ? [...m[1]].reduce((n, c) => n << 1 | (c === Z[1] ? 1 : 0), 0) : null; }
  function write(t, code, no) {
    let j = 0, words = 0; const txt = t.map(x => typeof x === "string" ? x : code[j++] ? x.b : x.a);
    if (no == null) return txt.join("");
    return txt.map(s => /\S/.test(s) && words++ % 12 === 0 ? s.replace(/^(\S)/, "$1" + mark(no)) : s).join("");
  }
  // legt de gelekte tekst langs het origineel en leest op elke keuzeplek welke versie er staat (null = ontbreekt)
  function readBits(t, leak) {
    const L = String(leak).split(/\s+/).map(norm).filter(Boolean).slice(0, 1500), T = [];
    for (const x of t) if (typeof x === "string") { const w = norm(x); if (w) T.push(w); } else T.push({ a: x.a.split(/\s+/).map(norm), b: x.b.split(/\s+/).map(norm) });
    const n = T.length, m = L.length, W = m + 1, dp = new Int32Array((n + 1) * W), fits = (s, j) => s.every((w, k) => L[j + k] === w);
    for (let i = n - 1; i >= 0; i--) for (let j = m; j >= 0; j--) {
      let v = Math.max(dp[(i + 1) * W + j], j < m ? dp[i * W + j + 1] : 0); const x = T[i];
      if (typeof x === "string") { if (j < m && L[j] === x) v = Math.max(v, dp[(i + 1) * W + j + 1] + 2); }
      else for (const s of [x.a, x.b]) if (fits(s, j)) v = Math.max(v, dp[(i + 1) * W + j + s.length] + 2);
      dp[i * W + j] = v;
    }
    const bits = []; let i = 0, j = 0, same = 0, words = 0;
    while (i < n) {
      const x = T[i], v = dp[i * W + j];
      if (typeof x === "string") { words++; if (j < m && L[j] === x && v === dp[(i + 1) * W + j + 1] + 2) { same++; i++; j++; } else if (v === dp[(i + 1) * W + j]) i++; else j++; }
      else { const s = [x.a, x.b].findIndex(s => fits(s, j) && v === dp[(i + 1) * W + j + s.length] + 2); if (s >= 0) { bits.push(s); j += (s ? x.b : x.a).length; i++; } else if (v === dp[(i + 1) * W + j]) { bits.push(null); i++; } else j++; }
    }
    return { bits, overlap: words ? same / words : 0, same };
  }
  // -> { match, marks, list: [{ name, p, agree, of }] } sterkste eerst. match = is dit wel deze tekst?
  function check(doc, leak) {
    const r = readBits(doc.t, leak), no = unmark(leak), seen = r.bits.filter(b => b != null).length;
    const list = doc.to.map((o, i) => { let l = 1, agree = 0; r.bits.forEach((b, j) => { if (b == null) return; const ok = b === o.code[j]; if (ok) agree++; l *= ok ? .95 : .05; }); if (no != null) l *= no === (doc.base + i) % 256 ? .999 : .0005; return { name: o.name, l, agree, of: seen }; });
    const sum = list.reduce((s, x) => s + x.l, 0) || 1;
    return { match: r.same >= 4 && (r.same >= 12 || r.overlap >= .3), marks: seen, hidden: no != null, list: list.map(x => ({ name: x.name, p: x.l / sum, agree: x.agree, of: x.of })).sort((a, b) => b.p - a.p) };
  }
  C.canary = { template, slots, codes, write, unmark, readBits, check };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
