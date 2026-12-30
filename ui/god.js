// THE MACHINE // GOD MODE (feature 153), de laptopkant: ze bekijkt wat je telefoon ziet en stuurt terug wie er staat en wat ze van diegene weet. Rekenwerk: core/god.js.
// - Dit beeld komt expres NIET bij de camera's. Dan kan geen enkel ander onderdeel er iets van bewaren: geen waarneming, geen onbekende, geen foto, niets in het logboek.
// - Hooguit een uur, en alleen zolang de lijn met jouw telefoon open is. Op de laptop zie je er niets van, behalve op de pagina CONTACT (F1).
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, G = C.god, FRESH = 10000; if (!UI.contact) return;      // de nep-Machine weet van niets
  const opts = n => new faceapi.SsdMobilenetv1Options({ minConfidence: n, maxResults: 20 }), WHOLE = opts(.5), PIECE = opts(.25), N = C.night, cv = document.createElement("canvas"), sm = document.createElement("canvas"), sl = document.createElement("canvas"), eye = {}; let on = null, up = null;      // { l: de lijn, until, s: gezichten, ask: welk gezicht (t) wil ze scherp en welk stukje (r) is dat, ms: hoe lang kijken duurt, one: en één keer, miss: hoe vaak niemand, shot: laatste beeld, sc: wat ze zei, chat: vragen en antwoorden van nu, alleen in het geheugen }
  const left = l => on && (!l || on.l.id === l.id) ? Math.max(0, on.until - Date.now()) : 0;
  function set(l, ms) { const until = G.until(Date.now(), ms), chat = on && on.l.id === l.id ? on.chat : []; on = until ? { l, until, chat, s: G.open(), ask: null, ms: 100, one: 100, miss: 0, busy: false, next: null, idle: 0, cards: new Map() } : null; UI.contact.say(l, { god: { left: left(l) } }); }

  /* ---------- kijken ---------- */
  // een donker beeld wordt opgehelderd, net als bij haar eigen camera's (ui/night.js): bij weinig licht scoort het model dan .95 in plaats van .5 (gemeten met echte foto's)
  // up: staat er iemand in het tegenlicht, dan is dit de kopie met opgehelderde donkere plekken waarin ze zoekt; herkennen doet ze in cv
  async function draw(d) {
    const p = await createImageBitmap(new Blob([d], { type: "image/jpeg" })), g = cv.getContext("2d", { willReadFrequently: true });
    try { if (p.width > 2000 || p.height > 2000) throw new Error("beeld te groot"); cv.width = p.width; cv.height = p.height; g.drawImage(p, 0, 0); } finally { p.close(); }
    up = null; if (UI.nightMode() === "off") return; const q = g.getImageData(0, 0, cv.width, cv.height); if (N.luma(q.data) < N.CFG.on) { N.enhance(q.data); g.putImageData(q, 0, 0); } else up = UI.nightPhoto(cv, eye);
  }
  // dezelfde regels als bij haar eigen camera's (classify). Een naam pas als ze zeker is of hem twee keer ziet (core/god.js)
  // piece: in een stukje scherp zegt de score van het model niets over hoe goed ze iemand herkent (gemeten: score .31, en toch een afstand van .14). Dan telt alleen hoe groot en hoe schuin het gezicht is
  function judge(t, r, now, piece) {
    const p = t.who && personById(t.who) || null, i = faceInfo(r), s = r.detection.box; if (piece) { i.badShot = Math.min(s.width, s.height) < MIN_FACE_PX; i.lowQuality = i.badShot || i.yaw >= MAX_YAW; }
    const f = { descriptor: r.descriptor, expressions: NEUTRAL, ...i, cam: "PHONE", person: p, type: p ? p.type : undefined }; f.descriptor = UI.nightSteady(t, r, i.lowQuality); classify(f); if (f.lowQuality) return;
    G.vote(t, f.person ? f.person.id : null, !!f.person && f.dist < matchLimit(f.person, "PHONE") - .06, now); t.tie = f.unsure || "";
  }
  function card(p) {
    const old = on.cards.get(p.id), now = Date.now(); if (old && now - old.at < 5000) return old.c; const nr = HOOK("numberOf", p.id), at = UI.contact.cams().find(c => c.who.includes(pName(p)));
    const c = G.card({ name: pName(p), type: p.type, now, sightings: sightings.filter(s => s.pid === p.id), notes: (memory[p.id] || {}).notes || [], number: nr && nr.role, here: at ? at.n : "" }); on.cards.set(p.id, { at: now, c }); return c;
  }
  // de gezichten in dit beeld: [{ r, b: plek 0..1, px: hoe groot }]. Kleiner kijken (k) = een grijze rand eromheen, zo blijft het gezicht zelf even scherp (core/god.js, sizes)
  // ask: dit is het stukje scherp van één gezicht. Dan kijkt ze door tot dát gezicht erbij staat, want wie ernaast staat ziet het model soms eerder
  async function find(me, ask) {
    const W = cv.width, H = cv.height; let l = []; for (const k of ask ? G.SHARP : G.sizes(me.miss, me.one > 400)) {
      const w = Math.round(W / k), h = Math.round(H / k), x = Math.round((w - W) / 2), y = Math.round((h - H) / 2), t0 = performance.now(); const small = (c, from) => { const g = c.getContext("2d"); c.width = w; c.height = h; g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); g.drawImage(from, x, y); return c; }, real = k < 1 ? small(sm, cv) : cv, seek = !up ? real : k < 1 ? small(sl, up) : up;
      l = (await withTimeout(facesIn(seek, real, ask ? PIECE : WHOLE).withFaceDescriptors(), 6000, "GOD MODE")).map(r => { const b = r.detection.box, f = { r, px: Math.max(b.width, b.height), b: { x: (b.x - x) / W, y: (b.y - y) / H, w: b.width / W, h: b.height / H } }; r.dark = !!up && N.lightAt(eye.light, f.b) < N.LIFT.dim; return f; });
      me.one = me.one * .7 + (performance.now() - t0) * .3; if (ask ? G.pick(ask.t.b, ask.r, l.map(f => f.b)) >= 0 : l.length) return l;
    } if (!ask) me.miss++; return l;
  }
  async function look(m) {
    const me = on, ask = m.c ? on.ask : null; await draw(m.d); const W = cv.width, H = cv.height, t0 = performance.now(), found = m.c && !ask ? [] : await find(me, ask); if (on !== me) return null;
    const now = Date.now(); on.ms = on.ms * .7 + (performance.now() - t0) * .3;
    if (m.c) {                                                       // het scherpe stukje van het gezicht waar ze om vroeg. Staat er iemand naast, dan ziet ze die meteen ook scherp
      const seen = on.s.l.filter(t => t.at === on.at), B = found.map(f => f.b), used = new Set(); on.ask = null; if (ask) for (const t of [ask.t, ...seen.filter(t => t !== ask.t && G.inside(t.b, ask.r))]) { const i = G.pick(t.b, ask.r, B); if (i >= 0 && !used.has(i)) { used.add(i); judge(t, found[i].r, now, true); } }
      for (const t of seen) t.at = now; on.at = now;
    } else { on.ask = null; on.shot = m.d; on.at = now; on.size = [W, H]; G.track(on.s, found, now).forEach((t, i) => judge(t, found[i].r, now)); }
    const l = on.s.l.filter(t => t.at === on.at).sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h), who = l.map(t => t.who && personById(t.who) || null), r3 = v => Math.round(v * 1000) / 1000; if (l.length) on.idle = now;
    on.sc = G.scene([...new Set(who.filter(Boolean))].map(card), who.filter(p => !p).length); const t = m.c ? null : G.want(on.s, now), o = { n: m.n, ...on.sc, un: who.filter(p => !p).length, who: [...new Set(who.filter(Boolean).map(pName))], b: l.map((t, i) => ({ x: r3(t.b.x), y: r3(t.b.y), w: r3(t.b.w), h: r3(t.b.h), c: TYPES[who[i] ? who[i].type : "IRRELEVANT"].color, n: who[i] ? pName(who[i]) : t.tie || "UNKNOWN" })) };
    if (t) { o.want = G.region(t.b, W, H); on.ask = { t, r: o.want }; } o.gap = G.pace(l, on.ms, now - on.idle); return o;
  }
  // één beeld tegelijk; komt er intussen een nieuwer beeld, dan telt alleen dat
  async function see(l, m) {
    if (!left(l)) { if (!on || on.l.id === l.id) { on = null; UI.contact.say(l, { god: { left: 0 } }); } return; } if (on.busy) { on.next = m; return; } const me = on; me.busy = true;
    try { const o = await look(m); if (o && on === me) UI.contact.say(l, { saw: o }, m.fast); } catch (e) { console.warn("god mode", e); if (on === me) UI.contact.say(l, { saw: { n: m.n, gap: 1000 } }, m.fast); }
    me.busy = false; if (on === me && me.next) { const n = me.next; me.next = null; see(l, n); }
  }
  UI.contact.plug({ hello: l => ({ god: left(l) }), hear(l, m) { if (m.god !== undefined) set(l, m.god); if (m.see) see(l, { ...m.see, fast: !!m.fast }); } });
  setInterval(() => { if (!on) return; if (!UI.contact.lines().has(on.l.id)) on = null; else if (!left()) { const l = on.l; on = null; UI.contact.say(l, { god: { left: 0 } }); } }, 1000);

  /* ---------- voor de andere delen ---------- */
  // wat de telefoon nu voor zich heeft, voor een getypte vraag (ui/reply.js). Alleen als je eigen camera op de telefoon te zien is
  const now = l => on && on.sc && on.l.id === l.id && l.cam === "" && Date.now() - on.at < FRESH ? { ...on.sc, shot: on.shot, chat: on.chat } : null;
  UI.god = { left, now };
})();
