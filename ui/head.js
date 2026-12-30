// THE MACHINE // HOOFD: kijkt alleen als het nodig is een paar keer per seconde naar de stand van je hoofd (core/head.js). Er wordt niets bewaard.
// - knikken en schudden (feature 98): staat er een kaart met een vraag, dan is knikken DONE en schudden LATER. /nod test om te proberen, /nod on|off.
// - stil teken (feature 100, geheim): /tilt left => /cover. Hoofd anderhalve tel schuin en ze doet het, zonder iets te laten zien.
(function () {
  "use strict";
  const UI = window.MachineUI, H = MachineCore.head, N = UI.north, KEY = "machine.head", EVERY = 110;
  let cfg = store.get(KEY, null); if (!cfg || typeof cfg !== "object") cfg = { nod: true, tilt: {} }; if (!cfg.tilt) cfg.tilt = {}; const save = () => store.set(KEY, cfg);
  const c = document.createElement("canvas"); c.width = c.height = 160; const g = c.getContext("2d"); let nod = H.nodder(), tilt = H.tilter(), on = false, test = null, asking = null, last = null;
  // uitsnede van het gezicht van de ADMIN op de bureaucamera -> punten
  async function look() {
    const f = deskFeed(), v = f && f.vid, a = v && v.videoWidth && (deskFaces() || []).find(x => x.type === "ADMIN" && x.box); if (!a) return null;
    const b = a.box, m = b.width * .12; g.drawImage(v, b.x - m, b.y - m, b.width + 2 * m, b.height + 2 * m, 0, 0, 160, 160); const r = await faceapi.nets.faceLandmark68Net.detectLandmarks(c); if (!r || !r.positions) return null;
    const kx = (b.width + 2 * m) / 160, ky = (b.height + 2 * m) / 160; return H.pose(r.positions.map(p => ({ x: p.x * kx, y: p.y * ky })));      // terug naar echte verhoudingen, anders klopt schuin niet
  }
  const tilts = () => !decoyActive && (cfg.tilt.left || cfg.tilt.right) && N.nobodyElse(), want = () => terminalReady && mode !== "STANDBY" && adminOnDesk() && (asking && cfg.nod || test || tilts());
  async function loop() {
    if (on) return; on = true; nod = H.nodder(); tilt = H.tilter();
    try { while (want()) { const t0 = performance.now(); let p = null; try { p = await withTimeout(UI.head.look(), 2000, "HEAD"); } catch { p = null; } if (p) see(p, Date.now()); await sleep(Math.max(20, EVERY - (performance.now() - t0))); } } finally { on = false; last = null; }
  }
  function see(p, t) {
    last = p; const a = asking || test ? nod.push(p, t) : null, s = tilts() || test ? tilt.push(p, t) : null; if (test) { test(p, a, s); return; }
    if (a && asking && cfg.nod) { const q = asking; asking = null; (a === "yes" ? q.yes : q.no)(); } if (s && cfg.tilt[s] && !busy && !pendingSecret) run(cfg.tilt[s]);
  }
  async function run(cmd) { if (UI.cover && UI.cover.up()) return; await UI.phrase.silent(cmd); }
  setInterval(() => { if (!on && want()) loop(); }, 200);
  // vraag op een kaart: { yes, no }; null = de vraag is weg
  UI.nod = { ask: q => { asking = q; nod = H.nodder(); }, on: () => cfg.nod };
  UI.head = { look, see, cfg: () => cfg, last: () => last };
  UI.commands["/nod"] = async args => {
    const a = (args[0] || "").toLowerCase(); if (/^(on|aan|off|uit)$/.test(a)) { cfg.nod = /^(on|aan)$/.test(a); save(); print(`NODDING ${cfg.nod ? "ON // NOD = DONE, SHAKE = LATER" : "OFF"}`, "ok"); return; }
    if (a !== "test") { print(`NODDING IS ${cfg.nod ? "ON" : "OFF"} // WHEN A REMINDER SHOWS: NOD TWICE = DONE, SHAKE = AGAIN IN 10 MINUTES   (/nod test | on | off)`, "ok"); return; }
    if (!adminOnDesk()) { print("I DO NOT SEE YOU AT THE DESK", "err"); return; }
    const m = N.modal("HEAD TEST", `<div class="hdT"><svg viewBox="-60 -70 120 140" aria-hidden="true"><g id="hdG"><ellipse rx="34" ry="46"/><circle cx="-13" cy="-8" r="3"/><circle cx="13" cy="-8" r="3"/><path d="M0 -4 L-4 12 L4 12"/><path d="M-12 26 Q0 32 12 26"/></g></svg><div><div class="big" id="hdS">NOD TWICE, SHAKE, OR TILT YOUR HEAD</div><div class="ax" id="hdN"></div></div></div>`, { keep: adminOnDesk }); let zero = null, until = 0;
    nod = H.nodder(); tilt = H.tilter(); test = (p, a, s) => {
      if (!m.open()) { test = null; return; } zero = zero || p; m.el.querySelector("#hdG").setAttribute("transform", `translate(${-(p.yaw - zero.yaw) * 60} ${(p.pitch - zero.pitch) * 90}) rotate(${-p.roll})`); m.el.querySelector("#hdN").textContent = `TURN ${p.yaw.toFixed(2)}   UP/DOWN ${p.pitch.toFixed(2)}   TILT ${Math.round(Math.abs(p.roll))}\u00b0`;
      const S = m.el.querySelector("#hdS"); if (a || s) { S.textContent = a === "yes" ? "NOD = YES" : a === "no" ? "SHAKE = NO" : `TILT ${s.toUpperCase()}`; S.style.color = "var(--green)"; until = Date.now() + 2500; } else if (until && Date.now() > until) { until = 0; S.textContent = "NOD TWICE, SHAKE, OR TILT YOUR HEAD"; S.style.color = ""; }
    }; loop(); const t = setInterval(() => { if (!m.open()) { clearInterval(t); test = null; } }, 300);
  };
  N.spy("/tilt", "tilt your head to secretly run a command", async args => {
    const a = (args[0] || "").toLowerCase(), side = /^(left|links)$/.test(a) ? "left" : /^(right|rechts)$/.test(a) ? "right" : null, cmd = args.slice(1).join(" ").replace(/^\s*=>?\s*/, "").trim();
    if (a === "off" || a === "uit") { cfg.tilt = {}; save(); print("SILENT SIGNALS OFF", "ok"); return; }
    if (side && /^(off|uit)$/i.test(cmd)) { delete cfg.tilt[side]; save(); print(`TILT ${side.toUpperCase()} OFF`, "ok"); return; }
    if (side && cmd) { const bad = UI.phrase.refuse(cmd); if (bad) { print(bad, "err"); return; } cfg.tilt[side] = cmd; save(); print(`TILT YOUR HEAD ${side.toUpperCase()} FOR TWO SECONDS // ${cmd}   (TRY IT WITH /nod test FIRST)`, "ok"); return; }
    print(`SILENT SIGNALS // LEFT: ${cfg.tilt.left || "-"} // RIGHT: ${cfg.tilt.right || "-"}   (/tilt left => /cover | /tilt off)`, "ok");
  });
})();
