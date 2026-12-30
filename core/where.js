// THE MACHINE // WAAR IS MIJN ... (feature 117): dezelfde beeldscan die lichamen zoekt (YOLOX, COCO) herkent ook alledaagse spullen. Hier: uitlezen, onthouden, vragen begrijpen.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  // COCO-klasse -> naam, en hoe mensen het noemen (Engels en Nederlands)
  const ITEMS = {
    67: ["phone", "phone|mobile|cell ?phone|iphone|telefoon|mobiel|mobieltje|gsm"], 24: ["backpack", "backpack|bag|rugzak|rugtas|schooltas|tas"], 26: ["handbag", "handbag|purse|handtas|tasje"], 39: ["bottle", "bottle|water bottle|fles|flesje|bidon|waterfles"], 41: ["cup", "cup|mug|coffee|tea|kop|kopje|mok|beker|koffie|thee"], 65: ["remote", "remote|remote control|controller|afstandsbediening"],
    73: ["book", "book|notebook|boek|schrift|agenda"], 63: ["laptop", "laptop"], 25: ["umbrella", "umbrella|paraplu"], 28: ["suitcase", "suitcase|koffer"], 32: ["ball", "ball|football|bal|voetbal"], 76: ["scissors", "scissors|schaar"], 77: ["teddy bear", "teddy|teddy bear|knuffel|beer"],
  };
  // dingen die mensen vaak zoeken maar die dit model niet kent: eerlijk zeggen
  const CANNOT = /\b(keys?|sleutels?|sleutelbos|wallet|portemonnee|glasses|bril|earbuds|airpods|oortjes|headphones|koptelefoon|charger|oplader|pass|pasje|watch|horloge)\b/;
  // hoe zeker ze moet zijn: strenger bij wat het model snel in iets anders ziet
  const SURE = { 67: .45, 25: .7, 28: .65, 32: .65, 65: .55, 76: .65, 77: .7 }, sure = c => SURE[c] || .5;
  const over = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h / (a.w * a.h + b.w * b.h - w * h) : 0; };
  // ruwe uitkomst van het model -> [{ c, p, x, y, w, h }], plek in delen van het beeld. grid = [x, y, stap] per vakje, r = schaal van het beeld
  function decode(out, grid, r, vw, vh, min) {
    const l = [], K = Object.keys(ITEMS).map(Number); for (let i = 0, o = 0; o < out.length; i++, o += 85) { if (out[o + 4] < (min || .45)) continue; for (const c of K) { const p = out[o + 4] * out[o + 5 + c]; if (p < (min || sure(c))) continue; const s = grid[i * 3 + 2], w = Math.exp(out[o + 2]) * s / r, h = Math.exp(out[o + 3]) * s / r; l.push({ c, p, x: ((out[o] + grid[i * 3]) * s / r - w / 2) / vw, y: ((out[o + 1] + grid[i * 3 + 1]) * s / r - h / 2) / vh, w: w / vw, h: h / vh }); } }
    l.sort((a, b) => b.p - a.p); const keep = []; for (const d of l) if (keep.every(k => over(k, d) < (k.c === d.c ? .45 : .7))) keep.push(d); return keep;
  }
  const PLACES = 3, HITS = 3, WIN = 20000, HOUR = 3600000;
  const empty = () => ({ places: [], wait: [] });
  const near = (a, b) => over(a, b) > .3 || Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) < Math.max(.04, Math.min(a.w, a.h) * .6);
  // één scan van één camera verwerken. Pas na 3 keer op dezelfde plek telt het (één keer is vaak een vergissing).
  // -> plekken waarvan een nieuwe foto nodig is
  function see(m, cam, dets, now) {
    const need = []; m.wait = m.wait.filter(w => now - w.t < WIN);
    for (const d of dets) {
      const q = m.places.find(p => p.c === d.c && p.cam === cam && near(p, d)); if (q) { Object.assign(q, { x: d.x, y: d.y, w: d.w, h: d.h, t: now }); if (now - q.shot > HOUR) need.push(q); continue; }
      let w = m.wait.find(w => w.c === d.c && w.cam === cam && near(w, d)); if (!w) m.wait.push(w = { c: d.c, cam, n: 0 }); Object.assign(w, { x: d.x, y: d.y, w: d.w, h: d.h, t: now }); if (++w.n < HITS) continue;
      m.wait.splice(m.wait.indexOf(w), 1); const p = { c: d.c, cam, x: d.x, y: d.y, w: d.w, h: d.h, from: now, t: now, shot: 0 }; m.places.push(p); need.push(p); const same = m.places.filter(x => x.c === d.c).sort((a, b) => b.t - a.t); for (const x of same.slice(PLACES)) m.places.splice(m.places.indexOf(x), 1);
    }
    return need;
  }
  // nieuwste plek eerst
  const last = (m, c) => m.places.filter(p => p.c === c).sort((a, b) => b.t - a.t);
  const spot = p => { const x = p.x + p.w / 2, y = p.y + p.h / 2, v = y < .36 ? "TOP" : y > .64 ? "BOTTOM" : "", h = x < .36 ? "LEFT" : x > .64 ? "RIGHT" : ""; return v || h ? `${v} ${h}`.trim() : "MIDDLE"; };   // zoals het in de camera staat (niet gespiegeld), de foto laat het zien
  const known = t => { t = t.toLowerCase(); let b = null; for (const [c, [, w]] of Object.entries(ITEMS)) { const m = new RegExp(`\\b(?:${w})\\b`).exec(t); if (m && (!b || m[0].length > b[1])) b = [+c, m[0].length]; } return b ? b[0] : null; };
  // vraag in gewone taal -> { c } | { no: true } (kan ze niet zien) | null (gaat over iets anders)
  function ask(text) { const t = String(text).trim().toLowerCase(); if (!/^(where('?s| is| are| did i (put|leave)| have i put)|waar (is|ligt|liggen|staat|zijn|heb ik|had ik)|(have you|did you) seen? my|heb je mijn|find my|zoek mijn)\b/.test(t)) return null; if (CANNOT.test(t)) return { no: true }; const c = known(t); return c == null ? null : { c }; }
  C.where = { ITEMS, decode, empty, see, last, spot, known, ask, name: c => ITEMS[c][0].toUpperCase() };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
