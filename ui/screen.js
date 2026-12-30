// THE MACHINE // SCHERMWACHT (feature 94): /screen. Kies een venster, sleep een vak om wat je wilt volgen en ga iets anders doen.
// Ze meldt zich als het verandert (nieuw bericht, uitslag, kaartjes) of als het juist stilvalt (download of render klaar). Rekenwerk: core/screen.js.
// Het beeld wordt nergens bewaard: alleen 48 x 27 grijze puntjes in het geheugen, tot je stopt.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.screen, N = UI.north, E = N.E, NAME = { change: "WHEN IT CHANGES", still: "WHEN IT STOPS MOVING" };
  let on = null; const c = document.createElement("canvas"); c.width = K.W; c.height = K.H; const cx = c.getContext("2d", { willReadFrequently: true });
  // een teller in een Worker loopt ook door als dit tabblad naar achteren gaat
  const ticker = run => { try { const u = URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),1000)"], { type: "text/javascript" })), w = new Worker(u); w.onmessage = run; return () => { w.terminate(); URL.revokeObjectURL(u); }; } catch { const t = setInterval(run, 1000); return () => clearInterval(t); } };
  const grab = s => { const v = s.v, b = s.box; cx.drawImage(v, b[0] * v.videoWidth, b[1] * v.videoHeight, b[2] * v.videoWidth, b[3] * v.videoHeight, 0, 0, K.W, K.H); return K.gray(cx.getImageData(0, 0, K.W, K.H).data); };
  const drop = s => { s.stream.getTracks().forEach(t => t.stop()); s.v.srcObject = null; s.v.remove(); };
  function stop(why) { if (!on) return false; on.end(); drop(on); on = null; if (why) print(why, "warn"); return true; }
  function fire() {
    const s = on, t = `SCREEN WATCH // ${s.name.toUpperCase()} ${s.kind === "still" ? "STOPPED MOVING" : "CHANGED"}`; s.hits++; s.w = K.watcher(s.kind); s.hold = Date.now() + 5000;
    print(`${N.hm(Date.now())}  ${t}`, "warn"); UI.card.push({ title: "SCREEN WATCH", name: s.name, sub: s.kind === "still" ? "STOPPED MOVING" : "CHANGED", ms: 30000 }); N.notify("Screen watch", `${s.name} ${s.kind === "still" ? "stopped moving" : "changed"}`);
    if (s.kind === "still") stop();
  }
  function tick() { const s = on; if (!s || !s.v.videoWidth || Date.now() < s.hold) return; const r = s.w.push(grab(s), Date.now()); s.last = r.d; s.moved = r.moved; if (r.fire) fire(); }
  async function begin(name) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { print("THIS BROWSER CANNOT SHARE A WINDOW WITH ME", "err"); return; }
    let stream; try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false }); } catch { print("NOTHING CHOSEN", "warn"); return; }
    const v = document.createElement("video"); v.muted = true; v.srcObject = stream; await v.play().catch(() => {}); const s = { v, stream, box: null, name };
    const m = N.modal("SCREEN WATCH", `<div class="ax">DRAG A BOX AROUND WHAT YOU WANT TO FOLLOW (OR USE THE WHOLE WINDOW). KEEP THAT WINDOW OPEN AND NOT MINIMIZED.</div><div id="scV"><i></i></div><div class="rowb"><button data-a="change">TELL ME WHEN IT CHANGES</button><button data-a="still">TELL ME WHEN IT STOPS MOVING</button></div>`);
    const host = m.el.querySelector("#scV"), mark = host.querySelector("i"); host.prepend(v); let a = null, taken = false; const at = e => { const r = host.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
    host.onpointerdown = e => { a = at(e); host.setPointerCapture(e.pointerId); }; host.onpointerup = () => { a = null; if (s.box && (s.box[2] < .01 || s.box[3] < .01)) { s.box = null; mark.style.cssText = ""; } };
    host.onpointermove = e => { if (!a) return; const b = at(e), x = s.box = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; mark.style.cssText = `display:block;left:${x[0] * 100}%;top:${x[1] * 100}%;width:${x[2] * 100}%;height:${x[3] * 100}%`; };
    const gone = setInterval(() => { if (m.open()) return; clearInterval(gone); if (!taken) drop(s); }, 300);
    m.act = kind => {
      if (!NAME[kind]) return; stop(); taken = true; Object.assign(s, { kind, box: s.box || [0, 0, 1, 1], w: K.watcher(kind), hits: 0, since: Date.now(), hold: 0, last: 0 }); on = s; v.className = "scHid"; document.body.appendChild(v); m.close(); v.play().catch(() => {}); s.end = ticker(tick);   // buiten de pagina zou de browser de video stilzetten
       N.askNotify();
      stream.getVideoTracks()[0].onended = () => { if (on === s) stop("SCREEN WATCH STOPPED // THE WINDOW IS NO LONGER SHARED"); };
      print(`WATCHING "${name.toUpperCase()}" // I TELL YOU ${NAME[kind]}   (/screen off = stop)`, "ok");
    };
  }
  UI.commands["/screen"] = async args => {
    const a = (args[0] || "").toLowerCase(); if (/^(off|stop|uit)$/.test(a)) { if (!stop("SCREEN WATCH OFF")) print("NOT WATCHING ANYTHING", "warn"); return; }
    if (!a && on) { print(`WATCHING "${on.name.toUpperCase()}" SINCE ${N.hm(on.since)} // ${NAME[on.kind]} // ${on.hits}X SO FAR   (/screen off)`, "ok"); return; }
    await begin(args.join(" ").trim().slice(0, 40) || "your screen");
  };
  UI.screen = { state: () => on };
})();
