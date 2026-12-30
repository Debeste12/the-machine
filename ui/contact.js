// THE MACHINE // ZIJ NEEMT CONTACT OP (feature 153): gebeurt er iets dat telt terwijl jij weg bent, dan krijgt je telefoon een bericht. Eén tik en je kijkt live mee.
// - Aanzetten met de schakelaar CONTACT op START (F1); daar staan ook de QR-code, de testknop en wat ze stuurde. Alleen te zien als je alleen bent.
// - Geen app en geen account: de telefoon bewaart de pagina zelf (contact.html), en elk bericht brengt het adres van dat moment mee. Dat adres verandert bij elke start.
// - Alles is versleuteld met een sleutel die alleen op deze pc en op jouw telefoon staat. Wanneer ze stuurt en wat ze zegt: core/contact.js. Eén telefoon tegelijk.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, K = C.contact, N = UI.north, E = N.E, KEY = "machine.contact", MIN = 60000, TEN = 10 * MIN, HALF = 12 * 60 * MIN, HEAD = { "X-Machine": "1" };
  if (decoyActive) return;                                          // de nep-Machine weet van niets
  const db = K.clean(store.get(KEY, null)), save = () => store.set(KEY, db), y = (e, n) => lang === "nl" ? n : e, lines = new Map(), rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
  let deskAt = Date.now(), pairing = null, trial = null, fast = 0, sure = false, old = false, info = null, infoAt = 0, asked = 0;

  /* ---------- waar ben ik te bereiken ---------- */
  async function address(now) { if (!info || now || Date.now() - infoAt > 20000) try { info = await (await fetch("signal/info", { cache: "no-store" })).json(); infoAt = Date.now(); } catch {} return { code: info && info.code || "", url: info && info.tunnel || "" }; }

  // andere delen op dezelfde lijn: hello(l) = wat er mee moet als de telefoon zich voorstelt, hear(l, m) = wat de telefoon zei (ui/reply.js)
  const plugs = [], plug = p => plugs.push(p);

  /* ---------- wat er gebeurt ---------- */
  const isAdmin = id => (personById(id) || {}).type === "ADMIN", here = () => adminOnDesk() || [...UI.presentIds()].some(isAdmin);
  const look = { name: id => { const p = personById(id); return p ? pName(p) : null; }, number: nr => UI.S.numbers.list.find(n => n.seq === nr) };
  // net weggelopen telt nog twintig tellen als hier. Gaat er in die tijd iemand anders zitten, dan houdt ze dat even vast: komt de ADMIN niet meer in beeld, dan telt het mee
  let early = []; const lastSeen = () => sightings.reduce((m, s) => isAdmin(s.pid) ? Math.max(m, s.e) : m, 0);
  function note(i) { if (!i || !db.on || !db.phone || !db.phone.sub || simActive) return; if (here()) early = [...early, i].slice(-20); else if (K.add(db, i, Date.now()) === "ok") save(); }
  const tell = e => note(K.item(e, look)); UI.listeners.push(tell);
  UI.objectMoved = o => note(K.moved(o.name, o.cam, o.who, o.ts));                               // ui/guard.js
  const off0 = UI.feedOff; UI.feedOff = f => { off0(f); const at = Date.now(); if (!f.remote && terminalReady) setTimeout(() => { if (mode !== "STANDBY" && !feeds.some(x => camKey(x.tag) === camKey(f.tag))) note(K.gone(f.tag, at)); }, 15000); };      // even wachten: een stekker die hapert komt vaak vanzelf terug
  // was die onbekende gewoon iemand die ze even later herkende? Dan is er niets te melden
  const mistaken = i => { if (i.kind !== "STRANGER") return false; const u = UI.S.unknowns.slice().reverse().find(u => u.no === i.no); return !!u && u.e - u.s < 8000 && Date.now() - u.e > 4000 && sightings.some(s => camKey(s.cam) === camKey(i.tag) && s.s > i.ts - 5000 && s.s < i.ts + 20000); };
  // met /trace aan weet ze of ze dit gezicht vaker zag
  function before(i) { const s = subjects.find(s => s.unknownNo === i.no), t = s && s.trace && UI.trace.state().list.find(t => t.nr === s.trace); return t ? t.visits.length - 1 : null; }

  /* ---------- versturen ---------- */
  // going = onderweg: op een drukke laptop duurt versturen langer dan een tel, en dan mag hetzelfde bericht niet nog eens de deur uit
  const going = new Set(), out = async m => { if (going.has(m.id)) return; going.add(m.id); try { await push(m); } finally { going.delete(m.id); } };
  async function push(m) {
    if (!db.phone || !db.phone.sub) return; const a = await address(true), now = Date.now(), long = m.urgent && m.kind !== "TEST"; m.ack = m.ack || rnd(12); delete m.again; delete m.st; let st = 0, why = "";
    try { const r = await C.push.request(db.phone.sub, K.payload(m, { show: db.show, url: a.url, ack: m.ack, code: a.code, now }), db.vapid, now, { urgent: m.urgent }), x = await fetch("push/send", { method: "POST", headers: { ...HEAD, "Content-Type": "application/json" }, body: JSON.stringify(r) }), j = x.ok ? await x.json() : { status: 0 }; st = j.status; why = j.why || ""; } catch (e) { console.warn("contact", e); }
    if (!db.phone) return; m.st = st; if (why) m.why = why; if (st >= 200 && st < 300) { m.sent = Date.now(); db.phone.told = a.url; fast = m.sent + 30000; } else if (st === 404 || st === 410) db.phone.gone = true; else if (!m.got && (st === 0 || st === 429 || st >= 500) && now - m.ts < (long ? HALF : TEN)) m.again = now + (now - m.ts < TEN ? 30000 : 5 * MIN);        // geen internet of te druk: straks nog eens. Een wapen, sabotage of een bewaakt voorwerp blijft ze een halve dag proberen
    save(); if (m.kind !== "TEST") for (const l of lines.values()) if (l.me) give(l, m);      // een proef gaat alleen als melding, anders telt die ook mee als de meldingen het niet doen
  }
  // over de lijn krijgt je telefoon elk bericht één keer. Stelt hij zich voor, dan ook wat hij nog niet heeft: was hij uit, dan bewaart Apple niet alles
  const give = (l, m) => { if (l.had.has(m.id)) return; l.had.add(m.id); say(l, { m: K.card(m) }); }, missed = (l, now) => { for (const m of db.log) if (!m.got && !m.open && !going.has(m.id) && !/^(TEST|LINE)$/.test(m.kind) && now - m.ts < 2 * HALF) give(l, m); };
  setInterval(() => {
    if (!terminalReady) return; const now = Date.now(), desk = here(); if (desk) deskAt = now; for (const l of [...lines.values()]) if (now - l.last > 45000) shut(l); if (pairing && now > pairing.until) pairing = null;
    if (early.length) { const at = lastSeen(); early = early.filter(i => !K.knows(i, at)); if (!desk) for (const i of early.splice(0)) note(i); }
    if (db.on && db.phone && now - asked > MIN) { asked = now; address(true); } if (!db.on || !db.phone || !db.phone.sub || db.phone.gone) return; const n = db.wait.length; db.wait = db.wait.filter(i => !mistaken(i)); for (const i of db.wait) if (i.kind === "STRANGER") { const k = before(i); if (k != null) i.sub = K.seen(k); }
    // opnieuw gestart, dus een ander adres: dat hoort de telefoon als je even weg bent, anders kan die mij niet vinden
    if (!desk && info && info.tunnel && now - deskAt > K.CALM && info.tunnel !== db.phone.url && info.tunnel !== db.phone.told && !db.wait.some(i => i.kind === "LINE")) K.add(db, K.line(now), now);
    const m = K.step(db, { now, desk, gone: deskAt }); if (m) out(m); if (m || db.wait.length !== n) save();
    if (trial && now >= trial.next) { trial.i++; trial.next = now + MIN; out(K.test(db, now, trial.i, trial.n)); if (trial.i >= trial.n) trial = null; }
    // ben je zelf terug, dan hoeft wat nog niet weg was niet meer naar je telefoon. Een proefbericht wel: dat vraag je aan het bureau aan
    if (desk && db.log.some(m => m.again && m.kind !== "TEST")) { for (const m of db.log) if (m.kind !== "TEST") delete m.again; save(); }
    const late = db.log.find(m => m.again && !m.open && !m.got && now >= m.again && !going.has(m.id)); if (late) out(late);
  }, 1000);

  /* ---------- de lijn ---------- */
  // alles gaat via de tunnel, versleuteld (core/line.js). Alleen de kaders om gezichten gaan met het live beeld mee: die verouderen meteen
  // direct = liever rechtstreeks als die verbinding er is (God Mode, ui/god.js)
  function say(l, o, direct) { if (direct && l.chan && l.chan.readyState === "open") try { l.chan.send(JSON.stringify(o)); return; } catch {} return l.q = l.q.then(async () => { try { await fetch("signal/down?id=" + l.id, { method: "POST", headers: HEAD, body: await l.c.write(o) }); } catch {} }); }
  // closed = lijnen die netjes dicht zijn: komt er daarna nog iets binnen dat onderweg was, dan gaat zo'n lijn niet weer open
  const closed = new Set(); function shut(l, end) { lines.delete(l.id); if (end) { closed.add(l.id); if (closed.size > 60) closed.delete(closed.values().next().value); } if (l.pc) l.pc.close(); if (l.me) { db.phone && (db.phone.last = l.last || Date.now()); save(); } }
  // pas als de telefoon de nieuwe sleutel heeft telt de vorige telefoon niet meer. Dat blijkt uit { saved }, of uit het eerste bericht met die sleutel: raakt { saved } onderweg zoek, dan komt het toch goed
  function linked(k, now) { for (const x of [...lines.values()]) shut(x, true); db.phone = { k, at: now, last: now, url: info && info.tunnel || "" }; pairing = null; save(); }
  async function hear(id, text) {
    const own = probes.get(id); if (own) return own(); const mail = db.log.find(m => m.ack === id); if (mail) { if (!mail.got) { mail.got = Date.now(); delete mail.again; if (db.phone) db.phone.url = db.phone.told; save(); } return; }
    let l = lines.get(id), o = null; if (l) o = await l.c.read(text); else if (closed.has(id)) return;
    else for (const [k, me, fresh] of [...(db.phone ? [[db.phone.k, true]] : []), ...(pairing ? [...pairing.keys.map(k => [k, false]), ...pairing.given.map(k => [k, true, true])] : [])]) { const c = await C.line.open(k, id, "laptop"); o = await c.read(text); if (o) { if (fresh) linked(k, Date.now()); l = { id, c, me, cam: null, q: Promise.resolve(), chan: null, pc: null, last: 0, had: new Set() }; lines.set(id, l); break; } }
    if (o) await got(l, o);
  }
  const heard = (l, m) => { for (const p of plugs) if (p.hear) try { p.hear(l, m); } catch (e) { console.warn("contact", e); } };
  async function got(l, raw) {
    const m = K.read(raw), now = Date.now(); l.last = now; fast = now + 20000; if (!m) return;
    if (m.hi && !l.me) { if (!m.pair) return; if (!l.fresh) { l.fresh = C.line.fresh(); if (pairing) pairing.given.push(l.fresh); } if (!db.vapid) { db.vapid = await C.push.keys(); save(); } say(l, { pair: { k: l.fresh, vapid: db.vapid.pub, t: now, nl: lang === "nl" } }); return; }
    if (m.saved && l.fresh) return linked(l.fresh, now);
    if (!l.me || !db.phone) return; if (!m.hi && !l.cams && now - (l.again || 0) > 3000) { l.again = now; say(l, { again: 1 }); }      // hier net opnieuw gestart: de telefoon stelt zich nog een keer voor
    if (m.hi) { db.phone.last = now; db.phone.url = (await address()).url; save(); l.nl = lang === "nl"; say(l, Object.assign({ hi: 1, v: (await page()).v, nl: l.nl, cams: l.cams = cams(), wipe: db.wipe }, ...plugs.map(p => p.hello ? p.hello(l) : {}))); missed(l, now); }
    if (m.sub) { const first = !db.phone.sub, s = JSON.stringify(m.sub); if (first || db.phone.gone || JSON.stringify(db.phone.sub) !== s) { db.phone.sub = m.sub; delete db.phone.gone; save(); if (first) out(K.test(db, now, 1, 1)); } }
    if (m.open) { const x = db.log.find(x => x.id === m.open); if (x && !x.open) { x.open = now; x.got = x.got || now; save(); } }
    if (m.rtc) answer(l, m.rtc, m.n).catch(e => console.warn("contact", e));
    if (m.do === "look") { const f = feeds.find(f => f.tag === m.cam); if (f || m.cam === "@me") { l.cam = f ? f.tag : ""; track(l); } }      // @me = God Mode: de telefoon kijkt naar zijn eigen camera, dan hoeft hier niets heen
    if (m.do === "eye") { const f = feeds.find(f => f.tag === l.cam); say(l, { img: f ? still(f) : "", ov: f && live(f) ? boxes(f) : [], cam: l.cam }); }
    if (m.do === "page") say(l, { page: (await page()).text }); if (m.do === "ping") say(l, { p: 1 }); if (m.do === "bye") return shut(l, true);
    if (l.cams) heard(l, m);      // stelde de telefoon zich nog niet voor, dan stuurt die dit straks nog een keer (resend in contact.html)
  }
  // ophalen wat de telefoon zegt: rustig zolang er niets is, vlot als er een lijn open staat
  // één keer tegelijk, en gaat er met één bericht iets mis, dan komt de rest gewoon door (de server is ze dan al kwijt)
  let turn = Promise.resolve(); const probes = new Map(), fetchUps = async () => { const r = await fetch("signal/ups", { cache: "no-store", headers: HEAD }); old = r.status === 404; if (r.ok) for (const x of await r.json()) try { await hear(x.id, x.m); } catch (e) { console.warn("contact", e); } }, poll = () => turn = turn.catch(() => {}).then(fetchUps);
  (async () => { while (true) { await sleep(Date.now() < fast ? 350 : 2000); if (db.on && (db.phone || pairing)) try { await poll(); } catch {} } })();
  // kom ik van buiten echt binnen? Een leeg berichtje naar mijn eigen adres op internet, net als de telefoon stuurt als er een bericht is aangekomen, hoort hier weer uit te komen (ui/phonetest.js)
  async function reach() {
    const a = await address(true), o = { old: false, url: !!a.url, st: 0, ms: null }, id = rnd(12); let back = false; await poll().catch(() => {}); o.old = old; if (old || !a.url) return o; const t0 = Date.now(); probes.set(id, () => { back = true; });
    try { o.st = (await fetch(`${a.url}/signal/up?id=${id}`, { method: "POST", body: `${a.code}.1.AAAA`, signal: AbortSignal.timeout(15000) })).status; for (const end = Date.now() + 5000; o.st === 200 && !back && Date.now() < end; await sleep(50)) await poll(); } catch {} finally { probes.delete(id); }
    if (back) o.ms = Date.now() - t0; return o;
  }
  // de telefoonpagina zelf: is die daar ouder, dan vraagt de telefoon om deze
  let mine = null; async function page() { if (!mine) { const text = await (await fetch("contact.html", { cache: "no-store" })).text(); mine = { text, v: C.crypt.b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))) }; } return mine; }

  /* ---------- meekijken ---------- */
  const live = f => f.vid && f.vid.readyState >= 2 && f.vid.videoWidth, on = f => f === mainFeed ? tracks.filter(t => !t.ghost && t.detection && t.type).map(t => ({ box: t.detection.box, type: t.type, person: t.person })) : (fresh(f) ? f.hits : []).filter(h => h.box);
  const who = p => p ? pName(p) : null;
  function cams() { return feeds.filter(live).sort((a, b) => (b === deskFeed()) - (a === deskFeed())).map(f => { const l = on(f); return { t: f.tag, n: N.cam(f.tag), who: [...new Set(l.map(h => who(h.person)).filter(Boolean))].slice(0, 6), un: l.filter(h => !h.person).length }; }); }
  function boxes(f) { const w = f.vid.videoWidth, h = f.vid.videoHeight, r = v => Math.round(v * 1000) / 1000; return on(f).slice(0, 12).map(o => ({ x: r(o.box.x / w), y: r(o.box.y / h), w: r(o.box.width / w), h: r(o.box.height / h), c: (TYPES[o.type] || TYPES.IRRELEVANT).color, n: who(o.person) || "UNKNOWN" })); }
  const cv = document.createElement("canvas");
  function still(f) { if (!live(f)) return ""; const w = Math.min(640, f.vid.videoWidth); cv.width = w; cv.height = Math.round(w * f.vid.videoHeight / f.vid.videoWidth); cv.getContext("2d").drawImage(f.vid, 0, 0, w, cv.height); for (const q of [.55, .35, .2]) { const s = cv.toDataURL("image/jpeg", q); if (s.length < 90000) return s; } return ""; }
  function track(l) {
    const f = feeds.find(f => f.tag === l.cam), s = l.out; if (!s) return; const t = f && f.vid.srcObject && f.vid.srcObject.getVideoTracks()[0] || null; if (s.track === t) return; s.replaceTrack(t).then(() => { const p = s.getParameters(); if (!t || !p.encodings || !p.encodings.length) return; Object.assign(p.encodings[0], { maxBitrate: 1200000, scaleResolutionDownBy: Math.max(1, f.vid.videoWidth / 960) }); return s.setParameters(p); }).catch(e => console.warn("contact", e));      // niet te zwaar: de laptop rekent ook nog
  }
  // n = het nummer van de vraag: vraagt de telefoon het twee keer vlak na elkaar, dan weet hij welk antwoord waarbij hoort
  async function answer(l, sdp, n) {
    if (l.pc) l.pc.close(); const pc = l.pc = new RTCPeerConnection({ iceServers: ICE }); l.out = l.chan = null;
    pc.ondatachannel = e => { if (l.pc !== pc) return; l.chan = e.channel; l.chan.binaryType = "arraybuffer"; l.chan.onmessage = m => { const s = C.god.unpack(m.data); if (!s || !l.me || !l.cams || !lines.has(l.id)) return; l.last = Date.now(); heard(l, { see: s, fast: true }); }; };      // rechtstreeks komen alleen de beelden van God Mode
    await pc.setRemoteDescription({ type: "offer", sdp }); const t = pc.getTransceivers().find(t => t.receiver.track.kind === "video"); if (t) { t.direction = "sendonly"; l.out = t.sender; track(l); }
    await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc); if (l.pc === pc) say(l, { rtc: pc.localDescription.sdp, n });
  }
  setInterval(() => { for (const l of lines.values()) { if (!l.me || !l.chan || l.chan.readyState !== "open" || l.chan.bufferedAmount > 60000) continue; const f = feeds.find(f => f.tag === l.cam); if (f && live(f)) { const b = boxes(f), k = JSON.stringify(b), now = Date.now(); if (k !== l.ov || now - l.ovAt > 1500) { l.ov = k; l.ovAt = now; try { l.chan.send(JSON.stringify({ ov: b, cam: l.cam })); } catch {} } track(l); } } }, 250);
  setInterval(() => { for (const l of lines.values()) { if (!l.me || !l.cams) continue; if (l.nl !== (lang === "nl")) { l.nl = !l.nl; say(l, { again: 1 }); } const c = cams(); if (JSON.stringify(c) === JSON.stringify(l.cams)) continue; l.cams = c; say(l, { cams: c }); } }, 1500);      // met /lang praat ze ineens anders: dan stelt de telefoon zich nog een keer voor, en hoort hij hoe

  /* ---------- koppelen ---------- */
  // één tegelijk: op een trage laptop duurt het maken even, en van twee door elkaar geldt de code die je net scande dan ineens niet meer
  let making = null; const code = () => making = making || make().finally(() => { making = null; });
  async function make() {
    const a = await address(true); if (!a.url) { pairing = null; return; } const h = rnd(24), c = C.line.code(), link = `${a.url}/contact.html${lang === "nl" ? "?nl" : ""}#${h}.${a.code}`, q = document.createElement("canvas"); UI.qr.draw(q, link);
    const p = { until: 0, link, typed: `${a.code} ${c.slice(0, 5)} ${c.slice(5)}`, img: q.toDataURL("image/png"), keys: [await C.line.fromLink(h), await C.line.fromCode(c)], given: [] }; if (!db.on) return; pairing = p; fast = p.until = Date.now() + TEN;
  }
  const test = () => { const m = K.test(db, Date.now(), 1, 1); out(m); return m; }, ten = v => { if (v !== undefined) trial = v ? { i: 0, n: 10, next: 0 } : null; return trial; };
  async function set(v) { db.on = v; sure = false; trial = null; if (!v) { for (const l of [...lines.values()]) shut(l); pairing = null; db.wait = []; early = []; } save(); if (v && !db.phone) await code(); }

  /* ---------- de pagina op START (F1) ---------- */
  const btn = (a, t, x = "") => `<button class="ctB${x}" data-ui="sub" data-a="${a}">${t}</button>`, when = t => `${N.day(t)} ${N.hm(t)}`.replace(/^TODAY /, "");
  // de bestanden zijn nieuwer dan het programma dat nog draait: dat kent mijn telefoonlijn niet
  const oldHtml = () => `<div class="no">${y("I WAS UPDATED. CLOSE ME AND START ME AGAIN WITH start.bat, THEN I CAN REACH YOUR PHONE.", "IK BEN BIJGEWERKT. SLUIT ME AF EN START ME OPNIEUW MET start.bat, DAN KAN IK JE TELEFOON BEREIKEN.")}</div>`;
  function linkHtml() {
    if (old) return oldHtml(); if (!pairing) return `<div class="no">${info && !info.tunnel ? y("I HAVE NO ADDRESS ON THE INTERNET. START ME WITH start.bat AND TRY AGAIN.", "IK HEB GEEN ADRES OP INTERNET. START ME MET start.bat EN PROBEER HET OPNIEUW.") : y("THIS CODE NO LONGER WORKS.", "DEZE CODE WERKT NIET MEER.")}</div>${btn("code", y("SHOW A CODE", "TOON EEN CODE"))}`;
    return `<div class="ctQ"><img src="${pairing.img}" alt="QR"><ol><li>${y("SCAN THIS WITH THE CAMERA OF YOUR PHONE", "SCAN DIT MET DE CAMERA VAN JE TELEFOON")}</li><li>${y("ON AN IPHONE: TAP SHARE, THEN ADD TO HOME SCREEN", "OP EEN IPHONE: TIK OP DEEL EN DAN OP ZET OP BEGINSCHERM")}</li><li>${y("OPEN THE NEW ICON AND ALLOW MESSAGES", "OPEN HET NIEUWE ICOON EN STA MELDINGEN TOE")}</li></ol></div><div class="no">${y(`WORKS ONCE, UNTIL ${N.hm(pairing.until)}. DOES THE ICON ASK FOR A CODE? TYPE`, `WERKT ÉÉN KEER, TOT ${N.hm(pairing.until)}. VRAAGT HET ICOON OM EEN CODE? TYP`)} <b>${pairing.typed}</b></div>`;
  }
  function phoneHtml() {
    const p = db.phone, open = [...lines.values()].some(l => l.me), s = K.score(db.log), q = K.quiet(db), l = db.log.slice(-8).reverse();
    return `${old && !pairing ? oldHtml() : ""}<div class="ctS">${p.gone ? y("YOUR PHONE NO LONGER WANTS MY MESSAGES. OPEN THE ICON AND ALLOW THEM AGAIN.", "JE TELEFOON WIL GEEN BERICHTEN MEER. OPEN HET ICOON EN STA ZE OPNIEUW TOE.") : !p.sub ? y("YOUR PHONE IS LINKED. NOW TAP ALLOW MESSAGES ON IT.", "JE TELEFOON IS GEKOPPELD. TIK DAAR NU OP MELDINGEN TOESTAAN.") : y("YOUR PHONE IS READY", "JE TELEFOON IS KLAAR")} <span>${UI.god && UI.god.left() ? y(`GOD MODE, ${Math.ceil(UI.god.left() / MIN)} MIN LEFT`, `GOD MODE, NOG ${Math.ceil(UI.god.left() / MIN)} MIN`) : open ? y("WATCHING ALONG NOW", "KIJKT NU MEE") : p.last ? `${y("LAST SEEN", "LAATST GEZIEN")} ${when(p.last)}` : ""}</span></div>
      ${p.sub ? `<div class="ctR">${btn("test", y("SEND A TEST", "STUUR EEN TEST"))}${trial ? btn("stop", y(`STOP THE TRIAL (${trial.i} OF ${trial.n})`, `STOP DE PROEF (${trial.i} VAN ${trial.n})`)) : btn("trial", y("TRIAL: 10 MESSAGES IN 10 MINUTES", "PROEF: 10 BERICHTEN IN 10 MINUTEN"))}${btn("walk", y("TEST EVERYTHING STEP BY STEP", "TEST ALLES STAP VOOR STAP"))}</div>${s ? `<div class="no">${y(`LAST TRIAL: ${s.got} OF ${s.n} ARRIVED, ${s.open} OPENED`, `LAATSTE PROEF: ${s.got} VAN ${s.n} AANGEKOMEN, ${s.open} GEOPEND`)}${s.mid != null ? y(`, USUALLY WITHIN ${s.mid} S`, `, MEESTAL BINNEN ${s.mid} S`) : ""}</div>` : ""}` : ""}
      <h3>${y("WHAT THE LOCK SCREEN SHOWS", "WAT HET VERGRENDELSCHERM LAAT ZIEN")}</h3><div class="ctR">${btn("num", y("ONLY A NUMBER", "ALLEEN EEN NUMMER"), db.show ? "" : " on")}${btn("who", y("WHO AND WHERE", "WIE EN WAAR"), db.show ? " on" : "")}</div>
      <h3>${y("WHEN", "WANNEER")}</h3><div class="no">${y("WEAPON, CAMERA COVERED OR GONE, GUARDED OBJECT MOVED: ALWAYS WHEN YOU ARE AWAY.<br>SOMEONE I DO NOT KNOW, OR A NEW NUMBER: AT MOST ONE MESSAGE EVERY TEN MINUTES.<br>SOMEONE I KNOW: ONLY IF YOU ASK (warn me when kade is here).<br>YOU ARE HERE: NEVER.", "WAPEN, CAMERA AFGEDEKT OF WEG, BEWAAKT VOORWERP VERPLAATST: ALTIJD ALS JE WEG BENT.<br>IEMAND DIE IK NIET KEN, OF EEN NIEUW NUMMER: HOOGUIT ÉÉN BERICHT PER TIEN MINUTEN.<br>IEMAND DIE IK KEN: ALLEEN ALS JE HET VRAAGT (waarschuw me als kade er is).<br>JIJ BENT ER ZELF: NOOIT.")}</div>
      <h3>${y("TYPE BACK", "TERUGTYPEN")}</h3><div class="no">${y("ASK WHAT YOU WANT TO KNOW: who is there?<br>YOUR TEXT, BIG ON THIS SCREEN: say I AM ALMOST THERE<br>A MESSAGE WHEN SOMEBODY COMES IN: warn me when kade is here<br>TOO MANY MESSAGES: no more messages about strangers<br>COMMANDS ONLY WORK HERE, NEVER FROM YOUR PHONE.", "VRAAG WAT JE WILT WETEN: wie is er?<br>JOUW TEKST, GROOT OP DIT SCHERM: zeg IK BEN ER ZO<br>EEN BERICHT ALS IEMAND BINNENKOMT: waarschuw me als kade er is<br>TE VEEL BERICHTEN: geen berichten meer over onbekenden<br>COMMANDO'S WERKEN ALLEEN HIER, NOOIT VANAF JE TELEFOON.")}</div>
      <h3>GOD MODE</h3><div class="no">${y("TAP GOD MODE ON YOUR PHONE AND POINT IT AT SOMEONE: I SAY WHO IT IS AND WHAT I KNOW.<br>AT MOST ONE HOUR AT A TIME. I ONLY RECOGNIZE PEOPLE YOU ADDED.<br>NOTHING YOUR PHONE SEES IS KEPT.", "TIK OP JE TELEFOON OP GOD MODE EN RICHT HEM OP IEMAND: IK ZEG WIE HET IS EN WAT IK WEET.<br>HOOGUIT EEN UUR PER KEER. IK HERKEN ALLEEN WIE JIJ HEBT TOEGEVOEGD.<br>VAN WAT JE TELEFOON ZIET WORDT NIETS BEWAARD.")}</div>
      ${q.length ? `<h3>${y("I KEEP QUIET ABOUT", "HIEROVER ZWIJG IK")}</h3>${q.map(k => `<div class="run"><span>${E(K.about(k, look.name, lang === "nl"))}</span><button data-ui="sub" data-a="ask" data-k="${E(k)}">${y("TELL ME AGAIN", "WEER MELDEN")}</button></div>`).join("")}` : ""}
      ${l.length ? `<h3>${y("LAST MESSAGES", "LAATSTE BERICHTEN")}</h3>${l.map(m => `<div class="ctM"><span>${when(m.ts)}</span><b>${E(m.text)}</b><i>${E(K.state(m, lang === "nl"))}</i></div>`).join("")}` : ""}
      ${pairing ? `<h3>${y("ANOTHER PHONE", "EEN ANDERE TELEFOON")}</h3>${linkHtml()}` : `<div class="ctR ctE">${btn("code", y("LINK ANOTHER PHONE", "ANDERE TELEFOON KOPPELEN"))}${btn("cut", sure ? y("SURE? CLICK AGAIN", "ZEKER? KLIK NOG EENS") : y("UNLINK THIS PHONE", "DEZE TELEFOON ONTKOPPELEN"))}</div>`}`;
  }
  UI.subs = UI.subs || {}; UI.subs.CONTACT = {
    cmd: "/contact", link: () => db.phone ? y("MESSAGES AND SETTINGS", "BERICHTEN EN INSTELLINGEN") : y("LINK YOUR PHONE", "KOPPEL JE TELEFOON"), title: () => y("CONTACT ON MY PHONE", "CONTACT OP MIJN TELEFOON"), hold: () => !!pairing,
    html: () => !db.on ? `<div class="no">${y("SWITCHED OFF", "STAAT UIT")}</div>${btn("on", y("SWITCH ON", "AANZETTEN"))}` : `${db.phone ? "" : `<div class="no">${y("IF SOMETHING HAPPENS WHILE YOU ARE AWAY I SEND YOUR PHONE A MESSAGE. ONE TAP AND YOU WATCH ALONG. FREE, WITHOUT AN APP OR AN ACCOUNT. MESSAGES TRAVEL ENCRYPTED THROUGH APPLE (ANDROID: GOOGLE): ONLY YOUR PHONE CAN READ THEM.", "GEBEURT ER IETS TERWIJL JE WEG BENT, DAN STUUR IK JE TELEFOON EEN BERICHT. ÉÉN TIK EN JE KIJKT MEE. GRATIS, ZONDER APP OF ACCOUNT. BERICHTEN GAAN VERSLEUTELD VIA APPLE (ANDROID: GOOGLE): ALLEEN JOUW TELEFOON KAN ZE LEZEN.")}</div>`}${db.phone ? phoneHtml() : linkHtml()}`,
    async click(b) {
      const a = b.dataset.a; if (a !== "cut") sure = false;
      if (a === "on") await set(true); if (a === "code") await code(); if (a === "test") test(); if (a === "trial") ten(true); if (a === "stop") ten(false); if (a === "walk") { closeConsole(); UI.fieldtest.phone(); } if (a === "num" || a === "who") { db.show = a === "who"; save(); } if (a === "ask") { K.ask(db, b.dataset.k); save(); }
      if (a === "cut") { if (!sure) sure = true; else { sure = false; for (const l of [...lines.values()]) shut(l); db.phone = null; db.wait = []; save(); await code(); } }
    },
  };
  N.spy("/contact", "message on your phone when something happens while you are away", async args => {
    const a = (args[0] || "").toLowerCase(), v = /^(on|aan)$/.test(a) ? true : /^(off|uit)$/.test(a) ? false : null; if (a && v === null) { print("USAGE: /contact   /contact on | off", "warn"); return; } if (!N.nobodyElse()) { print(y("ONLY WHEN YOU ARE ALONE", "ALLEEN ALS JE ALLEEN BENT"), "err"); return; }
    if (v !== null) { await set(v); print(v ? y("CONTACT ON // I MESSAGE YOUR PHONE WHEN SOMETHING HAPPENS", "CONTACT AAN // IK STUUR JE TELEFOON EEN BERICHT ALS ER IETS GEBEURT") : y("CONTACT OFF", "CONTACT UIT"), "ok"); } if (v === null || v && !db.phone) UI.panel.page("CONTACT");
  });
  UI.contact = { on: () => db.on, db: () => db, save, lines: () => lines, pairing: () => pairing, plug, say, tell, cams, still, away: () => deskAt, start: () => set(true), code, linkHtml, reach, test, trial: ten, holds: kind => [...early, ...db.wait].some(i => i.kind === kind) };
})();
