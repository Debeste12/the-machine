// THE MACHINE // GEBUNDELDE COMMANDO'S (core/bundle.js): /shadow, /cipher en /signal laten in één keer zien wat eerst losse commando's waren.
(function () {
  "use strict";
  const UI = window.MachineUI, B = MachineCore.bundle, N = UI.north, run = c => UI.commands[c]([]), nl = () => lang === "nl", more = c => { const l = B.parts(c, nl()).filter(x => !PROTECTED.includes(x.old) || mayRun(currentRole(), x.old)); if (l.length) print(`${nl() ? "OOK" : "ALSO"}: ${l.map(x => x.name).join(", ")}`, "sys"); };
  // wat je getypt had mag niet leesbaar terugkomen: dezelfde regels als bij de oude naam
  const prev = UI.echo; UI.echo = t => { const e = B.expand(t, ALIAS); if (e === String(t)) return prev ? prev(t) : undefined; const r = prev && prev(e); return r ? B.rename(r) : undefined; };
  const shadow = UI.commands["/shadow"]; UI.commands["/shadow"] = async () => { await shadow([]); for (const c of ["/avoid", "/shift"]) await run(c); if (N.trusted() && !decoyActive) await run("/meetings"); };
  N.spy("/signal", "secret signs: a sentence, your head or a knock runs a command", async () => { for (const c of ["/phrase", "/tilt", "/knock"]) await run(c); });
  N.spy("/cipher", "secret messages: a letter, or hidden in a photo, in sound or on paper", async () => { print(nl() ? "HOE WIL JE HET VERSTOPPEN?" : "HOW DO YOU WANT TO HIDE IT?", "ok"); for (const x of B.parts("/cipher", nl())) print(`  ${x.name.padEnd(16)} ${x.what}`, "machine"); });
  const brief = UI.commands["/briefing"]; UI.commands["/briefing"] = async a => { await brief(a); more("/briefing"); };
  UI.bundleMore = more;
})();
