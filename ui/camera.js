// THE MACHINE // CAMERA WEG (149). Redenen, teksten en wanneer ze het weer mag proberen: core/camera.js.
// - Valt je eigen camera weg, dan laat ze het oude beeld los (ze doet niet alsof ze je nog ziet), zegt ze in beeld wat er mis is, en gaat ze vanzelf verder als hij terug is:
//   zelfde naam, zelfde nummer, en weer groot als hij dat was.
// - Is hij bij het starten bezet, geblokkeerd of niet aangesloten, dan staat dat op het startscherm en begint ze zodra het kan.
// - Vraagt de browser elke keer om toestemming, dan probeert ze het niet zelf: dan staat er een knop.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.camera, E = escapeHtml, TICK = 1000, nl = () => lang === "nl", tr = (e, n) => nl() ? n : e;
  const may = async () => { try { return (await navigator.permissions.query({ name: "camera" })).state; } catch { return ""; } };        // oude browsers weten dit niet
  const list = async () => { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput"); } catch { return []; } };
  const again = () => tr("TRY AGAIN", "OPNIEUW");

  /* ---------- tijdens het gebruik ---------- */
  let lost = [], looking = false, box = null;          // lost: [{ name, num, tag, deviceId, label, main, next, why, was, state, there, n, at, ask }]
  const asks = l => l.why === "denied" || l.why !== "none" && l.n > 0 && l.state !== "granted";
  // f is net gestopt. main: stond hij groot in beeld?
  UI.camLost = (f, main) => {
    lost.push({ name: f.name, num: f.num, tag: f.tag, deviceId: f.deviceId, label: f.label, main, next: mainFeed, why: "stopped", was: "", state: "", there: true, n: 0, at: 0 }); look();
  };
  // hoort dit apparaat bij een camera die weg was? Dan zet deze module hem terug, niet scanLocalCams
  UI.camMine = (d, devs) => !!K.find(lost, d, devs);
  UI.camsOut = () => lost.map(l => ({ num: l.num, tag: l.tag, why: K.say(l.why, nl()).title }));
  UI.camLook = () => { look(); };
  async function look(force) {
    if (looking || !lost.length) return; looking = true;
    try {
      const devs = (await list()).filter(d => d.deviceId), state = await may();
      for (const l of [...lost]) {
        const d = devs.find(d => K.find([l], d, devs)); l.there = !!d; l.state = state;
        if (!d) { l.why = "none"; l.n = 0; continue; }                                                              // eruit: wachten tot hij er weer in zit
        if (l.why === "stopped" && !l.n && state && state !== "granted") { l.why = "denied"; l.was = state; }       // jij (of de browser) trok de toestemming in
        if (force || K.retry(l, Date.now())) await open(l, d);
      }
      for (const l of lost) { l.ask = asks(l); if (l.told !== l.why && terminalReady) { l.told = l.why; print(`${l.tag} // SIGNAL LOST // ${K.say(l.why, nl()).title}`, "warn"); } }
    } finally { looking = false; }
    paint();
  }
  async function open(l, d) {
    l.at = Date.now(); l.n++; let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: d.deviceId }, ...camSize() }, audio: false }); }
    catch (e) { const w = K.why(e); l.why = w === "none" ? "other" : w; l.was = l.state = await may(); l.at = Date.now(); return; }      // hij staat wel in de lijst, dus "niet gevonden" klopt niet
    lost = lost.filter(x => x !== l); const f = addLocal(stream, l.name, l.num); if (l.main && mainFeed !== f && mainFeed === l.next) selectFeed(f, true);
    if (terminalReady) print(`${f.tag} // BACK ONLINE`, "ok"); hudMessage(`${f.tag} ONLINE`, "var(--green)", 2500);
  }
  setInterval(look, TICK);

  // alleen als er niemand meer te zien is die typt; een tweede webcam die je eruit haalt meldt ze één keer in de terminal
  const desk = () => lost.find(l => l.name === "DESK") || lost[0];
  function paint() {
    const l = desk(); if (!l || deskFeed()) { if (box) { box.remove(); box = null; } return; }
    if (!box) {
      box = document.createElement("div"); box.id = "noCam"; $("feed").appendChild(box);
      box.onmousedown = e => e.preventDefault(); box.onclick = e => { if (e.target.closest("button")) look(true); };        // de typregel houdt zijn plek
    }
    const t = K.say(l.why, nl(), { ask: l.ask }), html = `<b>${E(l.tag)}</b><i>${E(t.title)}</i><p>${E(tr("I can't see who is typing, so I refuse commands for now.", "Ik zie niet wie er typt, dus commando's weiger ik even."))}<br>${E(t.line)}</p>${l.there ? `<button>${E(again())}</button>` : ""}`;
    if (box._h !== html) { box._h = html; box.innerHTML = html; }
    box.classList.toggle("small", feeds.length > 0 || (HOOK("pubCams") || []).some(p => p.main));                            // kijkt er nog iets, dan niet voor dat beeld gaan staan
  }
  // waarom een commando niet mag als ze je niet kan zien
  UI.blind = () => { const l = desk(); return `ACCESS DENIED // ${tr("I CANNOT SEE YOU", "IK ZIE JE NIET")}${l ? ` // ${K.say(l.why, nl()).title}` : ""}${store.get(STORE.sudo) ? ` // ${tr("YOUR PASSWORD STILL WORKS", "JE WACHTWOORD WERKT WEL")}` : ""}`; };

  /* ---------- bij het starten ---------- */
  let start = null;
  UI.camStart = async (e, btn, status) => {
    const why = K.why(e), n = start && start.why === why ? start.n + 1 : 1, state = await may(); start = { why, was: state, state, there: true, n, at: Date.now(), seen: (await list()).length };
    let p = $("camHelp"); if (!p) { p = document.createElement("p"); p.id = "camHelp"; btn.before(p); }
    const t = K.say(why, nl(), { start: true, ask: asks(start) }); status(t.title, "err"); p.textContent = t.line; btn.textContent = again(); btn.disabled = false; btn.focus();
  };
  const boot = setInterval(async () => {
    if (terminalReady) { clearInterval(boot); return; } const s = start, btn = document.querySelector("#bootInner button"); if (!s || !btn || btn.disabled) return;
    s.state = await may(); s.there = s.why !== "none" || (await list()).length > s.seen; if (s === start && !btn.disabled && K.retry(s, Date.now())) btn.click();
  }, TICK);
})();
