// THE MACHINE // ZIJ NEEMT CONTACT OP (feature 153): wanneer is iets belangrijk genoeg voor je telefoon, en wat zegt ze dan? Geen DOM, geen netwerk.
// - Zit je zelf aan het bureau, dan nooit. Wapen, sabotage en een weggehaald voorwerp: altijd, zodra je een minuut weg bent.
// - De rest pas na vijf minuten, hooguit één bericht per tien minuten (de rest gaat samen), en na drie keer IRRELEVANT op rij houdt ze erover op.
// opslag: { on, show, phone, vapid, wait: [nog te melden], log: [verstuurd], ans: { soort|plek: [[bericht, 1 of -1]] }, off: [soorten waar ze op verzoek over zwijgt], sent: { soort|plek: tijd }, last, wipe: wat op de telefoon staat van voor dit moment moet daar weg (/forget) }
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, MIN = 60000, HOT = MIN, CALM = 5 * MIN, GAP = 10 * MIN, SAME = 10 * MIN, OLD = 30 * MIN, KEEP = 40, WAIT = 20, ENOUGH = 3;
  const LOOK = 20000;                                               // een onbekende eerst even bekijken: wie net binnenkomt wordt soms pas na een paar tellen herkend
  const KINDS = { WEAPON: { always: 1 }, TAMPER: { always: 1 }, GUARD: { always: 1 }, TEST: { always: 1 }, STRANGER: {}, NUMBER: {}, WATCH: {}, LINE: { keep: 1 } };      // always: meteen melden; keep: gewoon op zijn beurt, maar nooit stil te zetten (haar nieuwe adres)
  const hm = t => { const d = new Date(t); return `${U.pad2(d.getHours())}:${U.pad2(d.getMinutes())}`; }, cam = t => String(t || "").replace(/^CAM_\d+_/, "").replace(/_/g, " ").trim() || "DESK", at = c => c === "DESK" ? "AT YOUR DESK" : `AT ${c}`;

  /* ---------- wat telt ---------- */
  const make = (kind, ts, where, o) => { const i = { kind, key: `${kind}|${where}`, ts, cam: where, nr: "", text: "", sub: "", ...o }; if (!i.pid) delete i.pid; return i; };      // pid: over wie het gaat, dan weet /forget het ook (core/erase.js)
  const seen = n => n == null ? "NOBODY I KNOW" : n === 0 ? "NEVER SEEN BEFORE" : n === 1 ? "SEEN ONCE BEFORE" : `SEEN ${n} TIMES BEFORE`;
  // gebeurtenis uit het logboek -> iets om te melden, of null. x: { name(pid), number(nr), seen(e): hoe vaak eerder gezien, null = weet ze niet }
  function item(e, x) {
    if (!e || !e.ts) return null; const c = cam(e.cam), p = String(e.text).split(" // "), who = e.pid && x.name(e.pid);
    if (e.cat === "WEAPON" && e.sev >= 3) return make("WEAPON", e.ts, c, { pid: e.pid, nr: U.ssnFor(e.pid || `x|${e.ts}`), text: `${/^[A-Z]{3,12}$/.test(p[p.length - 1]) ? p[p.length - 1] : "WEAPON"} ${at(c)}`, sub: who || "SOMEONE I DO NOT KNOW" });
    if (e.cat === "CAMERA" && e.kind === "TAMPER" && e.sev >= 3) return make("TAMPER", e.ts, c, { text: `CAMERA ${c} ${/OBSTRUCTED/.test(p[1]) ? "IS COVERED" : /FROZEN/.test(p[1]) ? "IS FROZEN" : "WAS MOVED"}`, sub: p.find(s => /^LAST SEEN:/.test(s)) || "NOBODY IN VIEW BEFORE THAT" });
    if (e.cat === "SUBJECT" && e.kind === "ARRIVAL" && !e.pid && /^UNKNOWN #/.test(e.text)) { const n = x.seen ? x.seen(e) : null; return make("STRANGER", e.ts, c, { no: +p[0].slice(9).split(" ")[0], tag: e.cam, nr: U.ssnFor(`${p[0]}|${U.dayKey(e.ts)}`), text: `UNKNOWN ${at(c)}`, sub: seen(n) }); }
    if (e.cat === "SUBJECT" && e.kind === "WATCH" && who) return make("WATCH", e.ts, c, { pid: e.pid, key: `WATCH|${e.pid}`, nr: U.ssnFor(e.pid), text: `${who} IS HERE`, sub: at(c) });
    if (e.cat === "NUMBER" && e.kind === "ISSUED") { const n = x.number && x.number(e.nr); return make("NUMBER", e.ts, c, { pid: e.pid, key: "NUMBER", nr: n ? n.ssn : p[1] || "", text: "A NEW NUMBER", sub: [who, n && n.role].filter(Boolean).join(" // ") }); }
    return null;
  }
  const gone = (tag, now) => make("TAMPER", now, cam(tag), { text: `CAMERA ${cam(tag)} IS GONE`, sub: "UNPLUGGED OR SWITCHED OFF" }), moved = (name, tag, who, now) => make("GUARD", now, cam(tag), { key: `GUARD|${name}`, text: `"${String(name).toUpperCase()}" WAS MOVED`, sub: who.length ? `NEARBY: ${who.join(", ")}` : "NOBODY IN VIEW" });
  const line = now => make("LINE", now, "DESK", { key: "LINE", text: "I AM WATCHING", sub: "TAP TO SEE WHAT I SEE" });

  /* ---------- wanneer ---------- */
  // was de ADMIN er zelf nog toen het gebeurde, of daarna? at = wanneer ze de ADMIN voor het laatst zag; ze kijkt niet elke tel, vandaar drie tellen speling
  const NEAR = 3000, knows = (i, at) => at >= i.ts - NEAR;
  const last3 = (d, k) => (d.ans[k] || []).slice(-ENOUGH), kind = k => k.split("|")[0], firm = k => { const x = KINDS[kind(k)] || {}; return !!(x.always || x.keep); }, mute = (d, k) => { const l = last3(d, k); return !firm(k) && (d.off.includes(kind(k)) || l.length === ENOUGH && l.every(a => a[1] < 0)); }, quiet = d => [...d.off, ...Object.keys(d.ans).filter(k => !d.off.includes(kind(k)) && mute(d, k))];
  function add(d, i, now) {
    const hot = KINDS[i.kind].always; if (!hot && mute(d, i.key)) return "quiet"; if (hot && now - (d.sent[i.key] || -SAME) < SAME) return "same";
    const w = d.wait.find(x => x.key === i.key); if (w) { w.n = (w.n || 1) + 1; return "same"; } d.wait.push({ ...i }); d.wait = d.wait.slice(-WAIT); return "ok";
  }
  const id = now => "m" + now.toString(36) + Math.random().toString(36).slice(2, 7), said = i => `${hm(i.ts)} ${i.text}${i.n > 1 ? ` (${i.n}X)` : ""}`;
  function send(d, m) { d.log.push(m); d.log = d.log.slice(-KEEP); return m; }
  // c: { now, desk: zit de ADMIN er nu, gone: sinds wanneer niet meer gezien } -> bericht dat nu weg mag, of null
  function step(d, c) {
    if (c.desk) { d.wait = []; return null; } d.wait = d.wait.filter(i => c.now - i.ts < OLD); if (d.wait.length > 1) d.wait = d.wait.filter(i => i.kind !== "LINE"); const away = c.now - c.gone, hot = d.wait.filter(i => KINDS[i.kind].always), l = hot.length ? d.wait : d.wait.filter(i => i.kind !== "STRANGER" || c.now - i.ts >= LOOK);
    if (!l.length || (hot.length ? away < HOT : away < CALM || c.now - (d.last || -GAP) < GAP)) return null;
    const main = hot[0] || (l.length === 1 ? l[0] : null), top = main || l[l.length - 1], rest = main ? l.filter(i => i !== main) : l, m = { id: id(c.now), ts: c.now, kind: main ? main.kind : "MORE", keys: l.map(i => i.key), cam: top.cam, nr: top.nr, urgent: !!hot.length, text: main ? main.text + (main.n > 1 ? ` (${main.n}X)` : "") : `${l.length} THINGS SINCE ${hm(l[0].ts)}`, sub: main ? main.sub : "", more: rest.map(said) }, pids = [...new Set(l.map(i => i.pid).filter(Boolean))]; if (pids.length) m.pids = pids;
    for (const i of hot) d.sent[i.key] = c.now; for (const k of Object.keys(d.sent)) if (c.now - d.sent[k] > SAME) delete d.sent[k]; d.wait = d.wait.filter(i => !l.includes(i)); d.last = c.now; return send(d, m);
  }
  const test = (d, now, i, n) => send(d, { id: id(now), ts: now, kind: "TEST", keys: [], cam: "DESK", nr: "", urgent: true, text: "CAN YOU HEAR ME?", sub: n > 1 ? `TEST ${i} OF ${n}` : "THIS IS A TEST", more: [], of: [i, n] });

  /* ---------- leren ---------- */
  // v: 1 = RELEVANT, -1 = IRRELEVANT -> { always, quiet: [waar ze nu over ophoudt], left: hoe vaak nog IRRELEVANT voor ze zwijgt }
  function learn(d, id, v) {
    const m = d.log.find(x => x.id === id); if (!m) return null; const was = new Set(quiet(d)); m.rel = v; const keys = m.keys.filter(k => !firm(k));
    for (const k of keys) { const l = d.ans[k] = d.ans[k] || [], o = l.find(a => a[0] === id); if (o) o[1] = v; else l.push([id, v]); d.ans[k] = l.slice(-5); if (v > 0) d.off = d.off.filter(o => o !== kind(k)); }
    const left = keys.map(k => { if (d.off.includes(kind(k))) return 0; const l = d.ans[k]; let n = 0; while (n < l.length && l[l.length - 1 - n][1] < 0) n++; return Math.max(0, ENOUGH - n); }); return { always: !keys.length, quiet: quiet(d).filter(k => !was.has(k)), left: left.length ? Math.min(...left) : 0 };
  }
  // "geen berichten meer over onbekenden": dan zwijgt ze over die hele soort, en ask haalt het weer weg (ook wat er per plek geleerd was)
  const hush = (d, k) => { if (KINDS[k] && !firm(k) && !d.off.includes(k)) d.off.push(k); };
  const ask = (d, k) => { d.off = d.off.filter(o => o !== kind(k)); for (const a of Object.keys(d.ans)) if (a === k || kind(a) === k) delete d.ans[a]; }, about = (k, name, nl) => { const [a, b] = k.split("|"), who = name && name(b); return a === "STRANGER" ? nl ? `ONBEKENDEN${!b ? "" : b === "DESK" ? " AAN JE BUREAU" : ` BIJ ${b}`}` : `UNKNOWN PEOPLE${b ? " " + at(b) : ""}` : a === "NUMBER" ? nl ? "NIEUWE NUMMERS" : "NEW NUMBERS" : a === "WATCH" ? nl ? `${who || "IEMAND"} DIE BINNENKOMT` : `${who || "SOMEONE"} COMING IN` : a === "LINE" ? nl ? "MIJN LIJN" : "MY LINE" : k; };

  /* ---------- bericht ---------- */
  // op het vergrendelscherm standaard alleen een nummer: wie er meekijkt ziet niets
  function lock(m, show) { if (m.kind === "TEST" || m.kind === "LINE") return { t: m.text, b: m.sub || "" }; return show ? { t: m.text, b: m.sub || (m.more || [])[0] || "" } : { t: "CAN YOU HEAR ME?", b: m.nr || "TAP TO OPEN" }; }
  const card = m => ({ id: m.id, ts: m.ts, kind: m.kind, cam: m.cam, nr: m.nr, text: m.text, sub: m.sub, more: (m.more || []).slice(0, 8).map(s => s.slice(0, 90)) });
  // o: { show, url: adres van nu, ack: eenmalige naam waarmee de telefoon zegt "aangekomen", code, now }. s = wanneer dit de deur uit ging: gaat een bericht later nog eens, dan is dát adres het nieuwste
  function payload(m, o) { const l = lock(m, o.show), p = { v: 1, t: l.t.slice(0, 90), b: l.b.slice(0, 90), u: o.url || "", s: o.now || m.ts, m: card(m) }; if (o.url) p.a = [`${o.url}/signal/up?id=${o.ack}`, `${o.code}.1.AAAA`]; while (new TextEncoder().encode(JSON.stringify(p)).length > 3400 && p.m.more.length) p.m.more.pop(); return JSON.stringify(p); }
  // raakte het antwoord van de berichtendienst zoek, dan weet ze niet wanneer het weg was
  const from = m => m.sent || m.ts;
  function state(m, nl) {
    const y = (e, n) => nl ? n : e, s = m.got ? Math.max(1, Math.round((m.got - from(m)) / 1000)) : 0, why = m.why ? " " + String(m.why).toUpperCase().slice(0, 40) : "";
    return (m.open ? y("OPENED", "GEOPEND") : m.got ? y(`ARRIVED IN ${s} S`, `AANGEKOMEN IN ${s} S`) : m.sent ? y("SENT, NOT SEEN BY YOUR PHONE YET", "VERSTUURD, NOG NIET OP JE TELEFOON") : m.st === undefined ? y("SENDING", "BEZIG MET VERSTUREN") : m.st === 0 ? m.again ? y("NO INTERNET, TRYING AGAIN", "GEEN INTERNET, IK PROBEER HET NOG EENS") : y("NOT SENT: NO INTERNET", "NIET VERSTUURD: GEEN INTERNET")
      : m.st === 404 || m.st === 410 ? y("REFUSED: YOUR PHONE NO LONGER WANTS MY MESSAGES", "GEWEIGERD: JE TELEFOON WIL GEEN BERICHTEN MEER") : m.st >= 500 ? y(`MESSAGE SERVICE DOWN (${m.st})`, `BERICHTENDIENST DOET HET NIET (${m.st})`) : y(`REFUSED (${m.st}${why})`, `GEWEIGERD (${m.st}${why})`)) + (m.rel ? m.rel > 0 ? " // RELEVANT" : " // IRRELEVANT" : "");
  }
  // de laatste proef -> { n, sent, got, open, mid: gewone wachttijd in tellen }
  function score(log) {
    let e = log.length - 1; while (e >= 0 && !(log[e].of && log[e].of[1] > 1)) e--; if (e < 0) return null; const n = log[e].of[1], l = []; for (let i = e; i >= 0 && log[i].of && log[i].of[1] === n && (!l.length || log[i].of[0] < l[0].of[0]); i--) l.unshift(log[i]);
    const t = l.filter(m => m.got).map(m => (m.got - from(m)) / 1000).sort((a, b) => a - b); return { n, sent: l.filter(m => m.sent).length, got: t.length, open: l.filter(m => m.open).length, mid: t.length ? Math.max(1, Math.round(t[t.length >> 1])) : null };
  }

  /* ---------- wat de telefoon mag zeggen ---------- */
  const obj = o => o && typeof o === "object" && !Array.isArray(o) ? o : {};
  const DO = ["look", "stop", "eye", "page", "bye", "ping", "type"], MID = /^m[a-z0-9]{1,24}$/, str = (s, n) => typeof s === "string" && s.length <= n;
  function read(m) {
    if (!m || typeof m !== "object" || Array.isArray(m)) return null; if (m.hi) return { hi: true, v: str(m.v, 60) ? m.v : "", pair: m.pair === true }; if (m.saved) return { saved: true };
    if (m.sub) { const s = { endpoint: m.sub.endpoint, p256dh: m.sub.p256dh, auth: m.sub.auth }; return C.push.valid(s) ? { sub: s } : null; } if (m.rtc) return str(m.rtc, 60000) && m.rtc.startsWith("v=0") ? { rtc: m.rtc, n: Number.isInteger(m.n) ? m.n : 0 } : null; if (m.open) return str(m.open, 25) && MID.test(m.open) ? { open: m.open } : null;
    if (m.say) { const s = obj(m.say), t = str(s.t, 300) ? s.t.trim() : ""; return t && str(s.id, 24) && /^[a-z0-9]+$/.test(s.id) ? { say: { id: s.id, t, m: str(s.m, 25) && MID.test(s.m) ? s.m : "" } } : null; }
    if (m.god !== undefined) return Number.isInteger(m.god) && m.god >= 0 && m.god < 1e8 ? { god: m.god } : null;      // God Mode: hoeveel milliseconden nog, 0 = stop
    if (m.see) { const s = obj(m.see), d = Number.isInteger(s.n) && s.n >= 0 && str(s.j, 260000) ? C.crypt.unb64(s.j) : null; return d && C.god.photo(d) ? { see: { n: s.n, c: !!s.c, d } } : null; }
    if (m.rate) return Array.isArray(m.rate) && str(m.rate[0], 25) && MID.test(m.rate[0]) && (m.rate[1] === 1 || m.rate[1] === -1) ? { rate: { id: m.rate[0], v: m.rate[1] } } : null;
    if (typeof m.do !== "string" || !DO.includes(m.do)) return null; if (m.do !== "look") return { do: m.do, cam: "" }; return str(m.cam, 40) && m.cam ? { do: "look", cam: m.cam } : null;
  }

  /* ---------- opslag ---------- */
  const arr = l => Array.isArray(l) ? l : [], good = i => i && typeof i === "object" && typeof i.ts === "number" && typeof i.text === "string", txt = l => arr(l).filter(s => typeof s === "string"), tidy = i => ({ ...i, sub: typeof i.sub === "string" ? i.sub : "", ...(i.more !== undefined && { more: txt(i.more) }), ...(i.keys !== undefined && { keys: txt(i.keys) }) });
  function clean(d) {
    d = obj(d); const p = obj(d.phone), v = obj(d.vapid), ans = {}; for (const [k, l] of Object.entries(obj(d.ans))) if (Array.isArray(l)) ans[k] = l.filter(a => Array.isArray(a) && (a[1] === 1 || a[1] === -1)).slice(-5);
    return { on: d.on === true, show: d.show === true, phone: typeof p.k === "string" && p.k.length === 44 ? p : null, vapid: typeof v.pub === "string" && v.jwk ? v : null, wait: arr(d.wait).filter(i => good(i) && KINDS[i.kind] && typeof i.key === "string").slice(-WAIT).map(tidy), log: arr(d.log).filter(m => good(m) && typeof m.id === "string" && Array.isArray(m.keys)).slice(-KEEP).map(tidy), ans, off: Object.keys(KINDS).filter(k => !firm(k) && arr(d.off).includes(k)), sent: obj(d.sent), last: +d.last || 0, wipe: +d.wipe || 0 };
  }
  C.contact = { KINDS, HOT, CALM, GAP, OLD, seen, item, gone, moved, line, knows, add, step, test, learn, quiet, hush, ask, about, lock, card, payload, state, score, read, clean, hm };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
