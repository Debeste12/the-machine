// THE MACHINE // GELUIDSLOGBOEK (feature 97): /noise on. Ze onthoudt wanneer het hard was en hoe lang, en vertelt het als je terug bent.
// Er wordt niets opgenomen en niets verstaan: alleen de sterkte, tien keer per seconde (core/noise.js in de audio-thread).
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.noise, U = MachineCore.util, N = UI.north, E = N.E, KEY = "machine.noise", AWAY = 60000;
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.log)) db = { on: false, log: [], slots: {}, told: 0 }; const save = () => store.set(KEY, db);
  let mic = null, det = null, err = "", deskAt = Date.now(), top = 0, topAt = 0;
  function level(rms) {
    const now = Date.now(), v = K.db(rms), done = det.push(v, now); top = Math.max(top, v - det.bg()); if (now - topAt > 10000) { K.slot(db.slots, top, now); top = 0; topAt = now; }
    if (!done) return; const pids = [...UI.presentIds()], away = done.s - deskAt > AWAY; db.log.push({ s: done.s, e: done.e, over: done.over, kind: K.kind(done), away, pids }); if (db.log.length > 500) db.log = db.log.slice(-500); save();
  }
  async function start() {
    if (mic) return true; let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); const ac = new AudioContext(); await ac.audioWorklet.addModule("core/noise.js");
      const node = new AudioWorkletNode(ac, "noise-level", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" }); det = K.detector(); node.port.onmessage = e => level(e.data); ac.createMediaStreamSource(stream).connect(node); if (ac.state === "suspended") resumeOnInput(ac);
      mic = { stream, ac }; err = ""; stream.getAudioTracks()[0].onended = () => { stop(); err = "MICROPHONE GONE"; }; return true;
    } catch (e) { if (stream) stream.getTracks().forEach(t => t.stop()); err = e.name || String(e); return false; }
  }
  function stop() { if (!mic) return; mic.stream.getTracks().forEach(t => t.stop()); mic.ac.close().catch(() => {}); mic = null; save(); }
  if (decoyActive) return;
  const line = x => `${N.day(x.s)} ${N.hm(x.s)}  ${x.kind}${x.e - x.s >= 1000 ? ` ${Math.round((x.e - x.s) / 1000)} S` : ""}${x.pids && x.pids.length ? ` // IN VIEW: ${x.pids.map(personById).filter(Boolean).map(pName).join(", ")}` : x.away ? " // NOBODY IN VIEW" : ""}`;
  setInterval(() => {
    if (!terminalReady || pendingSecret || !adminOnDesk()) return; const now = Date.now(), was = now - deskAt; if (was > AWAY && (busy || !N.nobodyElse() || HOOK("covertOn"))) return; deskAt = now; if (was <= AWAY || !db.on) return;
    const l = db.log.filter(x => x.away && x.s > db.told); if (!l.length) return; db.told = now; save(); N.mine(`WHILE YOU WERE AWAY I HEARD ${l.length} ${l.length === 1 ? "SOUND" : "SOUNDS"}   (/noise)`, "warn"); for (const x of l.slice(-6)) N.mine("  " + line(x), "machine");
  }, 1000);
  setInterval(() => { if (mic) save(); }, 60000);
  // laatste 24 uur: een staafje per 15 minuten
  function chart() {
    const now = Math.floor(Date.now() / K.SLOT), b = []; for (let i = 95; i >= 0; i--) { let v = null; for (let j = 0; j < 3; j++) { const x = db.slots[now - i * 3 - j]; if (x != null) v = Math.max(v || 0, x); } b.push(v); }
    return `<svg class="nz" viewBox="0 0 960 170" role="img" aria-label="Loudest moment per quarter hour, last 24 hours">${b.map((v, i) => { if (v == null) return `<rect x="${i * 10}" y="138" width="8" height="2" fill="#333"/>`; const h = Math.max(2, Math.min(130, v * 2.6)), t = (now - (95 - i) * 3) * K.SLOT; return `<rect x="${i * 10}" y="${140 - h}" width="8" height="${h}" fill="var(--${v > 30 ? "red" : v > K.OVER ? "yellow" : "green"})"><title>${N.hm(t)} // ${v} DB ABOVE QUIET</title></rect>`; }).join("")}${[0, 24, 48, 72].map(i => `<text x="${i * 10}" y="160">${N.hm((now - (95 - i) * 3) * K.SLOT)}</text>`).join("")}<text x="960" y="160" text-anchor="end">NOW</text></svg>`;
  }
  N.spy("/noise", "what I heard while you were away (loudness only, never recorded)", async args => {
    const a = (args[0] || "").toLowerCase();
    if (/^(on|aan)$/.test(a)) { if (!(await start())) { print(`NO MICROPHONE // ${err.toUpperCase()}`, "err"); return; } db.on = true; db.told = Date.now(); save(); print("LISTENING FOR LOUD SOUNDS // ONLY HOW LOUD AND HOW LONG, NOTHING IS RECORDED", "ok"); return; }
    if (/^(off|uit)$/.test(a)) { db.on = false; stop(); save(); print("NOISE LOG OFF", "ok"); return; } if (a === "clear") { db.log = []; db.slots = {}; save(); print("NOISE LOG ERASED", "ok"); return; }
    const l = db.log.slice(-40).reverse(); N.modal("NOISE LOG // LAST 24 HOURS", `<div class="ax">${db.on ? mic ? `LISTENING // THE ROOM IS NOW ${Math.round(det.bg() == null ? 0 : det.bg())} DB (0 = AS LOUD AS IT GETS)` : `NO MICROPHONE // ${E(err || "TYPE /noise on")}` : "OFF // /noise on"} // BAR = LOUDEST MOMENT PER QUARTER HOUR</div>${chart()}${l.length ? l.map(x => `<div class="ln nl"><span>${N.day(x.s)} ${N.hm(x.s)}</span><b>${E(line(x).split("  ")[1])}</b></div>`).join("") : `<div class="ax">NO LOUD SOUNDS YET</div>`}`, { keep: N.nobodyElse });
  });
  if (db.on) start();
  UI.noise = { db: () => db, level: r => { det = det || K.detector(); level(r); }, live: () => !!mic };
})();
