// THE MACHINE // AGENTENTELEFOON (feature 126): /burner new geeft een QR-code. De telefoon wordt een rekenmachine (calc.html) die ook echt rekent; met je geheime code
// en = gaat de lijn open: live camera's, wie er is, berichten, scherm afdekken, standby en alles op slot. Code achterstevoren = telefoon wist zichzelf en je hoort het hier.
// Loopt over dezelfde versleutelde verbinding als de telefooncamera. Alles wat er gebeurt meldt ze pas als je alleen bent, nooit in het gewone logboek. Rekenwerk: core/burner.js.
(function () {
  "use strict";
  const UI = window.MachineUI, B = MachineCore.burner, R = MachineCore.remote, N = UI.north, E = N.E, KEY = "machine.burner", links = new Map(); let db = store.get(KEY, null), wait = null, win = null;
  if (decoyActive) return;                                          // de nep-Machine weet van niets
  if (!db || typeof db !== "object") db = {}; for (const k of ["list", "out", "box"]) if (!Array.isArray(db[k])) db[k] = [];
  const y = (en, nl) => lang === "nl" ? nl : en, link = (p, key, i, n) => B.link(p, key, i.code, n, lang === "nl");
  // box: wat jij nog moet horen of al gehoord hebt { t, name, kind: "msg" | "log" | "burn", text, told }
  const save = () => store.set(KEY, db), send = (l, b) => { try { if (l.chan.readyState === "open") { l.chan.send(JSON.stringify({ rc: { b } })); return true; } } catch {} return false; };
  const note = (l, kind, text) => { db.box.push({ t: Date.now(), name: l.dev.name, kind, text, told: kind === "log" }); db.box = db.box.slice(-B.KEEP); save(); if (win) win.fill(); };
  function status() { const s = UI.presentIds ? [...UI.presentIds()].map(personById).filter(Boolean).map(pName) : [], un = feeds.reduce((n, f) => n + (f === mainFeed ? faces.filter(x => !x.ghost) : f.hits || []).filter(x => !x.person).length, 0); return { who: s, unknown: un, mode, cover: !!(UI.cover && UI.cover.up()), cams: feeds.map(f => f.tag), seal: !!UI.locker.get().pub }; }
  function frame(f) { const v = f.vid; if (!v || !v.videoWidth || v.readyState < 2) return null; const c = document.createElement("canvas"); c.width = 480; c.height = Math.round(480 * v.videoHeight / v.videoWidth); const g = c.getContext("2d"); if (f.mirror) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(v, 0, 0, c.width, c.height); for (const q of [.55, .35, .2]) { const s = c.toDataURL("image/jpeg", q); if (s.length < 60000) return s; } return null; }
  const post = l => { const mine = db.out.filter(x => x.to === l.dev.h); if (!mine.length) return; for (const x of mine) if (send(l, { msg: { t: x.t, text: x.text } })) db.out.splice(db.out.indexOf(x), 1); save(); if (win) win.fill(); };

  const chan0 = UI.remoteChan, msg0 = UI.remoteMsg;
  UI.remoteChan = (chan, name) => { links.set(chan, { chan, dev: null, ok: R.limiter(), cam: null, since: 0 }); chan.addEventListener("close", () => { links.delete(chan); if (win) win.fill(); }); if (chan0) chan0(chan, name); };
  UI.remoteMsg = async (chan, raw) => { if (!raw || !raw.b) return msg0 && msg0(chan, raw); const l = links.get(chan), m = B.read(raw.b); if (l && m && l.ok(Date.now())) await hear(l, m); };
  async function hear(l, m) {
    if ("hi" in m) {
      const h = m.hi && await R.hash(m.hi);
      if (wait && h === wait.h && Date.now() < wait.until && !m.burn) { const t = R.token(); l.fresh = { name: wait.name, h: await R.hash(t), made: Date.now(), last: Date.now(), addr: wait.addr }; send(l, { token: t }); return; }   // pas echt als de telefoon hem bewaard heeft
      const d = db.list.find(x => x.h === h); if (!d) { send(l, { ok: false }); return; } l.dev = d; d.last = Date.now();
      if (m.burn) { gone(d); note(l, "burn", "WAS OPENED WITH THE REVERSED CODE. SOMEONE FORCED IT. THE PHONE IS EMPTY AND LOCKED OUT."); l.dev = null; send(l, { ok: false }); return; }
      save(); note(l, "log", "OPENED THE LINE"); send(l, { st: status() }); post(l); return;
    }
    if (m.saved) { if (!l.fresh) return; db.list = db.list.filter(x => x.name !== l.fresh.name).concat(l.fresh).slice(-5); wait = null; save(); l.dev = l.fresh; l.fresh = null; note(l, "log", "WAS PAIRED"); l.dev = null; if (win && win.qr) { win.close(); print("FIELD PHONE READY // IT IS A CALCULATOR UNTIL YOU TYPE YOUR CODE AND =", "ok"); } return; }
    if (!l.dev) return; const say = text => send(l, { text });
    if (m.do === "look") { const f = feeds.find(x => x.tag === m.cam); if (!f) return void send(l, { eye: y("THIS CAMERA IS GONE", "DEZE CAMERA IS WEG") }); l.cam = f.tag; l.since = Date.now(); note(l, "log", `WATCHED ${N.cam(f.tag)}`); }
    else if (m.do === "stop") l.cam = null;
    else if (m.do === "msg") { note(l, "msg", m.text); say(`${y("YOU", "JIJ")}: ${m.text}`); }
    else if (m.do === "cover") { if (!UI.cover.up()) UI.cover.show("REMOTE"); note(l, "log", "COVERED THE SCREEN"); say(y("SCREEN COVERED", "SCHERM AFGEDEKT")); }
    else if (m.do === "standby" || m.do === "wake") { setMode(m.do === "wake" ? "MONITORING" : "STANDBY"); note(l, "log", m.do === "wake" ? "WOKE ME UP" : "PUT ME ON STANDBY"); send(l, { st: status() }); }
    else if (m.do === "burn") { const d = l.dev; gone(d); note(l, "log", "WAS WIPED BY ITS OWNER"); l.dev = null; }
    else if (m.do === "seal") { note(l, "log", "LOCKED EVERYTHING"); if (!UI.locker.get().pub) return void say(y("FIRST TYPE /seal ON YOUR LAPTOP", "TYP EERST EEN KEER /seal OP JE LAPTOP")); say(y("LOCKING EVERYTHING. THIS LINE DROPS NOW.", "ALLES GAAT OP SLOT. DEZE LIJN VALT NU WEG.")); await sleep(400); if (!await UI.sealNow()) say(y("LOCKING FAILED", "OP SLOT ZETTEN MISLUKT")); }
  }
  const gone = d => { db.list = db.list.filter(x => x !== d); db.out = db.out.filter(x => x.to !== d.h); save(); for (const l of links.values()) if (l.dev === d) l.cam = null; };

  // live beeld: elke 0,4 s een plaatje, alleen als het vorige weg is; na drie minuten stopt het vanzelf
  setInterval(() => { for (const l of links.values()) { if (!l.dev || !l.cam) continue; if (Date.now() - l.since > 180000) { l.cam = null; send(l, { eye: y("STOPPED AFTER THREE MINUTES", "GESTOPT NA DRIE MINUTEN") }); continue; } if (l.chan.bufferedAmount > 90000) continue; const f = feeds.find(x => x.tag === l.cam), img = f && frame(f); if (img) send(l, { img, cam: l.cam }); else if (!f) { l.cam = null; send(l, { eye: y("THIS CAMERA IS GONE", "DEZE CAMERA IS WEG") }); } } }, 400);
  let was = ""; setInterval(() => { if (![...links.values()].some(l => l.dev)) return; const s = status(), k = JSON.stringify(s); if (k === was) return; was = k; for (const l of links.values()) if (l.dev) send(l, { st: s }); }, 1500);
  UI.listeners.push(e => { if (e.sev >= 2) for (const l of links.values()) if (l.dev) send(l, { al: { t: e.ts, text: e.text } }); });
  // jij hoort het pas als je alleen bent
  setInterval(() => { if (!terminalReady || busy || pendingSecret || mode === "STANDBY" || !N.adminAlone()) return; const l = db.box.filter(x => !x.told); if (!l.length) return; for (const x of l) { x.told = true; N.mine(`${N.hm(x.t)} ${x.name} // ${x.text}`, x.kind === "burn" ? "err" : "warn"); UI.card.push({ title: x.kind === "burn" ? "PHONE BURNED" : `FROM ${x.name}`, name: x.text, color: x.kind === "burn" ? "var(--red)" : undefined, ms: x.kind === "burn" ? 60000 : 20000 }); } save(); }, 2000);

  async function pair(n) {
    let i = null; try { i = await (await fetch("signal/info", { cache: "no-store" })).json(); } catch {} const P = B.places(i); if (!P.length) { print("NO ADDRESS FOR A PHONE // START ME WITH start.bat", "err"); return; }
    const key = R.token(), h = await R.hash(key), m = win = N.modal("FIELD PHONE // SCAN THIS WITH YOUR PHONE", `<div class="qr"><canvas></canvas><div><div class="big">${E(n)}</div><div class="rowb">${P.map((p, k) => `<button data-a="p${k}">${p.label}</button>`).join("")}</div><div class="msg"></div><div class="msg">1. SCAN IT AND PUT THE PAGE ON YOUR HOME SCREEN<br>2. OPEN IT THERE AND CHOOSE A SECRET CODE<br>3. FROM THEN ON IT IS A CALCULATOR. YOUR CODE AND = OPENS THE LINE<br>4. YOUR CODE BACKWARDS WIPES THE PHONE AND WARNS ME</div><div class="msg">WORKS ONCE, FOR 10 MINUTES. DO NOT LET ANYONE ELSE SCAN IT.</div></div></div>`, { keep: () => N.nobodyElse() });
    m.qr = true; m.fill = () => {}; const t = m.el.querySelector(".msg"), show = k => { const p = P[k]; wait = { name: n, h, until: Date.now() + B.OPEN, addr: p.url }; UI.qr.draw(m.el.querySelector("canvas"), link(p, key, i, n)); [...m.el.querySelectorAll("[data-a^=p]")].forEach((b, j) => { b.style.background = j === k ? "var(--yellow)" : ""; b.style.color = j === k ? "#000" : ""; }); t.textContent = p.fixed ? (p.label === "TAILSCALE" ? "WORKS EVERYWHERE, IF TAILSCALE RUNS ON YOUR PHONE. THE PHONE HAS TO TRUST MY CERTIFICATE ONCE (/cams)." : "ONLY AT HOME. THE PHONE HAS TO TRUST MY CERTIFICATE ONCE (/cams). THIS ADDRESS USUALLY STAYS THE SAME.") : "HOME AND AWAY, NO CERTIFICATE. THE ADDRESS CHANGES EVERY TIME I RESTART: THEN SCAN A NEW CODE."; };
    m.act = a => { if (/^p\d$/.test(a)) show(+a[1]); }; show(0); const c = m.close; m.close = () => { win = null; c(); }; UI.burner.last = link(P[0], key, i, n);
  }
  async function open() {
    let to = db.list[0] && db.list[0].name, sure = "", i = null; const m = win = N.modal("FIELD PHONES", `<div class="bn"><div id="bnL"></div><div id="bnW" hidden><textarea rows="3" maxlength="400" placeholder="secret message"></textarea><button data-a="send">SEND</button><div class="msg">IT WAITS HERE UNTIL THE PHONE OPENS THE LINE. THERE IT DISAPPEARS AFTER A MINUTE.</div></div><div id="bnB"></div></div>`, { keep: () => N.nobodyElse(), draft: { id: "burner", cmd: "/burner", f: ["textarea"] } }), q = s => m.el.querySelector(s), c = m.close; m.close = () => { win = null; c(); };
    m.fill = () => {
      const on = d => [...links.values()].some(l => l.dev === d && l.chan.readyState === "open"), old = d => i && d.addr && !B.places(i).some(p => p.url === d.addr);
      q("#bnL").innerHTML = db.list.map(d => `<div class="ky"><div><b>${E(d.name)}</b>${on(d) ? "LINE OPEN NOW" : old(d) ? "MY ADDRESS CHANGED // MAKE A NEW CODE" : `LAST ${N.day(d.last)} ${N.hm(d.last)}`}</div><button data-a="to" data-n="${E(d.name)}"${d.name === to ? ` style="background:var(--yellow);color:#000"` : ""}>WRITE</button><div><button data-a="again" data-n="${E(d.name)}">NEW CODE</button> <button data-a="rm" data-n="${E(d.name)}">${sure === d.name ? "SURE?" : "REMOVE"}</button></div></div>`).join("") || `<div class="msg">NO PHONES YET // /burner new</div>`;
      q("#bnW").hidden = !db.list.length; const n = db.out.length; q("#bnB").innerHTML = `${n ? `<div class="msg">${n} MESSAGE${n > 1 ? "S" : ""} WAITING FOR A PHONE</div>` : ""}${db.box.slice(-14).reverse().map(x => `<div class="cp"><b>${N.day(x.t)} ${N.hm(x.t)} ${E(x.name)}</b> ${E(x.text)}</div>`).join("")}${db.box.length ? `<button data-a="clear">ERASE THIS LIST</button>` : ""}`;
    };
    m.act = (a, b) => {
      const n = b.dataset.n; if (a === "again") return void pair(n); if (a === "to") to = n; if (a === "clear") { db.box = []; save(); }
      if (a === "rm") { if (sure !== n) sure = n; else { const d = db.list.find(x => x.name === n); gone(d); for (const l of links.values()) if (l.dev === d) { send(l, { ok: false }); l.dev = null; } sure = ""; to = db.list[0] && db.list[0].name; } } else sure = "";
      if (a === "send") { const t = q("textarea"), text = t.value.trim(), d = db.list.find(x => x.name === to); if (!text || !d) return; db.out.push({ to: d.h, t: Date.now(), text }); db.out = db.out.slice(-B.KEEP); save(); t.value = ""; m.done(); for (const l of links.values()) if (l.dev === d) post(l); }
      m.fill();
    };
    m.fill(); try { i = await (await fetch("signal/info", { cache: "no-store" })).json(); if (m.open()) m.fill(); } catch {}
  }
  N.spy("/burner", "your phone becomes a calculator with a secret line behind it", async args => { const a = (args[0] || "").toLowerCase(); if (a === "new" || a === "nieuw") return pair(B.name(args.slice(1).join(" ")) || "PHONE"); if (a) { print("USAGE: /burner   /burner new [name]", "warn"); return; } await open(); });
  UI.burner = { db: () => db, links: () => links, wait: () => wait, last: "" };
})();
