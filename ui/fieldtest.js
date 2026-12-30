// THE MACHINE // VELDTEST (feature 114): /fieldtest. Loopt in een paar minuten met je langs alles wat alleen op een echte pc te proberen is:
// camera, herkenning, weglopen en terugkomen, knikken, lachen, microfoon, telefoon. Alles wordt echt gemeten. Het verslag bevat geen namen of foto's.
// De tweede ronde gaat over wat er met je telefoon kan (ui/phonetest.js). play() loopt voor allebei langs de stappen en maakt het verslag.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, T = C.fieldtest, N = UI.north, E = N.E, errs = [], WAIT = 30000, pair = (t, nl) => Array.isArray(t) ? t[nl ? 1 : 0] : t || "";
  addEventListener("error", e => { if (errs.length < 5 && e.message) errs.push(`${e.message} (${String(e.filename || "").split("/").pop()}:${e.lineno})`); }); addEventListener("unhandledrejection", e => { if (errs.length < 5) errs.push(String(e.reason && e.reason.message || e.reason).slice(0, 160)); });
  const mine = () => (deskFaces() || []).find(f => f.type === "ADMIN" && f.box), vid = () => { const f = deskFeed(); return f && f.vid && f.vid.videoWidth ? f.vid : null; }; let seen = null;      // seen: wat ze zag zolang ze je niet herkende
  // stap: [naam, opdracht op het scherm, meten(gaat dit nog door?, laat iets zien), en soms: wat er dan toch te melden is als je hem overslaat]. Een opdracht = de gebruiker doet iets, dan kan overslaan
  const STEPS = [
    ["CAMERA", "", async () => {
      const v = vid(); if (!v) throw new Error("no camera picture"); let n = 0, on = true; const q = () => v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : 0, t0 = performance.now(), f0 = q(), tick = () => { n++; if (on) v.requestVideoFrameCallback(tick); }; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); await sleep(2000); on = false; n = Math.max(n, q() - f0);      // Firefox houdt totalVideoFrames bij een camera op 0
      const c = document.createElement("canvas"); c.width = 160; c.height = Math.round(160 * v.videoHeight / v.videoWidth); const g = c.getContext("2d"); g.drawImage(v, 0, 0, c.width, c.height); return { w: v.videoWidth, h: v.videoHeight, fps: n ? n / (performance.now() - t0) * 1000 : null, luma: C.diag.frame(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height).luma, back: UI.backlit(deskFeed()) };
    }],
    ["PHOTO", "", async () => { const v = vid(), t = v && v.srcObject && v.srcObject.getVideoTracks()[0]; if (!v) throw new Error("no camera picture"); try { const b = await createImageBitmap(await withTimeout(new ImageCapture(t).takePhoto(), 6000, "PHOTO")); return { w: b.width, h: b.height, vw: v.videoWidth }; } catch { return { w: 0 }; } }],
    ["SPEED", "", async () => { const v = vid(); if (!v) throw new Error("no camera picture"); const l = []; for (let i = 0; i < 4; i++) { const t = performance.now(); await faceapi.detectAllFaces(v, new faceapi.SsdMobilenetv1Options({ minConfidence: .5 })).withFaceLandmarks().withFaceDescriptors(); l.push(performance.now() - t); } return { ms: l.slice(1).reduce((a, b) => a + b, 0) / 3, backend: faceapi.tf.getBackend() }; }],
    ["DISK", "", async () => { await UI.memory.mirror(); return { ok: UI.memory.disk.ok === true }; }],
    ["AI", "", async () => { const t = performance.now(); try { const r = await fetch(OLLAMA + "/api/tags", { signal: AbortSignal.timeout(3000) }), j = await r.json(); return { up: true, models: (j.models || []).length, ms: performance.now() - t }; } catch { return { up: false, models: 0 }; } }],
    ["CLIPBOARD", "", async () => ({ ok: await N.copy("THE MACHINE") })],
    ["FACE", "LOOK AT THE CAMERA", async go => { const t = Date.now(); seen = { n: 0, any: 0, d: null }; while (go()) { const f = mine(); if (f) { const h = faces.find(x => !x.ghost && x.detection && (x.realType || x.type) === "ADMIN"); return { ms: Date.now() - t, px: f.box.width, sure: h ? h.detection.score : null }; } seen.n++; if ((deskFaces() || []).length) { seen.any++; const d = Math.min(...faces.filter(x => !x.ghost && x.dist != null).map(x => x.dist)); if (d < (seen.d == null ? 9 : seen.d)) seen.d = d; } await sleep(100); } return { un: seen }; }, () => T.unseen(seen)],
    ["AWAY", "WALK OUT OF VIEW, COUNT TO THREE, AND COME BACK", async (go, say) => { const t = Date.now(); let gone = 0, face = 0, last = t; while (go()) { const f = mine(), any = (deskFaces() || []).length; if (any) last = Date.now(); if (!gone && Date.now() - last > 1000) { gone = Date.now(); say("YOU ARE GONE // COME BACK"); } if (gone && any && !face) face = Date.now(); if (gone && f) return { gone: gone - t, back: Date.now() - face }; await sleep(100); } }],
    ["NOD", "NOD YES, TWICE", (go, say) => head("yes", go)], ["SHAKE", "SHAKE NO, TWICE", (go, say) => head("no", go)],
    ["SMILE", "SMILE", async (go, say) => { let top = 0; const t = Date.now(); while (go() && Date.now() - t < 12000) { const v = vid(), e = v && UI.nightSide(deskFeed()), r = v && await faceapi.detectAllFaces(e ? e.look : v, new faceapi.SsdMobilenetv1Options({ minConfidence: .5 })).withFaceExpressions(), x = r && r.sort((a, b) => b.detection.box.width - a.detection.box.width)[0]; if (x) { top = Math.max(top, x.expressions.happy); say(`${Math.round(x.expressions.happy * 100)}%`); if (top > .9) break; } await sleep(60); } return { top }; }],
    ["MICROPHONE", "BE QUIET FOR A MOMENT", async (go, say) => {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), ac = new AudioContext(); try {
        await ac.resume(); const a = ac.createAnalyser(), b = new Float32Array(a.fftSize = 2048); ac.createMediaStreamSource(s).connect(a); const db = () => { a.getFloatTimeDomainData(b); let e = 0; for (const x of b) e += x * x; return Math.max(-100, 10 * Math.log10(e / b.length + 1e-10)); }, q = []; await sleep(400); for (let i = 0; i < 20; i++) { q.push(db()); await sleep(80); } const quiet = q.sort((x, y) => x - y)[10]; let loud = -100; say("NOW SAY SOMETHING OUT LOUD"); const t = Date.now(); while (go() && Date.now() - t < 6000) { loud = Math.max(loud, db()); await sleep(50); } return { quiet, loud };
      } finally { s.getTracks().forEach(t => t.stop()); ac.close(); }
    }],
  ];
  async function head(want, go) { const H = C.head.nodder(), t = Date.now(); while (go()) { const p = await withTimeout(UI.head.look(), 2000, "HEAD").catch(() => null); if (p && H.push(p, Date.now()) === want) return { ms: Date.now() - t }; await sleep(60); } }
  // als laatste een QR-code: leest de telefoon wat ze op het scherm zet?
  function code() { const c = document.createElement("canvas"), q = C.qr.make("THE MACHINE SEES YOU"), g = c.getContext("2d"); c.width = c.height = (q.length + 8) * 7; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.width); g.fillStyle = "#000"; q.forEach((r, y) => r.forEach((b, x) => { if (b) g.fillRect((x + 4) * 7, (y + 4) * 7, 7, 7); })); return c; }
  const LAPTOP = [...STEPS.map(([name, todo, f, why]) => ({ name, todo, f, why, lead: name === "MICROPHONE" ? 0 : 900 })),
    { name: "QR", todo: "SCAN THIS WITH YOUR PHONE // DOES IT SAY \"THE MACHINE SEES YOU\"?", wait: Infinity, f: async (go, say, ui) => { ui.html(code()); const a = await ui.ask([["yes", "YES"], ["no", "NO"]]); return a && { ok: a === "yes" }; } }];

  /* ---------- een ronde ---------- */
  // links de opdracht, rechts wat er al gemeten is, en aan het eind een verslag om te kopiëren. -> het verslag, of null als het venster eerder dicht ging
  // stap: { name, f(go, say, ui) -> meting of null }, en als het nodig is: todo = opdracht (dan kan overslaan), lead = eerst even laten lezen, wait = hoe lang, tip = als het niet lukte,
  //   again = mag nog eens als het niet goed ging, no() = waarom deze stap nu niet kan, key en label = alleen als je er aan het eind op drukt
  // o: { nl, keep: mag de inhoud nu te zien zijn, sys: extra regels boven het verslag, hear: waarschuwingen van onderweg komen ook in het verslag }
  async function play(title, steps, o = {}) {
    const nl = o.nl, y = (e, n) => nl ? n : e, html = `<div class="ft2${o.nl === undefined ? "" : " ph"}"><div><div class="ax" id="ftN"></div><div class="big" id="ftD"></div><div class="ax" id="ftS"></div><div id="ftX"></div><div class="rowb" id="ftB"></div></div><div id="ftL"></div></div>`;
    const m = N.modal(title, html, { keep: o.keep }), $$ = q => m.el.querySelector(q), res = new Map(), odd = [], SKIP = ["skip", y("SKIP", "OVERSLAAN")]; let skip = false, press = "", until = 0;
    const text = (q, t) => { const e = $$(q); if (e.textContent !== t) e.textContent = t; }, say = t => text("#ftS", t), btns = l => { const on = m.el.contains(document.activeElement); $$("#ftB").innerHTML = l.map(([a, t]) => `<button data-a="${a}">${E(t)}</button>`).join(""); if (on && !m.el.contains(document.activeElement)) m.el.focus(); };      // de knop waar je net op klikte is dan weg: zonder focus deed Esc niets meer
    const go = () => m.open() && !skip && Date.now() < until, pressed = async l => { press = ""; while (m.open() && !l.includes(press)) await sleep(80); return m.open() ? press : null; };
    const ui = {
      n: 1, act: null, todo(t) { text("#ftD", pair(t, nl)); if (!$$("#ftB button")) btns([SKIP]); }, more: ms => { until = Date.now() + ms; }, html(h) { if (typeof h === "string") $$("#ftX").innerHTML = h; else $$("#ftX").replaceChildren(h); },
      // knoppen, met overslaan erachter -> welke het werd, "" zodra stop() waar is, null als het te lang duurt of niet doorgaat
      async ask(l, stop) { const hit = () => l.some(x => x[0] === press); press = ""; btns([...l, SKIP]); while (go() && !hit() && !(stop && stop())) await sleep(80); const a = !go() ? null : hit() ? press : ""; btns([SKIP]); return a; },
    };
    m.act = a => { if (a === "skip") skip = true; else press = a; if (ui.act) ui.act(a); };
    async function one(s) {
      for (let n = 1; ; n++) {
        const r = { name: s.name, n, tip: s.tip }, no = s.no && s.no(), w = s.wait || WAIT; skip = false; ui.n = n; ui.act = null; ui.html(""); say("");
        if (no) Object.assign(r, { skip: true, why: no });
        else {
          btns([]); if (s.todo) ui.todo(s.todo); else text("#ftD", y(`MEASURING ${s.name}...`, `IK MEET ${s.name}...`)); if (s.todo) await sleep(s.lead || 0); ui.more(w);
          try { r.m = await s.f(go, say, ui) || null; if (!r.m) r.err = [`not seen within ${w / 1000} s`, `niet gezien binnen ${w / 1000} s`]; } catch (e) { r.err = T.scrub(e && e.message || e).slice(0, 120); } if (skip) { r.skip = true; delete r.m; if (s.why) r.why = s.why(); }
        }
        if (!m.open()) return null; const v = T.judge([r], nl)[0]; if (!s.again || r.skip || v.v === "OK") return r;
        ui.act = null; ui.html(""); text("#ftD", `${s.name}: ${v.v}`); say([v.text, v.tip].filter(Boolean).join(" // ")); btns([["again", y("TRY AGAIN", "NOG EENS")], ["next", y("GO ON", "VERDER")]]); const a = await pressed(["again", "next"]); if (a !== "again") return a && r;
      }
    }
    const rows = () => T.judge([...res.values()], nl), list = () => { $$("#ftL").innerHTML = rows().map(r => `<div class="xf s${r.v === "FAIL" ? 3 : r.v === "WEAK" ? 2 : 1}"><span>${E(r.name)}</span><b>${r.v}${r.text ? ` // ${E(r.text)}` : ""}${r.tip ? `<br>${E(r.tip)}` : ""}</b></div>`).join(""); };
    const was = {}; if (o.hear) for (const k of ["warn", "error"]) { const f = was[k] = console[k]; console[k] = (...a) => { if (odd.length < 5) odd.push(T.scrub(a.map(x => x && x.message || x).join(" "))); f.apply(console, a); }; }
    try {
      const now = steps.filter(s => !s.key), later = steps.filter(s => s.key); for (const [i, s] of now.entries()) { text("#ftN", `${i + 1} / ${now.length}`); const r = await one(s); if (!r) return null; res.set(s.name, r); list(); }
      while (true) {
        const l = rows(), bad = l.filter(r => r.v === "FAIL" || r.v === "WEAK").length, all = [...errs.map(T.scrub), ...odd], out = UI.fieldtest.last = T.report(l, { BROWSER: T.browser(navigator.userAgent), GRAPHICS: `${faceapi.tf.getBackend()}, ${navigator.hardwareConcurrency || "?"} cores`, ...(o.sys ? o.sys() : {}), ERRORS: all.length ? all.join(" | ") : "none" }, Date.now(), title);
        text("#ftN", ""); ui.html(""); text("#ftD", bad ? y(`${bad} ${bad === 1 ? "THING NEEDS" : "THINGS NEED"} ATTENTION`, `${bad} ${bad === 1 ? "DING IS" : "DINGEN ZIJN"} NOG NIET GOED`) : y("EVERYTHING I COULD TEST WORKS", "ALLES WAT IK KON TESTEN WERKT"));
        say(y("THE REPORT HAS NO NAMES AND NO PHOTOS. SEND IT TO WHOEVER HELPS YOU.", "IN HET VERSLAG STAAN GEEN NAMEN EN GEEN FOTO'S. STUUR HET NAAR WIE JE HELPT.")); btns([["copy", y("COPY REPORT", "KOPIEER VERSLAG")], ["save", y("SAVE REPORT", "BEWAAR VERSLAG")], ...later.map(s => [s.key, pair(s.label, nl)])]);
        ui.act = async a => { if (a === "copy") say(await N.copy(out) ? y("COPIED", "GEKOPIEERD") : y("COPYING FAILED // USE SAVE", "KOPIËREN LUKTE NIET // KIES BEWAAR")); else if (a === "save") N.download("fieldtest.txt", new Blob([out], { type: "text/plain" })); };
        const k = await pressed(later.map(s => s.key)), r = k && await one(later.find(s => s.key === k)); if (!r) return out; res.set(r.name, r); list();
      }
    } finally { Object.assign(console, was); }
  }

  /* ---------- /fieldtest ---------- */
  function run() { if (people.some(p => p.type === "ADMIN")) play("FIELD TEST", LAPTOP); else print("REGISTER YOURSELF FIRST // /admin", "err"); }
  function choose() {
    const y = (e, n) => lang === "nl" ? n : e, b = (a, t, x) => `<button data-a="${a}"><b>${t}</b><span>${x}</span></button>`, m = N.modal("FIELD TEST", `<div class="big">${y("WHAT DO YOU WANT TO TEST?", "WAT WIL JE TESTEN?")}</div><div class="ftC">${
      b("phone", y("WHAT IS NEW, WITH YOUR PHONE", "WAT NIEUW IS, MET JE TELEFOON"), y("PREDICTIONS, MESSAGES ON YOUR PHONE, TYPING BACK AND GOD MODE. ABOUT 10 MINUTES. THIS SWITCHES CONTACT ON.", "VOORSPELLEN, BERICHTEN OP JE TELEFOON, TERUGTYPEN EN GOD MODE. ONGEVEER 10 MINUTEN. HIERMEE GAAT CONTACT AAN."))}${
      b("laptop", y("THIS LAPTOP", "DEZE LAPTOP"), y("CAMERA, RECOGNITION, NODDING AND MICROPHONE. ABOUT 3 MINUTES.", "CAMERA, HERKENNEN, KNIKKEN EN MICROFOON. ONGEVEER 3 MINUTEN."))}</div>`, { keep: UI.fieldtest.keep, leave: true });
    m.act = a => a === "phone" ? UI.fieldtest.phone() : run();
  }
  UI.fieldtest = { last: null, errs, play, phone: null, keep: null };      // phone en keep komen uit ui/phonetest.js. In de nep-Machine zijn die er niet, dan is er ook niets te kiezen
  UI.commands["/fieldtest"] = async args => { const a = (args && args[0] || "").toLowerCase(), F = UI.fieldtest; if (F.phone && /^(phone|telefoon)$/.test(a)) F.phone(); else if (!F.phone || a || !N.nobodyElse()) run(); else choose(); };      // kijkt er iemand mee, dan begint gewoon de ronde voor de laptop
})();
