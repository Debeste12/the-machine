// THE MACHINE // GOD MODE (feature 153): de camera van je telefoon kijkt mee, en op je telefoon staat wie er voor je staat en wat ze van diegene weet. Geen DOM, geen netwerk.
// - Hooguit een uur per keer. Ze herkent alleen wie jij hebt toegevoegd; een onbekende blijft UNKNOWN. Van wat de telefoon ziet wordt niets bewaard, ook niet wie ze herkende.
// - De telefoon stuurt steeds een klein beeld. Is een gezicht daarin te klein om te herkennen, dan vraagt ze alleen dat stukje scherp (want, region). Zo werkt het ook van een paar meter, zonder veel data.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {}, U = C.util;
  const HOUR = 60 * U.MIN, GONE = 2000, FAR = 8000, NEED = 90, ROOM = 4;                 // NEED: vanaf zoveel beeldpunten groot is een gezicht zonder extra beeld goed te herkennen. ROOM: zie region
  const RETRY = 400, SLOW = 3000, TRIES = 4, AGAIN = 4000;          // een onbekende: vier keer vlot vragen, daarna rustig. Een bekende: om de paar tellen kijken of het nog klopt

  /* ---------- gezichten volgen ---------- */
  // t = { b: plek (0..1), px: breedte in beeldpunten, at, who: persoon of null, last: laatste oordeel, no: hoe vaak achter elkaar niet, ask, n: hoe vaak scherp gevraagd }
  const open = () => ({ l: [], last: 0, gap: 0 }), mid = b => [b.x + b.w / 2, b.y + b.h / 2];
  // found: [{ b, px }] -> voor elk gezicht het gezicht van daarnet, of een nieuw. Dichtstbij eerst; te ver weg is een ander, zodat een naam nooit overspringt
  function track(s, found, now) {
    const keep = Math.max(GONE, Math.min(FAR, 2.5 * s.gap)); s.gap = s.last ? Math.min(FAR, now - s.last) : 0; s.last = now;      // op een trage laptop zit er meer tijd tussen twee beelden, dan onthoudt ze een gezicht wat langer
    s.l = s.l.filter(t => now - t.at < keep); const out = new Array(found.length).fill(null), used = new Set(), l = [];
    found.forEach((f, i) => { const [x, y] = mid(f.b); for (const t of s.l) { const [a, b] = mid(t.b), d = Math.hypot(a - x, b - y) / Math.max(f.b.w, f.b.h, .01); if (d < .9) l.push({ d, i, t }); } });
    for (const { i, t } of l.sort((a, b) => a.d - b.d)) if (!out[i] && !used.has(t)) { out[i] = t; used.add(t); }
    return found.map((f, i) => { const t = out[i] || { who: null, last: undefined, no: 0, ask: 0, n: 0 }; if (!out[i]) s.l.push(t); return Object.assign(t, { b: f.b, px: f.px, at: now }); });
  }
  // who: persoon volgens deze ene blik (null = niemand die ze kent). Zeker = meteen een naam, anders pas bij twee keer hetzelfde. Een naam verdwijnt of verandert nooit na één blik
  function vote(t, who, sure, now) { const same = t.last === who; t.last = who; t.ok = now; t.v = (t.v || 0) + 1; if (who === t.who) return t.who; if (same || sure && who && !t.who) t.who = who; return t.who; }
  // welk gezicht wil ze scherper zien? Een klein gezicht, en een groot gezicht waar ze nog niets van kon zeggen (t.v). Zonder naam eerst en het grootste eerst, daarna wie het langst niet is nagekeken
  function want(s, now) {
    const l = s.l.filter(t => now - t.at < 50 && (t.px < NEED || !t.v) && now - t.ask >= (t.who ? AGAIN : t.n < TRIES ? RETRY : SLOW) && !(t.who && now - (t.ok || 0) < AGAIN)).sort((a, b) => !!a.who - !!b.who || (a.who ? a.ask - b.ask : b.px - a.px)), t = l[0] || null;
    if (t) { t.ask = now; t.n++; } return t;
  }
  // hoe lang de telefoon wacht met het volgende beeld. l = gezichten in beeld, ms = hoe lang kijken duurt, idle = hoe lang al niemand. Kent ze iedereen, dan mag het rustiger: dat scheelt data
  const pace = (l, ms, idle) => Math.round(Math.min(2000, Math.max(idle > 3000 ? 700 : l.every(t => t.who || t.v >= TRIES) ? 300 : 120, ms * 1.2)));      // haar eigen camera's moeten ook nog bekeken worden
  // hoe groot bekijkt ze het beeld? Het model mist een gezicht dat groot in beeld is (heel dichtbij, selfiecamera) vaak, en ziet het wel als het beeld kleiner is (gemeten met echte foto's, 27 dec).
  // Dus ziet ze niemand, dan nog eens kleiner. miss = hoe vaak ze niemand zag. Een trage laptop kijkt één keer per beeld en blijft bij de maat die werkte
  const sizes = (miss, slow) => slow ? [[1, .6, .4][miss % 3]] : [1, miss % 2 ? .4 : .6], SHARP = [.5, 1];      // SHARP: voor het scherpe stukje. Met een ruime rand (.5) vond het model het gezicht alle 16 keer, ook scheef, donker, wazig en met iemand ernaast; zonder rand soms niet
  // dat stukje: vierkant in beeldpunten, vier keer zo groot als het gezicht (krapper vindt het model het gezicht vaak niet, gemeten met echte foto's), geschoven als het anders buiten het beeld valt. W, H = maat van het beeld
  function region(b, W, H) { const side = Math.min(W, H, ROOM * Math.max(b.w * W, b.h * H, 16)), w = side / W, h = side / H, [x, y] = mid(b), k = (v, m) => Math.round(Math.max(0, Math.min(1 - m, v - m / 2)) * 1e4) / 1e4, r = v => Math.floor(v * 1e4) / 1e4; return [k(x, w), k(y, h), r(w), r(h)]; }
  // welk gezicht in dat stukje (found, plek 0..1 in het stukje) is het gezicht b waar ze om vroeg? -1 = staat er niet bij. Iemand die ernaast staat mag er nooit voor doorgaan, en een vlekje dat veel kleiner of groter is ook niet
  function pick(b, reg, found) {
    const [x, y] = mid(b), size = Math.max(b.w / reg[2], b.h / reg[3]); let n = -1, best = 1;
    found.forEach((f, i) => { const [a, c] = mid(f), far = Math.hypot(a - (x - reg[0]) / reg[2], c - (y - reg[1]) / reg[3]) / size, k = Math.abs(Math.log(Math.max(f.w, f.h) / size)); if (far < .6 && k < .8 && far + k / 4 < best) { best = far + k / 4; n = i; } }); return n;
  }

  // staat b helemaal in dat stukje? Van iemand ernaast telt alleen een heel gezicht
  const inside = (b, r) => b.x >= r[0] && b.y >= r[1] && b.x + b.w <= r[0] + r[2] && b.y + b.h <= r[1] + r[3];

  /* ---------- wat ze vertelt ---------- */
  const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"], MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"], short = s => { s = String(s).replace(/\s+/g, " ").trim().toUpperCase(); return s.length > 90 ? s.slice(0, 87) + "..." : s; };
  const cam = t => String(t || "").replace(/^CAM_\d+_/, "").replace(/_/g, " ").trim() || "DESK";
  function when(t, now) { const d = new Date(t), at = `${U.pad2(d.getHours())}:${U.pad2(d.getMinutes())}`, n = Math.round((U.startOfDay(now) - U.startOfDay(t)) / U.DAY); return n <= 0 ? `TODAY ${at}` : n === 1 ? `YESTERDAY ${at}` : n < 7 ? `${DAYS[d.getDay()]} ${at}` : `${d.getDate()} ${MON[d.getMonth()]} ${at}`; }
  // o: { name, type, now, sightings van deze persoon, notes: [{ ts, text }], number: rol bij een lopend nummer, here: staat nu ook op deze camera van haar }
  function card(o) {
    if (o.type === "ADMIN") return { t: o.name, s: "THAT IS YOU", more: [], hot: false }; const l = o.sightings, last = l.reduce((m, s) => !m || s.e > m.e ? s : m, null), n = new Set(l.map(s => U.dayKey(s.s))).size;
    return { t: o.name, s: o.here ? `ALSO ON MY CAMERA NOW: ${o.here}` : last ? `LAST SEEN ${when(last.e, o.now)}, ${cam(last.cam)}` : "MY CAMERAS NEVER SAW THIS PERSON", more: [n ? `${o.type} // SEEN ON ${n} DAY${n === 1 ? "" : "S"}` : o.type, ...(o.number ? [`ACTIVE NUMBER: ${o.number}`] : []), ...o.notes.slice(-2).reverse().map(x => short(x.text))], hot: /THREAT/.test(o.type) };
  }
  // alles bij elkaar: cards op volgorde van grootte, un = aantal onbekenden
  function scene(cards, un) {
    const l = [...cards].sort((a, b) => b.hot - a.hot), a = l[0], u = `${un} UNKNOWN`; if (!a) return un ? { t: u, s: "NOBODY YOU ADDED", more: [], hot: false } : { t: "NOBODY IN VIEW", s: "POINT YOUR PHONE AT SOMEONE", more: [], hot: false };
    return { t: a.t, s: a.s, more: [...a.more, ...l.slice(1).map(c => `${c.t} // ${c.s}`), ...(un ? [u] : [])], hot: a.hot };
  }

  /* ---------- wat er over de lijn gaat ---------- */
  // rechtstreeks: één teken (1 = stukje scherp), het nummer, en dan de foto zelf. Over de tunnel staat hetzelfde in core/contact.js
  const pack = (n, c, d) => { const b = new Uint8Array(5 + d.length), v = new DataView(b.buffer); b[0] = c ? 1 : 0; v.setUint32(1, n); b.set(d, 5); return b; }, photo = d => d.length > 3 && d.length < 200000 && d[0] === 255 && d[1] === 216;
  function unpack(x) { if (!(x instanceof ArrayBuffer) || x.byteLength < 9) return null; const b = new Uint8Array(x), d = b.subarray(5); return b[0] < 2 && photo(d) ? { n: new DataView(x).getUint32(1), c: b[0] === 1, d } : null; }
  const until = (now, left) => Number.isFinite(left) && left > 0 ? now + Math.min(HOUR, left) : 0;
  C.god = { HOUR, NEED, open, track, vote, want, pace, sizes, SHARP, region, pick, inside, card, scene, when, pack, unpack, photo, until };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
