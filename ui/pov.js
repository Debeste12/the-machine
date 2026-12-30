// THE MACHINE // MACHINE-ZICHT (feature 67): zo ziet zij de wereld. Een filmisch scherm voor als je weg bent of iemand meekijkt.
// Elke paar seconden een ander beeld: een camera, de plattegrond met wie waar was, of het netwerk. Alles is echte data,
// maar zonder namen: iedereen heeft een schuilnaam. /pov on, /pov off, /pov auto 10 (na 10 minuten zonder toets). Elke toets sluit het.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, U = C.util, S = UI.S, N = UI.north, KEY = "machine.povauto";
  const CUT = 7000, FPS = 30;
  let auto = +store.get(KEY, 0) || 0, on = false, raf = 0, last = 0, t0 = 0, shot = null, idx = 0, inputAt = Date.now(), ready = 0;
  const box = document.createElement("div"); box.id = "pov"; box.innerHTML = "<canvas></canvas>"; document.body.appendChild(box);
  const cv = box.firstChild, g = cv.getContext("2d");
  const CODE = { "ADMIN": "ADMIN", "ANALOG INTERFACE": "INTERFACE", "ASSET": "ASSET", "INDIGO": "INDIGO", "FRIENDLY": "ALLY", "IRRELEVANT": "IRRELEVANT" };
  // zit er iemand naast de ADMIN (ui/covert.js), dan is een dreiging hier net zo gewoon als op het hoofdscherm: geen rood, geen score en het niveau op LOW
  const covert = () => HOOK("covertOn") === true, kind = t => HOOK("maskType", t) || t;
  // vaste schuilnaam per persoon: hetzelfde deel van een "burgerservicenummer", nooit de echte naam
  const code = p => !p ? "UNKNOWN" : p.type === "ADMIN" ? "ADMIN" : `${CODE[kind(p.type)] || "SUBJECT"} ${String(U.hash32(p.id) % 10000).padStart(4, "0")}`;
  const col = t => (TYPES[kind(t)] || TYPES.IRRELEVANT).color;
  const mono = (s, w) => { g.font = `${w || 400} ${s}px "Share Tech Mono", Consolas, monospace`; };
  const text = (s, x, y, size, c, align) => { mono(size); g.textAlign = align || "left"; g.fillStyle = c || "#f2f2f2"; g.fillText(s, x, y); };

  function corners(x, y, w, h, c, dash) {
    const k = Math.min(w, h) * .22; g.strokeStyle = c; g.lineWidth = 2;
    g.beginPath(); for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { g.moveTo(cx + dx * k, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * k); } g.stroke();
    if (dash) { g.setLineDash([3, 7]); g.lineWidth = 1; g.strokeRect(x, y, w, h); g.setLineDash([]); }
  }
  // het kader om een gezicht volgt /style, met dezelfde tekening als op het hoofdscherm: series = zoals in de serie, classic = dunne hoeken
  function faceBox(x, y, w, h, type, fade) {
    if (boxStyle !== "series") { g.globalAlpha = fade; return corners(x, y, w, h, col(type), true); }
    const keep = [ctx, textMirror]; ctx = g; textMirror = false;
    try { seriesBox(x, y, w, TYPES[kind(type)] || TYPES.IRRELEVANT, "", 1, { type }, fade); } finally { [ctx, textMirror] = keep; }
  }
  /* ---------- de beelden ---------- */
  function camShot(f) {
    return { head: `CAMERA FEED // ${f.tag}`, draw(W, H, t) {
      const v = f.vid, vw = v.videoWidth, vh = v.videoHeight; if (!vw) return;
      const z = 1.04 + .05 * Math.min(1, t / CUT), k = Math.max(W / vw, H / vh) * z, ox = (W - vw * k) / 2, oy = (H - vh * k) / 2;
      g.filter = "grayscale(.75) contrast(1.15) brightness(.8)"; g.drawImage(v, ox, oy, vw * k, vh * k); g.filter = "none";
      const list = f === mainFeed ? faces.filter(x => !x.ghost).map(x => ({ p: x.person, type: x.type, b: x.detection.box })) : (f.hits || []).map(x => ({ p: x.person, type: x.type, b: x.box }));
      list.forEach((x, i) => {
        if (!x.b) return; const lock = Math.min(1, Math.max(0, (t - 500 - i * 350) / 500)); if (!lock) return;
        const pad = x.b.width * (.25 + (1 - lock) * 1.2), c = col(x.type); let bx = ox + (x.b.x - pad) * k, by = oy + (x.b.y - pad) * k, bw = (x.b.width + 2 * pad) * k, bh = (x.b.height + 2 * pad) * k;
        if (boxStyle === "series") { const s = Math.max(bw, bh); bx += (bw - s) / 2; by += (bh - s) / 2; bw = bh = s; }      // in de serie is het kader vierkant
        faceBox(bx, by, bw, bh, x.type, lock); g.globalAlpha = lock;
        if (lock === 1) { const a = x.p && UI.assess().byId[x.p.id], n = `DESIGNATION: ${code(x.p)}`, l2 = covert() ? "" : a ? `THREAT ${Math.round(a.score)}  RISK ${Math.round(a.risk)}` : "NO RECORD"; g.fillStyle = "rgba(0,0,0,.72)"; g.fillRect(bx, by + bh + 6, 260, l2 ? 42 : 25); text(n.slice(0, Math.floor((t - 1000 - i * 350) / 25)), bx + 8, by + bh + 23, 14, c); text(l2, bx + 8, by + bh + 41, 13); }
        g.globalAlpha = 1;
      });
      if (!list.length) text("NO SUBJECTS // MONITORING", W / 2, H * .82, 15, "#9a9a9a", "center");
    } };
  }
  function netShot() {
    const pp = people.slice(0, 24), n = pp.length, ln = Object.entries(links).map(([k, l]) => [...k.split("|"), l]).filter(([a, b]) => pp.some(p => p.id === a) && pp.some(p => p.id === b)), by = UI.assess().byId;
    return { head: `ASSOCIATION NETWORK // ${n} NODES // ${ln.length} CONNECTIONS`, draw(W, H, t) {
      const R = Math.min(W, H) * .34, a0 = t / 14000, pos = {};
      pp.forEach((p, i) => { const a = a0 + i / n * Math.PI * 2, r = R * (i % 2 ? .62 : 1); pos[p.id] = [W / 2 + Math.cos(a) * r * 1.5, H / 2 + Math.sin(a) * r]; });
      const shown = Math.min(1, t / 3500) * ln.length;
      ln.slice(0, Math.ceil(shown)).forEach(([a, b, l]) => { const A = pos[a], B = pos[b], hot = !covert() && [a, b].some(id => by[id] && by[id].score >= 50); g.strokeStyle = hot ? "rgba(255,42,42,.75)" : "rgba(242,242,242,.35)"; g.lineWidth = Math.min(4, 1 + Math.log2(1 + (l.n || 1)) * .5); g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); });
      for (const p of pp) { const [x, y] = pos[p.id], c = col(p.type); g.fillStyle = "#000"; g.fillRect(x - 13, y - 13, 26, 26); corners(x - 13, y - 13, 26, 26, c); text(code(p), x, y + 32, 13, c, "center"); }
    } };
  }
  function replayShot() {
    const now = Date.now(), from = now - U.DAY, ix = C.rewind.index(sightings.filter(s => s.e >= from), S.unknowns.filter(u => u.e >= from)), cams = [...new Set(Object.values(ix.by).flat().map(b => b.cam))]; if (cams.length < 2) return null;
    const sc = C.rewind.schema(cams), pos = c => mapCfg.cams[c] || sc[c];
    // begin bij een druk stuk van de dag
    let best = from, bn = -1; for (let t = from; t < now - U.HOUR; t += U.HOUR) { const n = Object.values(ix.by).flat().filter(b => b.s < t + U.HOUR && b.e > t).length; if (n > bn) { bn = n; best = t; } }
    return { head: "MOVEMENT RECONSTRUCTION // LAST 24 HOURS", draw(W, H, t) {
      const ts = best + t / CUT * U.HOUR, P = {}; for (const c of cams) { const p = pos(c); P[c] = [W * (.14 + .72 * p.x), H * (.18 + .62 * p.y)]; }
      g.strokeStyle = "rgba(242,242,242,.13)"; g.lineWidth = 1; for (let i = 0; i < cams.length; i++) for (let j = i + 1; j < cams.length; j++) { g.beginPath(); g.moveTo(...P[cams[i]]); g.lineTo(...P[cams[j]]); g.stroke(); }
      for (const c of cams) { g.fillStyle = "#f2f2f2"; g.fillRect(P[c][0] - 5, P[c][1] - 5, 10, 10); text(N.cam(c), P[c][0], P[c][1] + 26, 14, "#aaa", "center"); }
      const n = {};
      for (const x of C.rewind.at(ix, ts)) { let X, Y; if (x.cam) { const i = n[x.cam] = (n[x.cam] || 0) + 1, a = -1.57 + (i - 1) * 1.05; X = P[x.cam][0] + 46 * Math.cos(a); Y = P[x.cam][1] + 46 * Math.sin(a); } else { X = P[x.from][0] + (P[x.to][0] - P[x.from][0]) * x.k; Y = P[x.from][1] + (P[x.to][1] - P[x.from][1]) * x.k; } const p = x.no ? null : personById(x.id), c = p ? col(p.type) : "#9a9a9a"; corners(X - 10, Y - 10, 20, 20, c); text(code(p), X, Y - 17, 12, c, "center"); }
      text(new Date(ts).toLocaleTimeString("en-GB"), W * .06, H * .88, 34, "#f5d90a");
    } };
  }
  function pick() {
    const live = feeds.filter(f => f.vid && f.vid.readyState >= 2 && f.vid.videoWidth), extra = [netShot, replayShot];
    for (let i = 0; i < 8; i++) { const k = idx++; const s = live.length && k % 2 === 0 ? camShot(live[(k / 2) % live.length]) : extra[Math.floor(k / (live.length ? 2 : 1)) % 2](); if (s) return s; }
    return netShot();
  }
  function frame(ts) {
    if (!on) return; raf = requestAnimationFrame(frame);
    if (ts - last < 1000 / FPS) return; last = ts;
    const dpr = Math.min(1.5, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr)) cv.width = Math.round(W * dpr); if (cv.height !== Math.round(H * dpr)) cv.height = Math.round(H * dpr);
    if (!shot || ts - t0 > CUT) { shot = pick(); t0 = ts; }
    const t = ts - t0; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    try { shot.draw(W, H, t); } catch (e) { console.error("POV", e); shot = null; }
    // storing bij het wisselen van beeld
    if (t < 260) for (let i = 0; i < 9; i++) { const y = Math.random() * H, h = 4 + Math.random() * 46; g.drawImage(cv, 0, y * dpr, cv.width, h * dpr, (Math.random() - .5) * 90, y, W, h); }
    g.fillStyle = "rgba(0,0,0,.16)"; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    if (shot) text(shot.head.slice(0, Math.floor(t / 14)), W * .03, H * .06, 16);
    text(new Date().toLocaleTimeString("en-GB"), W * .97, H * .06, 16, "#f2f2f2", "right"); text(`${feeds.length} FEED${feeds.length === 1 ? "" : "S"} // ${S.events.length.toLocaleString("en-US")} EVENTS // ${!covert() && S.tl || "LOW"}`, W * .03, H * .965, 13, "#8a8a8a");
    if (Math.floor(ts / 600) % 2) { g.fillStyle = "#ff2a2a"; g.fillRect(W * .97 - 9, H * .965 - 9, 9, 9); }
  }
  function start() { if (on || UI.cover && UI.cover.up()) return; on = true; ready = Date.now() + 400; shot = null; idx = 0; box.classList.add("on"); raf = requestAnimationFrame(frame); }
  function stop() { if (!on) return; on = false; cancelAnimationFrame(raf); box.classList.remove("on"); inputAt = Date.now(); }
  let mx = null;
  const input = e => {
    if (e.type === "mousemove") { if (mx && Math.hypot(e.clientX - mx[0], e.clientY - mx[1]) < 12) return; mx = [e.clientX, e.clientY]; }
    inputAt = Date.now();
    if (on && Date.now() > ready) { stop(); if (e.type === "keydown") { e.preventDefault(); e.stopImmediatePropagation(); } }
  };
  addEventListener("keydown", input, true); addEventListener("mousedown", input, true); addEventListener("mousemove", input, true);
  setInterval(() => { if (terminalReady && auto && !on && !busy && !pendingSecret && Date.now() - inputAt > auto * U.MIN) start(); }, 2000);
  UI.commands["/pov"] = async args => {
    const a = (args[0] || "").toLowerCase(), n = +args[1];
    if (a === "auto") { auto = n >= 1 && n <= 240 ? n : 0; store.set(KEY, auto); print(auto ? `MACHINE VIEW STARTS AFTER ${auto} MIN WITHOUT INPUT   (/pov auto off)` : "MACHINE VIEW NO LONGER STARTS BY ITSELF", "ok"); return; }
    if (a === "off" || a === "uit") { stop(); return; }
    if (a && a !== "on" && a !== "aan") { print("USAGE: /pov [on | off | auto <minutes>]", "warn"); return; }
    print("MACHINE VIEW // ANY KEY = BACK", "ok"); start();
  };
  UI.pov = { start, stop, on: () => on, next: () => { shot = null; } };
})();
