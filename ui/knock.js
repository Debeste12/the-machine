// THE MACHINE // GEHEIME KLOP (feature 49): een ritme op het bureau als stil commando.
// - /knock learn: drie keer je ritme tikken -> patroon (core/knock.js). Daarna staat de klop aan.
// - Aan: de microfoon luistert continu, alleen naar korte tikken (geen opname, geen Whisper, niets naar de server).
// - Klop herkend EN de DESK-camera ziet de ADMIN: STANDBY aan, of (in STANDBY) terug naar de mode van daarvoor.
//   Zonder ADMIN aan het bureau gebeurt er niets (alleen KNOCK REJECTED in de debuglog).
// - Bevestiging: alleen een klein knipperend puntje rechtsonder, geen geluid, geen tekst.
// - /knock on|off|status|clear. Standaard uit.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.knock;
  const KEY = "machine.knock";
  const load = () => { const v = store.get(KEY, null); return v && typeof v === "object" ? v : { on: false, pattern: null }; };
  let cfg = load();
  const save = () => store.set(KEY, cfg);
  const nl = () => lang === "nl";

  // ---------- puntje ----------
  const css = document.createElement("style");
  css.textContent = `#knockDot { position: fixed; right: 6px; bottom: 6px; width: 5px; height: 5px; border-radius: 50%; z-index: 50; pointer-events: none; opacity: 0; background: var(--green); }
#knockDot.ok { animation: knockBlink .9s steps(2) 1; }
@keyframes knockBlink { 0%, 100% { opacity: 0; } 25%, 75% { opacity: 0; } 12%, 62% { opacity: .9; } }`;
  document.head.appendChild(css);
  const dot = document.createElement("div"); dot.id = "knockDot"; document.body.appendChild(dot);
  function blink() { dot.classList.remove("ok"); void dot.offsetWidth; dot.classList.add("ok"); }

  // ---------- microfoon ----------
  let mic = null;           // { stream, ac, node, det }
  let sink = null;          // tijdens /knock learn: reeksen gaan hierheen in plaats van naar de actie
  let micErr = "", heard = 0, last = "-", peak = 0;   // peak: hardste geluid sinds de vorige /knock status
  const listener = new K.Listener();
  async function startMic() {
    if (mic) return true;
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const ac = new AudioContext(), src = ac.createMediaStreamSource(stream);
      // luisteren op de audio-thread (core/knock.js als AudioWorklet): gezichtsherkenning op de pagina kan geen tikken laten vallen
      await ac.audioWorklet.addModule("core/knock.js");
      const node = new AudioWorkletNode(ac, "knock-detector", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" });
      const det = { frame: 0 };
      node.port.onmessage = ({ data }) => {
        if (data.taps) for (const t of data.taps) { listener.tap(t); heard++; if (sink && sink.onTap) sink.onTap(); }
        if (data.now != null) {
          det.frame = data.now / K.CFG.frameMs; if (data.peak > peak) peak = data.peak;
          const seq = listener.tick(data.now);
          if (seq) sink ? sink.onSeq(seq) : onSeq(seq);
        }
      };
      src.connect(node);
      mic = { stream, ac, node, det }; micErr = "";
      if (ac.state === "suspended") resumeOnInput(ac);
      debugLog("KNOCK MIC ON");
      return true;
    } catch (e) {
      if (stream) stream.getTracks().forEach(t => t.stop());
      micErr = e.name || String(e); debugLog(`KNOCK MIC FAILED ${micErr}`); return false;
    }
  }
  function stopMic() {
    if (!mic) return;
    try { mic.node.disconnect(); mic.stream.getTracks().forEach(t => t.stop()); mic.ac.close(); } catch {}
    mic = null; listener.clear(); debugLog("KNOCK MIC OFF");
  }
  // de browser start geluid pas na een klik of toets op de pagina
  function resumeOnInput(ac) {
    const go = () => { ac.resume(); removeEventListener("pointerdown", go, true); removeEventListener("keydown", go, true); };
    addEventListener("pointerdown", go, true); addEventListener("keydown", go, true);
  }

  // ---------- de actie ----------
  let before = "MONITORING";
  function onSeq(seq) {
    if (seq.length < K.CFG.minTaps || !cfg.on || !cfg.pattern) return;
    const m = K.match(cfg.pattern, seq);
    if (!m.ok) { last = `REJECTED RHYTHM (${seq.length})`; debugLog(`KNOCK REJECTED RHYTHM ${seq.length} TAPS`); return; }
    if (!adminOnDesk()) { last = "REJECTED NO ADMIN"; debugLog("KNOCK REJECTED NO ADMIN"); return; }
    let to;
    if (mode === "STANDBY") to = before === "STANDBY" ? "MONITORING" : before;
    else { before = autoDefense ? prevMode : mode; to = "STANDBY"; }
    setMode(to);
    // stil: de HUD-tekst van setMode meteen weer weg
    clearTimeout(hudTimer); $("hudMsg").textContent = "";
    blink(); last = `ACCEPTED -> ${to}`; debugLog(`KNOCK ACCEPTED -> ${to}`);
  }

  // ---------- /knock learn ----------
  const TAKES = 3, TAKE_MS = 15000;
  function oneTake() {
    return new Promise(res => {
      const timer = setTimeout(() => { sink = null; res(null); }, TAKE_MS);
      listener.clear();
      sink = { onTap: () => hudMessage("•", "var(--green)", 400), onSeq: seq => { if (seq.length < 2) return; clearTimeout(timer); sink = null; res(seq); } };
    });
  }
  async function learnFlow() {
    if (!(await startMic())) { print(nl() ? `GEEN MICROFOON (${micErr})` : `NO MICROPHONE (${micErr})`, "err"); return; }
    if (mic.ac.state === "suspended") await mic.ac.resume().catch(() => {});
    busy = true;
    const takes = [];
    try {
      print(nl() ? "GEHEIME KLOP // TIK JE RITME OP HET BUREAU, MINSTENS 4 TIKKEN. DAARNA EVEN STIL." : "SECRET KNOCK // TAP YOUR RHYTHM ON THE DESK, AT LEAST 4 TAPS. THEN STAY QUIET.", "ok");
      for (let i = 0; takes.length < TAKES && i < TAKES + 2; i++) {
        print(`${nl() ? "KEER" : "TAKE"} ${takes.length + 1}/${TAKES}...`, "warn");
        const seq = await oneTake();
        if (!seq) { print(nl() ? "NIETS GEHOORD." : "NOTHING HEARD.", "sys"); continue; }
        if (takes.length && seq.length !== takes[0].length) { print(nl() ? `${seq.length} TIKKEN GEHOORD, EERDER ${takes[0].length}. NOG EEN KEER.` : `HEARD ${seq.length} TAPS, BEFORE ${takes[0].length}. AGAIN.`, "err"); continue; }
        takes.push(seq);
        print(`  ${seq.length} ${nl() ? "TIKKEN" : "TAPS"}`, "sys");
      }
      if (takes.length < TAKES) { print(nl() ? "NIET GELUKT. PROBEER /knock learn OPNIEUW." : "FAILED. TRY /knock learn AGAIN.", "err"); return; }
      const p = K.learn(takes);
      if (p.error) {
        const why = { SHORT: nl() ? "MINSTENS 4 TIKKEN NODIG" : "AT LEAST 4 TAPS NEEDED",
                      GAP: nl() ? "EEN PAUZE IS TE LANG (MAX 1,5 S)" : "ONE PAUSE IS TOO LONG (MAX 1.5 S)",
                      UNSTEADY: nl() ? "DRIE KEER EEN ANDER RITME" : "THREE DIFFERENT RHYTHMS",
                      COUNT: nl() ? "STEEDS EEN ANDER AANTAL TIKKEN" : "DIFFERENT NUMBER OF TAPS EACH TIME" }[p.error];
        print(`${nl() ? "NIET OPGESLAGEN" : "NOT STORED"} // ${why}`, "err"); return;
      }
      cfg = { on: true, pattern: p }; save();
      if (p.even) print(nl() ? "LET OP: GELIJKMATIG TIKKEN IS MAKKELIJK NA TE DOEN. EEN RITME MET PAUZES IS VEILIGER." : "NOTE: EVEN TAPPING IS EASY TO COPY. A RHYTHM WITH PAUSES IS SAFER.", "warn");
      print(nl() ? `GEHEIME KLOP OPGESLAGEN (${p.n} TIKKEN) EN AAN. KLOP = STANDBY AAN/UIT, ALLEEN MET ADMIN AAN HET BUREAU.` : `SECRET KNOCK STORED (${p.n} TAPS) AND ON. KNOCK = STANDBY ON/OFF, ADMIN AT THE DESK ONLY.`, "ok");
      debugLog(`KNOCK LEARNED ${p.n} TAPS`);
    } finally { sink = null; busy = false; listener.clear(); }
  }

  UI.commands["/knock"] = async args => {
    const v = (args[0] || "status").toLowerCase();
    if (v === "learn" || v === "leer") return learnFlow();
    if (v === "on" || v === "aan") {
      if (!cfg.pattern) { print(nl() ? "NOG GEEN KLOP GELEERD. GEBRUIK /knock learn." : "NO KNOCK LEARNED YET. USE /knock learn.", "warn"); return; }
      cfg.on = true; save();
      if (!(await startMic())) { print(nl() ? `GEEN MICROFOON (${micErr})` : `NO MICROPHONE (${micErr})`, "err"); return; }
    } else if (v === "off" || v === "uit") { cfg.on = false; save(); stopMic(); }
    else if (v === "clear" || v === "wis") { cfg = { on: false, pattern: null }; save(); stopMic(); print(nl() ? "GEHEIME KLOP GEWIST." : "SECRET KNOCK ERASED.", "ok"); return; }
    else if (v !== "status") { print(nl() ? "GEBRUIK: /knock learn|on|off|status|clear" : "USAGE: /knock learn|on|off|status|clear", "warn"); return; }
    const state = cfg.on ? (mic ? (mic.ac.state === "suspended" ? (nl() ? "AAN (WACHT OP EEN KLIK OF TOETS)" : "ON (WAITING FOR A CLICK OR KEY)") : (nl() ? "AAN, LUISTERT" : "ON, LISTENING")) : (nl() ? "AAN, GEEN MICROFOON" : "ON, NO MICROPHONE")) : (nl() ? "UIT" : "OFF");
    print(`SECRET KNOCK: ${state}  (/knock learn|on|off|clear)`, cfg.on ? "ok" : "warn");
    print(`  ${nl() ? "PATROON" : "PATTERN"}: ${cfg.pattern ? `${cfg.pattern.n} ${nl() ? "TIKKEN" : "TAPS"}` : "-"}   ${nl() ? "LAATSTE" : "LAST"}: ${last}   ${nl() ? "TIKKEN GEHOORD" : "TAPS HEARD"}: ${heard}`, "sys");
  };
  UI.knock = { startMic, stopMic, onSeq, get cfg() { return cfg; },   // voor tests en /knock status
    get state() { return { mic: mic ? mic.ac.state : "off", frames: mic ? mic.det.frame : 0, rate: mic ? mic.ac.sampleRate : 0, heard, last, peak }; } };

  if (cfg.on && cfg.pattern) startMic();
})();
