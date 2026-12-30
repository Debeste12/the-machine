// THE MACHINE // TAMPER DETECTION: melding als een camera wordt afgedekt, weggedraaid of stil komt te staan.
// - Per camera wordt een paar keer per seconde een beeldje van 64x48 gemeten (kost bijna niets) en vergeleken met
//   hoe dat beeld er normaal uitziet. De beslissingen staan in core/tamper.js.
// - Bij een melding: rode regel in de terminal, in het LOG (categorie CAMERA) en op de HUD, TAMPER op de tegel,
//   en een fotootje van vlak ervóór (vaak met de hand of het gezicht van wie het deed) en van erna.
//   Was er vlak ervoor iemand herkend op die camera, dan staat de naam erbij.
// - /tamper              status per camera en de laatste meldingen met foto's
//   /tamper on|off       aan/uit (alleen ADMIN)
//   /tamper accept [nr]  dit beeld is het nieuwe normaal (camera bewust verplaatst; alleen ADMIN)
(function () {
  "use strict";
  const UI = window.MachineUI, TP = MachineCore.tamper;
  const KEY_ON = "machine.tamper", KEY_LOG = "machine.tamper.log";
  const MEASURE_MS = 400, SNAP_MS = 1000, SNAPS = 8, SEEN_MS = 15000, LOG_MAX = 12, PW = 160, PH = 120;
  let on = store.get(KEY_ON, true) !== false;
  const st = new WeakMap();         // feed -> toestand uit core/tamper.js
  const snaps = new WeakMap();      // feed -> [{ ts, img: ImageData }] de laatste paar seconden, voor de foto van vlak ervoor
  const seen = new WeakMap();       // feed -> { ts, names } wie er het laatst op deze camera herkend is
  const log = () => store.get(KEY_LOG, []);

  const KIND_TXT = {
    OBSTRUCTED: "LENS OBSTRUCTED",
    ALTERED: "VIEW ALTERED // CAMERA MOVED OR OBJECT IN FRONT",
    FROZEN: "FEED FROZEN // IMAGE NOT CHANGING",
  };
  const tampered = f => { const s = f && st.get(f); return !!(s && s.state !== "OK"); };

  /* ---------- meten ---------- */
  const mc = document.createElement("canvas"); mc.width = TP.W; mc.height = TP.H;
  const mg = mc.getContext("2d", { willReadFrequently: true });
  const pc = document.createElement("canvas"); pc.width = PW; pc.height = PH;
  const pg = pc.getContext("2d", { willReadFrequently: true });
  const ready = f => f.vid && f.vid.readyState >= 2 && f.vid.videoWidth;
  function grab(f) {
    mg.drawImage(f.vid, 0, 0, TP.W, TP.H);
    return TP.frame(mg.getImageData(0, 0, TP.W, TP.H).data);
  }
  // klein fotootje, gespiegeld als de camera gespiegeld op het scherm staat
  function photo(f) {
    pg.save();
    if (f.mirror) { pg.translate(PW, 0); pg.scale(-1, 1); }
    pg.drawImage(f.vid, 0, 0, PW, PH);
    pg.restore();
    return pg.getImageData(0, 0, PW, PH);
  }
  function jpeg(img) { pg.putImageData(img, 0, 0); return pc.toDataURL("image/jpeg", 0.6); }

  // wie is er nu op deze camera te zien? (namen van herkende mensen, anders het type, bijv. UNKNOWN)
  function namesOn(f) {
    let list = [];
    try {
      if (f === mainFeed) list = faces.filter(x => !x.ghost && x.type).map(x => x.person ? shownName(x) || x.type : x.type);
      else if (fresh(f)) list = f.hits.filter(h => h.type).map(h => h.label || h.type);
    } catch { list = []; }
    return [...new Set(list.filter(Boolean).map(s => String(s).toUpperCase()))];
  }
  // tijdens een kamerscan (MAP) draait de telefoon bewust rond: dan niet meten
  function scanning(f) { try { return !!mapPano[camKey(f.tag)]; } catch { return false; } }

  let lastSnap = 0;
  function tick() {
    if (!on) return;
    const now = Date.now(), snapNow = now - lastSnap >= SNAP_MS;
    if (snapNow) lastSnap = now;
    for (const f of feeds) {
      if (!ready(f) || scanning(f)) continue;
      const n = namesOn(f);
      if (n.length && !tampered(f)) seen.set(f, { ts: now, names: n });
      if (snapNow && !tampered(f)) {
        const list = snaps.get(f) || [];
        list.push({ ts: now, img: photo(f) }); while (list.length > SNAPS) list.shift();
        snaps.set(f, list);
      }
      let r;
      try { r = TP.step(st.get(f), grab(f), now); } catch (e) { console.warn("tamper", e); continue; }
      st.set(f, r.st);
      if (r.ev) report(f, r.ev, now);
    }
    paint();
  }

  /* ---------- melden ---------- */
  function report(f, ev, now) {
    if (ev.type === "start") {
      // foto van vlak voordat het begon, en van hoe het er nu uitziet
      // beelden vanaf het begin van de sabotage horen niet bij "ervoor" (die zijn genomen voordat de wachttijd om was)
      const list = (snaps.get(f) || []).filter(s => s.ts < ev.at - 200);
      snaps.set(f, list);
      const before = list[list.length - 1];
      const s = seen.get(f), who = s && ev.at - s.ts < SEEN_MS ? s.names : [];
      const rec = { ts: now, at: ev.at, cam: f.tag, kind: ev.kind, who, beforeTs: before ? before.ts : null,
                    before: before ? jpeg(before.img) : null, after: ready(f) ? jpeg(photo(f)) : null };
      save(rec);
      const text = `${f.tag} // ${KIND_TXT[ev.kind]}${who.length ? ` // LAST SEEN: ${who.join(", ")}` : ""}`;
      if (UI.emit) UI.emit("CAMERA", 3, text, { kind: "TAMPER", cam: f.tag });
      if (terminalReady) printRec(rec, text);
      hudMessage(`TAMPER // ${f.tag}`, "var(--red)", 6000);
    } else if (ev.type === "end") {
      const text = `${f.tag} // VIEW RESTORED // ${ev.kind} ${fmtDur(ev.ms)}`;
      const l = log(), open = [...l].reverse().find(x => x.cam === f.tag && !x.ms && x.kind === ev.kind);
      if (open) { open.ms = ev.ms; store.set(KEY_LOG, l); }
      if (UI.emit) UI.emit("CAMERA", 1, text, { kind: "TAMPER", cam: f.tag });
      if (terminalReady) print(text, "ok");
      if (f === mainFeed) hudMessage("VIEW RESTORED", "var(--green)", 2500);
    } else if (ev.type === "adopt") {
      const text = `${f.tag} // NEW VIEW ACCEPTED AS NORMAL`;
      if (UI.emit) UI.emit("CAMERA", 1, text, { kind: "TAMPER", cam: f.tag });
      if (terminalReady) print(text, "warn");
    }
  }
  function save(rec) {
    const l = log(); l.push(rec);
    while (l.length > LOG_MAX) l.shift();
    if (!store.set(KEY_LOG, l)) { l.forEach(x => { x.after = null; }); store.set(KEY_LOG, l); }   // opslag vol: alleen de foto van ervoor houden
  }
  function printRec(rec, text) {
    const el = print(text, "err");
    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;margin-top:4px";
    for (const [src, lbl, ts] of [[rec.before, "BEFORE", rec.beforeTs || rec.at], [rec.after, "AFTER", rec.ts]]) {
      if (!src) continue;
      const fig = document.createElement("span");
      fig.style.cssText = "display:inline-flex;flex-direction:column;font-size:10px;letter-spacing:.15em;color:var(--grey)";
      const img = document.createElement("img"); img.src = src; img.alt = lbl;
      img.style.cssText = "width:160px;height:120px;object-fit:cover;border:1px solid var(--red);filter:grayscale(.4) contrast(1.1)";
      fig.append(img, document.createTextNode(`${lbl} ${new Date(ts).toLocaleTimeString("en-GB")}`));
      row.appendChild(fig);
    }
    if (row.children.length) el.appendChild(row);
    $("out").scrollTop = $("out").scrollHeight;
  }

  /* ---------- op het scherm ---------- */
  const css = document.createElement("style");
  css.textContent = `
    .cam .tpb, #cFeeds .tpb { display: none; position: absolute; left: 6px; bottom: 22px; z-index: 3; font-size: 10px; letter-spacing: .14em;
             color: #fff; background: var(--red); padding: 0 5px; animation: blink 1s steps(2) infinite; }
    .cam.tamper .tpb, #cFeeds .cf.tamper .tpb { display: block; }
    .cam.tamper .frame { border-color: var(--red) !important; }
  `;
  document.head.appendChild(css);
  const SHORT = { OBSTRUCTED: "TAMPER // OBSTRUCTED", ALTERED: "TAMPER // VIEW ALTERED", FROZEN: "TAMPER // FROZEN" };
  function badge(el, f) {
    if (!el) return;
    let b = el.querySelector(".tpb");
    if (!b) { b = document.createElement("span"); b.className = "tpb"; el.appendChild(b); }
    const s = st.get(f), t = tampered(f);
    el.classList.toggle("tamper", t);
    if (t) b.textContent = SHORT[s.state];
  }
  function paint() {
    for (const f of feeds) badge(f.el, f);
    const grid = $("cFeeds");
    if (grid) for (const d of grid.children) { const f = feeds.find(x => x.num === +d.dataset.feed); if (f) badge(d, f); }
  }
  setInterval(tick, MEASURE_MS);

  /* ---------- /tamper ---------- */
  const isAdmin = () => ["ADMIN", "TEMP ADMIN"].includes(currentRole());
  UI.commands["/tamper"] = async args => {
    const nl = lang === "nl", v = (args[0] || "").toLowerCase();
    const sw = { __proto__: null, on: true, aan: true, off: false, uit: false }[v];
    if (sw !== undefined || v === "accept" || v === "accepteer") {
      if (!isAdmin()) { print(`ACCESS DENIED // ${currentRole()}`, "err"); return; }
    }
    if (sw !== undefined) {
      on = sw; store.set(KEY_ON, on);
      if (!on) for (const f of feeds) st.delete(f);   // bij weer aanzetten opnieuw beginnen (beeld kan intussen veranderd zijn)
      paint();
      if (UI.emit) UI.emit("CAMERA", on ? 1 : 2, `TAMPER DETECTION ${on ? "ON" : "OFF"} // ${currentRole()}`, { kind: "TAMPER" });
    } else if (v === "accept" || v === "accepteer") {
      const nr = +args[1], list = nr ? feeds.filter(f => f.num === nr) : feeds.filter(tampered);
      if (!list.length) { print(nl ? "GEEN CAMERA OM TE ACCEPTEREN. GEBRUIK: /tamper accept [nr]" : "NO CAMERA TO ACCEPT. USAGE: /tamper accept [nr]", "warn"); return; }
      for (const f of list) {
        if (!ready(f)) continue;
        const s = st.get(f);
        st.set(f, s ? TP.adopt(s, grab(f), Date.now()) : null);
        print(`${f.tag} // ${nl ? "HUIDIG BEELD IS NU NORMAAL" : "CURRENT VIEW ACCEPTED AS NORMAL"}`, "ok");
        if (UI.emit) UI.emit("CAMERA", 1, `${f.tag} // VIEW ACCEPTED BY ${currentRole()}`, { kind: "TAMPER", cam: f.tag });
      }
      paint();
      return;
    } else if (v && v !== "log") { print(nl ? "GEBRUIK: /tamper [on|off|accept [nr]|log]" : "USAGE: /tamper [on|off|accept [nr]|log]", "warn"); return; }

    print(`TAMPER DETECTION: ${on ? "ON" : "OFF"}  (/tamper on|off, /tamper accept [nr])`, on ? "ok" : "warn");
    if (on && v !== "log") for (const f of feeds) {
      const s = st.get(f), state = !s || !s.ref ? (nl ? "KALIBREREN" : "CALIBRATING") : s.state === "OK" ? "OK" : `${s.state} ${fmtDur(Date.now() - s.since)}`;
      print(`  ${f.tag.padEnd(18)} ${state}`, tampered(f) ? "err" : "sys");
    }
    const l = log().slice(v === "log" ? -LOG_MAX : -5).reverse();
    if (!l.length) { print(nl ? "nog geen sabotage gezien" : "no tampering seen yet", "sys"); return; }
    print(nl ? "LAATSTE MELDINGEN:" : "LAST EVENTS:", "sys");
    for (const r of l) {
      const when = new Date(r.at || r.ts).toLocaleString("en-GB"), dur = r.ms ? ` // ${fmtDur(r.ms)}` : "";
      printRec(r, `${when}  ${r.cam} // ${KIND_TXT[r.kind] || r.kind}${dur}${r.who && r.who.length ? ` // LAST SEEN: ${r.who.join(", ")}` : ""}`);
    }
  };
  UI.tampered = tampered;
  UI.tamperState = f => st.get(f);   // voor tests en /tamper
  UI.tamperOn = () => on;
})();
