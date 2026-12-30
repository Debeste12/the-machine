// THE MACHINE // STILLE OOGGETUIGE (feature 35): wie zat er aan je pc terwijl je weg was?
// - ADMIN minstens 30 s niet op de DESK-camera en iemand anders 5 s het grootste gezicht daar: stil een verslag
//   (wie, tijden, 3 fotootjes, geprobeerde commando's zonder argumenten, geopende console-pagina's). Rekenwerk: core/witness.js.
// - Terwijl het gebeurt verandert er niets op het scherm en komt er niets in het LOG (de indringer kan het LOG openen).
// - Komt de ADMIN terug, dan meldt The Machine het in de terminal en komt het pas dan in het LOG.
// - /witness = verslagen met fotootjes, /witness clear = alles wissen. Alleen ADMIN. Verslagen blijven 30 dagen.
(function () {
  "use strict";
  const UI = window.MachineUI, W = MachineCore.witness;
  const KEY = "machine.witness", POLICY = "all", TICK_MS = 500, SHOT_H = 72;   // POLICY: iedereen behalve ADMIN (bewuste keuze)
  let list = W.prune(W.sanitize(store.get(KEY, [])), Date.now());
  const st = W.init(Date.now());
  // ook een lopend verslag gaat mee de opslag in (gaat de browser dicht of valt de stroom uit, dan blijft het bewaard)
  const draft = () => st.open ? [Object.assign({}, st.open, { shots: W.pickShots(st.open.pool), pool: undefined })] : [];
  const save = () => {
    list = W.prune(list, Date.now());
    if (store.set(KEY, list.concat(draft()))) return;
    for (const r of list) if (r.shots.length) { r.shots = []; if (store.set(KEY, list.concat(draft()))) return; }   // opslag vol: oudste fotootjes eerst weg
  };

  /* ---------- wie zit er aan het bureau ---------- */
  function unknownName(x) { const no = x.unknownNo || (x.subj && x.subj.unknownNo); return no ? `UNKNOWN #${no}` : "UNKNOWN"; }
  function deskFace() {
    const desk = deskFeed();
    if (!desk) return null;
    let x = null, box = null;
    if (desk !== mainFeed) {
      if (!desk.hitsAt || Date.now() - desk.hitsAt > 3000) return null;
      x = [...(desk.hits || [])].filter(h => h.type).sort((a, b) => b.box.width - a.box.width)[0];
      box = x && x.box;
    } else {
      x = faces.filter(f => !f.ghost && f.type && !isZoomed(f)).sort((a, b) => b.detection.box.width - a.detection.box.width)[0];
      box = x && x.detection.box;
    }
    if (!x) return null;
    const p = x.person;
    return { key: p ? p.id : "UNKNOWN", pid: p ? p.id : null, name: p ? pName(p) : unknownName(x), type: p ? p.type : x.realType || x.type, feed: desk, box };
  }

  /* ---------- fotootje van het gezicht (klein, voor localStorage) ---------- */
  const sc = document.createElement("canvas");
  function shot(face) {
    try {
      const v = face.feed.vid, b = face.box;
      if (!v || !v.videoWidth || !b) return null;
      const m = b.width * .4, x = Math.max(0, b.x - m), y = Math.max(0, b.y - m);
      const w = Math.min(v.videoWidth - x, b.width + 2 * m), h = Math.min(v.videoHeight - y, b.height + 2 * m);
      if (w < 8 || h < 8) return null;
      sc.height = SHOT_H; sc.width = Math.round(SHOT_H * w / h);
      sc.getContext("2d").drawImage(v, x, y, w, h, 0, 0, sc.width, sc.height);
      return sc.toDataURL("image/jpeg", .6);
    } catch { return null; }
  }

  /* ---------- elke halve seconde kijken ---------- */
  let wasAdmin = false, lastPage = "", announceAt = 0;
  function tick() {
    if (!terminalReady) return;
    // nog geen ADMIN geregistreerd (eerste start): niemand om voor op te letten, dus ook geen verslag
    const now = Date.now(), admin = adminOnDesk() || !people.some(p => p.type === "ADMIN"), face = admin ? null : deskFace();
    const pg = cOpen ? "CONSOLE " + cTab : dossierOf ? "DOSSIER " + pName(dossierOf) : "";
    if (pg && pg !== lastPage) W.note(st, "PAGE", pg, now);
    lastPage = pg;
    const r = W.step(st, { admin, face }, now, { policy: POLICY });
    if (r.shot && face) W.addShot(st, shot(face), now);
    if (r.closed) list.push(r.closed);
    if (r.closed || r.open || r.shot) save();
    if (admin && !wasAdmin) announceAt = now + 2500;           // na de begroeting en de terugblik
    wasAdmin = admin;
    if (announceAt && now >= announceAt && !busy && !document.querySelector("#out .cursor")) {   // niet midden in de begroeting
      announceAt = 0; if (admin) announce(); }
  }
  setInterval(tick, TICK_MS);

  // ADMIN is terug: één regel in de terminal, en nu pas in het LOG
  function announce() {
    const fresh = list.filter(r => !r.told);
    if (!fresh.length) return;
    const line = W.summary(fresh);
    tell();
    UI.north.mine(line, "warn");
  }
  // verslagen die de ADMIN nu gehoord heeft: als gehoord markeren en pas nu in het LOG
  function tell() {
    const fresh = list.filter(r => !r.told);
    for (const r of fresh) { r.told = true; if (UI.emit) UI.emit("ACCESS", 2, W.logText(r), { kind: "WITNESS" }); }
    if (fresh.length) save();
  }

  /* ---------- wat er geprobeerd wordt ---------- */
  // getypte en gesproken invoer (index.html: submit). Alleen het commando, nooit argumenten of chattekst.
  UI.typed = text => {
    const t = String(text || "").trim(), w = t.split(/\s+/)[0].toLowerCase();
    if (t.startsWith("/")) W.note(st, "CMD", ALIAS[w] || w, Date.now()); else if (t) W.note(st, "CHAT", "", Date.now());
  };
  const prevDenied = UI.denied;
  UI.denied = (c, role, who) => { W.denied(st, c); return prevDenied ? prevDenied(c, role, who) : undefined; };
  const prevEsc = UI.escalated;
  UI.escalated = p => { const f = deskFace(); if (f && f.pid === p.id) W.escalated(st, f); return prevEsc ? prevEsc(p) : undefined; };
  if (UI.hourly) UI.hourly.push(now => { const n = list.length; list = W.prune(list, now); if (list.length !== n) save(); });

  /* ---------- /witness ---------- */
  UI.commands["/witness"] = async args => {
    const a0 = (args[0] || "").toLowerCase();
    if (a0 === "clear" || a0 === "wis") { list = []; save(); print("WITNESS REPORTS ERASED", "ok"); return; }
    if (!list.length) { print("NO WITNESS REPORTS // NOBODY AT YOUR DESK WHILE YOU WERE AWAY.   (/witness clear = erase)", "ok"); return; }
    print(`WITNESS // ${list.length} REPORT${list.length === 1 ? "" : "S"} // LAST 30 DAYS   (/witness clear = erase)`, "ok");
    for (const r of list.slice().reverse().slice(0, 10)) {
      W.lines(r).forEach((l, i) => print(l, i === 0 ? "warn" : "machine"));
      if (r.shots.length) {
        const row = print("  ", "machine").parentElement;
        for (const src of r.shots) { const im = document.createElement("img"); im.src = src; im.alt = "WITNESS"; im.style.cssText = `height:${SHOT_H}px;margin:2px 6px 4px 0;border:1px solid var(--yellow);vertical-align:top`; row.appendChild(im); }
      }
    }
    if (list.length > 10) print(`  ... AND ${list.length - 10} OLDER`, "machine");
    tell();
    $("out").scrollTop = $("out").scrollHeight;
  };
  UI.witness = { list: () => list.slice(), state: () => st };   // voor tests
})();
