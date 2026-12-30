// THE MACHINE // TOON (feature 124): /tone. Een kort bericht als piepjes: de ene laptop speelt het af, de andere verstaat het. Geen internet, geen account.
// Als geluidsbestand kan ook: dan zit het bericht in de piepjes van een telefoon. Bestaat alleen voor ADMIN, alleen aan het bureau.
(function () {
  "use strict";
  const UI = window.MachineUI, T = MachineCore.tone, X = MachineCore.crypt, N = UI.north, E = N.E;
  N.spy("/tone", "send a short secret message as sound to another laptop, no internet", async () => {
    const m = N.modal("SOUND MESSAGE", `<div class="tn"><div><div class="pnT">SEND</div><textarea id="tnT" maxlength="150" rows="3" placeholder="SHORT MESSAGE"></textarea><input id="tnP" ${N.hush} placeholder="PASSWORD (OPTIONAL, THE OTHER SIDE NEEDS IT TOO)"><label class="ax"><input type="checkbox" id="tnQ"> ALMOST INAUDIBLE (NOT EVERY SPEAKER CAN)</label><div class="rowb"><button data-a="play">PLAY IT</button><button data-a="save">SAVE AS SOUND FILE</button></div><div class="msg" id="tnM"></div></div>
      <div><div class="pnT">RECEIVE</div><div class="rowb"><button data-a="hear">LISTEN</button><button data-a="file">READ A SOUND FILE</button></div><div class="msg" id="tnR">NOTHING IS RECORDED // THE SOUND IS READ AND FORGOTTEN</div><div class="tnB"><i></i></div><div id="tnO"></div></div></div>`, { leave: true, draft: { id: "tone", cmd: "/cipher sound", f: ["#tnT"] } }), $$ = q => m.el.querySelector(q);
    let out = null, mic = null, last = ""; const say = (q, t, bad) => { $$(q).textContent = t; $$(q).className = "msg " + (bad ? "err" : ""); };
    function quiet() { if (out) { try { out.src.stop(); } catch {} out.ac.close().catch(() => {}); out = null; } } function deaf() { if (mic) { mic.stream.getTracks().forEach(t => t.stop()); mic.ac.close().catch(() => {}); mic = null; } }
    const w = setInterval(() => { if (!m.open()) { clearInterval(w); quiet(); deaf(); } }, 300);
    async function sound(fs) {
      const t = $$("#tnT").value.trim(), pw = $$("#tnP").value; if (!t) { say("#tnM", "TYPE A MESSAGE FIRST", 1); return null; } let b = T.enc(t), kind = 0; if (pw) { b = await X.seal(t, pw); kind = 1; }
      if (b.length > T.MAX) { say("#tnM", "TOO LONG // MAKE IT SHORTER", 1); return null; } return { x: T.render(b, fs, { kind, band: $$("#tnQ").checked ? "quiet" : "loud" }), n: b.length };
    }
    // wat er binnenkomt: gewone tekst meteen laten zien, versleuteld eerst het wachtwoord
    function arrived(e) {
      const id = X.b64(e.bytes); if (id === last && $$("#tnO").children.length) return; last = id; if (!e.kind) { const t = T.dec(e.bytes); if (t == null) return say("#tnR", "I HEARD IT, BUT IT IS NOT TEXT", 1); $$("#tnO").innerHTML = `<div class="big">${E(t)}</div>`; say("#tnR", "MESSAGE RECEIVED"); return; }
      say("#tnR", "A LOCKED MESSAGE CAME IN"); $$("#tnO").innerHTML = `<div class="rowb"><input id="tnK" ${N.hush} placeholder="PASSWORD"><button data-a="open">OPEN</button></div>`; $$("#tnK").focus();
      $$("#tnK").onkeydown = q => { if (q.key === "Enter") m.act("open"); };
    }
    function heard(l) { for (const e of l) { if (e.sync) say("#tnR", "I HEAR A MESSAGE..."); if (e.of) $$(".tnB i").style.width = Math.round(e.got / e.of * 100) + "%"; if (e.failed) say("#tnR", "NOT CLEAR // IT IS SENT TWICE, WAIT FOR THE SECOND"); if (e.bytes) arrived(e); } }
    async function hear() {
      if (mic) { deaf(); $$("[data-a=hear]").textContent = "LISTEN"; say("#tnR", "STOPPED"); return; } let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); const ac = new AudioContext(); await ac.audioWorklet.addModule("core/tone.js"); if (!m.open()) throw new Error("CLOSED");
        const node = new AudioWorkletNode(ac, "tone-in", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" }), ears = [T.listener(ac.sampleRate, "loud"), ...(ac.sampleRate >= 40000 ? [T.listener(ac.sampleRate, "quiet")] : [])]; let wait = [], n = 0;
        node.port.onmessage = e => { wait.push(e.data); n += e.data.length; if (n < 4096) return; const x = new Float32Array(n); let o = 0; for (const c of wait) { x.set(c, o); o += c.length; } wait = []; n = 0; for (const l of ears) heard(l.push(x)); };
        ac.createMediaStreamSource(stream).connect(node); if (ac.state === "suspended") await ac.resume(); mic = { stream, ac }; $$("[data-a=hear]").textContent = "STOP LISTENING"; say("#tnR", "LISTENING // PLAY THE MESSAGE ON THE OTHER LAPTOP OR PHONE NOW");
      } catch (e) { if (stream) stream.getTracks().forEach(t => t.stop()); if (m.open()) say("#tnR", `NO MICROPHONE // ${String(e.name || e).toUpperCase()}`, 1); }
    }
    m.act = async a => {
      if (a === "play") { if (out) { quiet(); $$("[data-a=play]").textContent = "PLAY IT"; return say("#tnM", "STOPPED"); } const ac = new AudioContext(), s = await sound(ac.sampleRate); if (!s || !m.open()) { ac.close(); return; } const b = ac.createBuffer(1, s.x.length, ac.sampleRate), src = ac.createBufferSource(); b.copyToChannel(s.x, 0); src.buffer = b; src.connect(ac.destination); await ac.resume(); src.start(); const me = out = { ac, src }; $$("[data-a=play]").textContent = "STOP"; say("#tnM", `PLAYING // ${Math.round(s.x.length / ac.sampleRate)} SECONDS // TURN THE VOLUME UP`); src.onended = () => { if (out !== me) return; quiet(); if (m.open()) { $$("[data-a=play]").textContent = "PLAY IT"; m.done(); say("#tnM", "SENT TWICE // DID IT ARRIVE?"); } }; }
      else if (a === "save") { const s = await sound(48000); if (s) { N.download("sound.wav", new Blob([T.wav(s.x, 48000)], { type: "audio/wav" })); m.done(); say("#tnM", "SAVED AS sound.wav // DO NOT SEND IT AS A VOICE NOTE, THAT CHANGES THE SOUND"); } }
      else if (a === "hear") hear(); else if (a === "file") { const f = await N.pick("audio/*"); if (!f) return; say("#tnR", "READING..."); try { const ac = new OfflineAudioContext(1, 1, 48000), b = await ac.decodeAudioData(await f.arrayBuffer()), r = T.read(b.getChannelData(0), b.sampleRate); last = ""; if (r) arrived(r); else say("#tnR", "NO MESSAGE IN THIS SOUND", 1); } catch { say("#tnR", "THIS FILE IS NOT A SOUND I CAN READ", 1); } }
      else if (a === "open") { const t = await X.open(X.unb64(last), $$("#tnK").value); if (t == null) return say("#tnR", "WRONG PASSWORD", 1); $$("#tnO").innerHTML = `<div class="big">${E(t)}</div>`; say("#tnR", "MESSAGE OPENED"); }
    };
    $$("#tnT").focus();
  });
})();
