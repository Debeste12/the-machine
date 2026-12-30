// THE MACHINE // QR (feature 96): /qr <tekst of link>, of /qr alleen voor een venster. Richt je telefoon erop en je hebt het, zonder internet of account.
// /qr wifi <naam>: gasten scannen en zitten op het netwerk; het wachtwoord komt niet in de terminal. Rekenwerk: core/qr.js.
(function () {
  "use strict";
  const UI = window.MachineUI, Q = MachineCore.qr, N = UI.north, E = N.E;
  function draw(cv, text) { const m = Q.make(text); if (!m) return false; const n = m.length + 8, k = Math.max(3, Math.floor(420 / n)), g = cv.getContext("2d"); cv.width = cv.height = n * k; g.fillStyle = "#fff"; g.fillRect(0, 0, n * k, n * k); g.fillStyle = "#000"; m.forEach((r, y) => r.forEach((b, x) => { if (b) g.fillRect((x + 4) * k, (y + 4) * k, k, k); })); return true; }
  function show(text, label) {
    const m = N.modal("QR // SCAN WITH YOUR PHONE", `<div class="qr"><canvas></canvas><div>${label ? `<div class="big">${E(label)}</div>` : `<textarea rows="9" placeholder="type or paste a link or text">${E(text)}</textarea>`}<div class="msg"></div></div></div>`), cv = m.el.querySelector("canvas"), t = m.el.querySelector("textarea"), msg = m.el.querySelector(".msg");
    const go = () => { const v = t ? t.value : text, ok = v && draw(cv, v); cv.style.visibility = ok ? "" : "hidden"; msg.className = "msg" + (v && !ok ? " err" : ""); msg.textContent = v && !ok ? "TOO LONG FOR ONE CODE" : "THE CODE IS MADE HERE. NOTHING IS SENT."; }; if (t) t.oninput = go; go();
  }
  UI.commands["/qr"] = async args => {
    if (/^wi-?fi$/i.test(args[0] || "")) { const n = args.slice(1).join(" ").trim(); if (!n) { print("USAGE: /qr wifi <network name>", "warn"); return; } const pw = await readSecret(`WIFI PASSWORD OF ${n.toUpperCase()} (EMPTY = OPEN NETWORK):`); if (pw == null) return; show(Q.wifi(n, pw), `WIFI // ${n}`); return; }
    show(args.join(" "));
  };
  UI.qr = { show, draw };
})();
