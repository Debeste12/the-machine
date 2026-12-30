// THE MACHINE // VERBORGEN KANAAL (feature 62): zit er iemand naast je, dan waarschuwt The Machine alleen jou.
// - /covert on. Zodra er naast de ADMIN iemand aan het bureau zit, verdwijnen rode meldingen, nummers en dreigingstags van het scherm.
// - Is er dan iets ernstigs, dan verschijnen er saaie systeemregels. De eerste letters van de woorden vormen het bericht (core/covert.js).
// - Weer alleen: "2 COVERT MESSAGES // /decode" laat zien wat er stond. Er gaat niets verloren: in het LOG staat alles gewoon.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, V = C.covert, N = UI.north, KEY = "machine.covert", KEEP = 20;
  const RELEASE = 5000, ADMIN_MEM = 60000, SEV = 3;
  let on = store.get(KEY, false) === true, active = false, adminAt = 0, otherAt = 0, box = [], unread = 0, chain = Promise.resolve(), cmd = 0;
  UI.covertOn = () => active;
  // een dreiging ziet er op het scherm even gewoon uit; de ADMIN en vrienden houden hun eigen kader
  UI.maskType = t => active && /THREAT/.test(t || "") ? "IRRELEVANT" : null;

  const realInfo = UI.boxInfo; UI.boxInfo = p => active ? null : realInfo(p);              // geen dreigingspercentage onder het kader
  const realPrint = print, realHud = hudMessage;
  const LOUD = /THREAT|WEAPON|DEFENSE|WATCHLIST|INTRUSION|TAMPER|BLINDED|COVERED|FROZEN|PROTOCOL \d|NUMBER|SHADOW|BREACH/i;
  // wat je zelf opvraagt (een commando) blijft gewoon zichtbaar; meldingen uit zichzelf niet
  print = function (text, cls, prefix) {
    if (active && !cmd && (cls === "err" || cls === "warn") && LOUD.test(String(text))) { const d = document.createElement("div"), s = document.createElement("span"); d.appendChild(s); return s; }
    return realPrint(text, cls, prefix);
  };
  hudMessage = function (text, color, ms) { if (active && (/red/.test(color || "") || LOUD.test(String(text)))) return; return realHud(text, color, ms); };
  const realSubmit = submit;
  submit = async function (...a) { cmd++; try { return await realSubmit(...a); } finally { cmd--; } };

  function send(msg) {
    const lines = V.encode(msg, Date.now() % 1e9); if (!lines.length) return;
    box.push({ ts: Date.now(), msg: V.normal(msg).join(" "), lines }); if (box.length > KEEP) box.shift(); unread++;
    chain = chain.then(async () => { for (const l of lines) { realPrint(l, "sys"); await sleep(650); } }).catch(() => {});
  }
  UI.listeners.push(e => {
    if (!active || e.sev < SEV || e.kind === "WITNESS") return;
    const p = e.pid && personById(e.pid), m = V.brief({ cat: e.cat, cam: e.cam, who: p ? pName(p) : "" }), prev = box[box.length - 1];
    if (prev && prev.msg === V.normal(m).join(" ") && Date.now() - prev.ts < 60000) return;
    send(m);
  });
  setInterval(() => {
    if (!terminalReady) return;
    const now = Date.now(), l = deskFaces() || [];
    if (l.some(f => f.type === "ADMIN" || f.person && f.person.type === "ADMIN")) { adminAt = now; }
    if (l.some(f => !(f.person && f.person.type === "ADMIN") && f.type !== "ADMIN")) otherAt = now;
    const want = on && now - adminAt < ADMIN_MEM && now - otherAt < RELEASE;
    if (want === active) return;
    active = want; document.body.classList.toggle("covert", active);
    if (active) {
      $("hudMsg").textContent = "";
      if (mode === "DEFENSE" && autoDefense) setMode(prevMode, { silent: true });
      for (const f of feeds) { f.def = false; f.threatGone = null; if (f.el) f.el.classList.remove("defense"); }
    } else if (unread && N.adminAlone()) announce();
  }, 300);
  let told = 0;
  function announce() { if (told === box.length && !unread) return; print(`${unread} COVERT MESSAGE${unread === 1 ? "" : "S"} // /decode`, "warn"); told = box.length; unread = 0; }
  setInterval(() => { if (terminalReady && !active && unread && !busy && N.adminAlone()) announce(); }, 2000);

  UI.commands["/covert"] = async args => {
    const a = (args[0] || "").toLowerCase();
    if (currentRole() !== "ADMIN") { print("ONLY ADMIN CAN USE THE COVERT CHANNEL", "err"); return; }
    if (a === "on" || a === "aan") { on = true; store.set(KEY, true); print("COVERT CHANNEL ON // WHEN SOMEONE SITS NEXT TO YOU, READ THE FIRST LETTERS   (/covert test)", "ok"); }
    else if (a === "off" || a === "uit") { on = false; store.set(KEY, false); print("COVERT CHANNEL OFF", "ok"); }
    else if (a === "test") { print("EXAMPLE // READ THE FIRST LETTER OF EVERY WORD:", "ok"); V.encode("LOOK BEHIND YOU", Date.now() % 1e9).forEach(l => print(l, "sys")); }
    else print(`COVERT CHANNEL ${on ? "ON" : "OFF"}   (/covert on | off | test, /decode)`, "ok");
  };
  UI.commands["/decode"] = async () => {
    if (!N.adminAlone()) { print("NOTHING TO DECODE", "sys"); return; }              // verraadt niet dat er iets is
    if (!box.length) { print("NOTHING TO DECODE", "sys"); return; }
    unread = 0;
    for (const m of box) { print(`${N.hm(m.ts)}  ${m.msg}`, "warn"); m.lines.forEach(l => print("       " + l, "sys")); }
  };
  UI.covert = { state: () => ({ on, active, box, unread }), send };
})();
