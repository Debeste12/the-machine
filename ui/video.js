// THE MACHINE // VIDEOBERICHT (feature 127): /video kade neemt een filmpje op van hooguit een minuut. Zit Kade daarna alleen aan het bureau, dan mag die het afspelen en
// meteen terugpraten. Komt er iemand bij, dan stopt het. Na het kijken is het filmpje echt weg (core/video.js) en ziet de afzender wanneer het bekeken is.
(function () {
  "use strict";
  const UI = window.MachineUI, V = MachineCore.video, N = UI.north, E = N.E, KEY = "machine.video"; let st = store.get(KEY, null); if (!st || !Array.isArray(st.list)) st = { seq: 0, list: [] }; const save = () => store.set(KEY, st);
  const db = (how, f) => new Promise((ok, no) => { const q = indexedDB.open("machine-video", 1); q.onupgradeneeded = () => q.result.createObjectStore("v"); q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction("v", how), r = f(t.objectStore("v")); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }; });
  // filmpjes zonder sleutel zijn onleesbaar en kunnen weg. Niet in de nep-Machine en niet als er iets op slot staat: dan horen ze bij de echte gegevens
  const sweep = async () => { if (V.prune(st, Date.now())) save(); if (simActive || UI.locker.get().box) return; const ok = new Set(V.open(st).map(x => x.id)); for (const k of await db("readonly", s => s.getAllKeys())) if (!ok.has(k)) await db("readwrite", s => s.delete(k)); };
  const tidy = () => sweep().catch(e => console.warn("video", e.name)); setTimeout(tidy, 3000); UI.hourly.push(tidy);
  const span = s => `${Math.max(1, Math.round(s))} S`;

  function record(p, from) {
    const m = N.modal(`VIDEO MESSAGE FOR ${pName(p)}`, `<div class="vm"><video muted playsinline autoplay></video><div class="vmT"></div><div class="rowb"></div><div class="msg"></div></div>`), v = m.el.querySelector("video"), T = m.el.querySelector(".vmT"), say = (t, bad) => { const e = m.el.querySelector(".msg"); e.textContent = t; e.className = "msg" + (bad ? " err" : ""); }, bar = h => { m.el.querySelector(".rowb").innerHTML = h; };
    let mic = null, track = null, rec = null, blob = null, sec = 0, url = "", step = "ready"; const feed = deskFeed(), drop = () => { if (rec && rec.state !== "inactive") rec.stop(); if (track) track.stop(); if (mic) mic.getTracks().forEach(t => t.stop()); mic = track = null; if (url) URL.revokeObjectURL(url); url = ""; }, close0 = m.close; m.close = () => { step = "gone"; drop(); close0(); };
    const live = () => { step = "ready"; blob = null; if (url) URL.revokeObjectURL(url); url = ""; v.src = ""; v.removeAttribute("src"); v.controls = false; v.muted = true; v.srcObject = feed.stream; v.classList.toggle("mir", !!feed.mirror); v.play().catch(() => {}); T.textContent = ""; bar(`<button data-a="rec">RECORD</button>`); say(`UP TO ${V.SECS} SECONDS. ONLY ${pName(p)} GETS TO SEE IT, ALONE AT THE DESK, ONCE.`); };
    async function start() {
      step = "count"; bar(""); if (!mic) try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { say("NO MICROPHONE // THIS WILL BE A SILENT MESSAGE", true); } if (step !== "count") return drop(); for (let i = 3; i > 0; i--) { T.textContent = i; await sleep(700); if (step !== "count") return; }
      const type = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)), src = feed.stream.getVideoTracks()[0]; if (!type || !src) { T.textContent = ""; say("THIS BROWSER CANNOT RECORD VIDEO", true); return; }
      if (track) track.stop(); track = src.clone(); const parts = [], r = rec = new MediaRecorder(new MediaStream([track, ...(mic ? mic.getAudioTracks() : [])]), { mimeType: type, videoBitsPerSecond: 1e6, audioBitsPerSecond: 64000 }); r.ondataavailable = e => e.data.size && parts.push(e.data);
      const t0 = Date.now(); step = "rec"; r.start(500); bar(`<button data-a="stop">STOP</button>`); const iv = setInterval(() => { const s = (Date.now() - t0) / 1000; T.textContent = `REC ${Math.floor(s)} / ${V.SECS}`; if (s >= V.SECS) stop(); }, 200);
      r.onstop = () => { clearInterval(iv); if (track) track.stop(); track = null; if (step === "gone") return; sec = (Date.now() - t0) / 1000; blob = new Blob(parts, { type: type.split(";")[0] }); step = "look"; T.textContent = span(sec); v.srcObject = null; v.classList.remove("mir"); v.muted = false; v.controls = true; v.src = url = URL.createObjectURL(blob); bar(`<button data-a="send">SEND TO ${E(pName(p))}</button><button data-a="again">AGAIN</button>`); say("LOOK AT IT FIRST, OR SEND IT RIGHT AWAY."); };
    }
    const stop = () => { if (rec && rec.state === "recording") rec.stop(); };
    async function send() {
      step = "send"; bar(""); say("ENCRYPTING..."); const id = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      try { const k = await V.lock(await blob.arrayBuffer()); await db("readwrite", s => s.put(k.data, id)); const r = V.add(st, { id, to: p.id, toName: pName(p), from: from.id, fromName: from.name, at: Date.now(), sec: Math.round(sec), key: k.key, iv: k.iv, mime: blob.type }); if (r.err) { await db("readwrite", s => s.delete(id)); throw new Error(r.err); } if (!save()) { st.list.pop(); await db("readwrite", s => s.delete(id)); throw new Error("NO ROOM LEFT"); } print(`VIDEO #${r.x.nr} FOR ${r.x.toName} // ${span(sec)} // WAITING UNTIL I SEE THEM ALONE`, "ok"); m.close(); }
      catch (e) { step = "look"; bar(`<button data-a="send">TRY AGAIN</button>`); say(String(e.message || e).toUpperCase(), true); }
    }
    m.act = a => { if (a === "rec" && step === "ready") start(); else if (a === "stop") stop(); else if (a === "again") live(); else if (a === "send" && step === "look") send(); }; live(); m.stop = stop;
  }

  /* ---------- bezorgen ---------- */
  let cand = null, since = 0, showing = false;
  const free = () => terminalReady && !busy && !pendingSecret && !N.open && !cOpen && mode !== "STANDBY" && !(UI.drops && UI.drops.showing()) && !(UI.cover && UI.cover.up());
  setInterval(() => {
    if (showing || !st.list.length || !free()) { cand = null; return; } const l = deskFaces(), p = l && l.length === 1 ? l[0].person : null; if (!p || /THREAT/.test(p.type) || !aloneAtDesk(p)) { cand = null; return; }
    if (cand !== p.id) { cand = p.id; since = Date.now(); return; } if (Date.now() - since < 2000) return; const x = V.next(st, p.id, Date.now()); if (x) offer(x, p);
  }, 400);
  function offer(x, p) {
    showing = true; let v = null, url = "", ended = false, away = 0, held = false; const who = x.from && personById(x.from) ? pName(personById(x.from)) : x.fromName;
    const m = N.modal(`VIDEO MESSAGE FOR ${pName(p)}`, `<div class="vm"><div class="big">${E(who)} LEFT YOU A MESSAGE</div><div class="msg">${N.day(x.at)} ${N.hm(x.at)} // ${span(x.sec)} // IT DISAPPEARS AFTER YOU HAVE SEEN IT</div><div class="rowb"><button data-a="play">PLAY</button><button data-a="later">LATER</button></div></div>`, { keep: () => aloneAtDesk(p) }), box = m.el.querySelector(".vm"), c0 = m.close;
    const iv = setInterval(() => { const ok = aloneAtDesk(p); away = ok ? 0 : away + 1; if (v && !ended) { if (away >= 2 && !v.paused) { v.pause(); held = true; } else if (ok && held) { held = false; v.play().catch(() => {}); } } if (away > 60) m.close(); }, 300);   // 18 s weg: dicht, en het bericht blijft liggen
    m.close = () => { clearInterval(iv); if (UI.nod) UI.nod.ask(null); if (v) v.pause(); if (url) URL.revokeObjectURL(url); if (!ended && x.state === "wait") { x.later = Date.now() + 10 * 60000; save(); } showing = false; cand = null; c0(); };
    async function play() {
      if (v) return; if (UI.nod) UI.nod.ask(null); const data = await db("readonly", s => s.get(x.id)).catch(() => null), raw = data && await V.unlock(x, data); if (!m.open()) return; if (!raw) { ended = true; st.list = st.list.filter(y => y !== x); save(); box.innerHTML = `<div class="msg err">THIS MESSAGE IS DAMAGED. I REMOVED IT.</div>`; return; }
      box.innerHTML = `<video playsinline></video><div class="rowb"></div><div class="msg"></div>`; v = box.querySelector("video"); v.src = url = URL.createObjectURL(new Blob([raw], { type: x.mime })); const msg = box.querySelector(".msg");
      v.onended = () => { if (!ended) { ended = true; V.seen(st, x.id, Date.now()); save(); db("readwrite", s => s.delete(x.id)).catch(() => {}); } msg.textContent = "CLOSE THIS WINDOW AND IT IS GONE."; const back = x.from && personById(x.from); box.querySelector(".rowb").innerHTML = `${back && back !== p ? `<button data-a="answer">ANSWER ${E(pName(back))}</button>` : ""}<button data-a="again">ONCE MORE</button><button data-a="close">DONE</button>`; };
      v.onerror = () => { msg.className = "msg err"; msg.textContent = "THIS BROWSER CANNOT PLAY IT"; }; await v.play().catch(() => { v.controls = true; });
    }
    m.act = a => { if (a === "play") play(); else if (a === "later") m.close(); else if (a === "again") { v.currentTime = 0; v.play().catch(() => {}); } else if (a === "answer") { const b = personById(x.from); m.close(); if (b) record(b, { id: p.id, name: pName(p) }); } };
    if (UI.nod) UI.nod.ask({ yes: () => m.open() && play(), no: () => m.open() && !v && m.close() });
  }

  UI.commands["/video"] = async args => {
    const role = currentRole(), sp = speaker(), me = sp && sp.person, a = args.join(" ").trim(), off = /^#?(\d+)\s+(off|uit|delete|weg)$/i.exec(a), admin = role === "ADMIN" || role === "TEMP ADMIN"; if (!MachineCore.drops.maySend(role)) { print(denied(role), "err"); return; }
    const list = V.mine(st, me ? me.id : "-", admin);
    if (off) { const x = list.find(x => x.nr === +off[1]); if (!x) { print("NO SUCH VIDEO MESSAGE OF YOURS", "err"); return; } st.list = st.list.filter(y => y !== x); save(); await sweep().catch(() => {}); print(`VIDEO #${x.nr} REMOVED`, "ok"); return; }
    if (!a) { print(`VIDEO MESSAGES // ${list.length}   (/video <name> | <nr> off)`, "ok"); for (const x of list.slice(-15)) print(`  #${x.nr}  ${x.fromName} > ${x.toName}  ${N.day(x.at)} ${N.hm(x.at)}  ${x.state === "seen" ? `WATCHED ${N.day(x.seenAt)} ${N.hm(x.seenAt)}` : "WAITING"}`, "machine"); return; }
    const p = resolvePerson(args).p; if (!p) { print(`UNKNOWN SUBJECT: ${a.toUpperCase()} // /video <name>`, "err"); return; } if (me === p) { print("THAT IS YOU. FOR LATER YOU HAVE /capsule", "warn"); return; } if (/THREAT/.test(p.type)) { print(`${p.type} WILL NOT RECEIVE IT`, "err"); return; }
    const f = deskFeed(); if (!f || !f.stream) { print("NO CAMERA", "err"); return; } record(p, { id: me ? me.id : (people.find(q => q.type === "ADMIN") || {}).id || null, name: me ? pName(me) : "ADMIN" });
  };
  UI.video = { state: () => st, db };
})();
