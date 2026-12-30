// THE MACHINE // CODEZIN (feature 89): /phrase add how was your day => /cover. Typ later gewoon "how was your day" en ze doet het, zonder iets te laten merken.
// Wat het commando normaal in de terminal zet, blijft weg. Een ander die de zin typt, krijgt een gewoon antwoord. Rekenwerk: core/phrase.js.
(function () {
  "use strict";
  const UI = window.MachineUI, P = MachineCore.phrase, N = UI.north, KEY = "machine.phrase", NORMAL = ["Quiet. Nothing worth mentioning.", "The usual. Everything is running.", "Nothing special today."];
  let list = store.get(KEY, []); if (!Array.isArray(list)) list = []; const save = () => store.set(KEY, list);
  if (decoyActive) return;
  async function silent(run) {
    const p = window.print, h = window.hudMessage, none = () => { const d = document.createElement("div"), s = document.createElement("span"); d.appendChild(s); return s; };
    const t = setInterval(() => { if (pendingSecret) finishSecret(null); }, 50); window.print = none; window.hudMessage = () => {};      // vraagt het commando iets, dan is het antwoord nee
    try { await Promise.race([command(run), sleep(8000)]); } catch (e) { console.warn("PHRASE", e); } finally { clearInterval(t); window.print = p; window.hudMessage = h; }
  }
  // mag dit commando in stilte? -> uitleg, of null als het goed is. Ook voor het stille teken (ui/head.js)
  function refuse(run) { run = MachineCore.bundle.expand(run, ALIAS); const c = run.split(/\s+/)[0].toLowerCase(), k = ALIAS[c] || c; return !UI.commands[k] && !PROTECTED.includes(k) && !["/lock", "/clear", "/style", "/scan"].includes(k) ? `I DO NOT KNOW ${c}` : ["/sudo_admin", "/password", "/forget", "/restore", "/import", "/vault", "/phrase", "/tilt", "/signal"].includes(k) ? `${k} CANNOT BE RUN IN SILENCE` : null; }
  const prev = UI.say;
  UI.say = async (text, role) => { const x = N.trusted() && P.match(list, text); if (!x) return prev ? prev(text, role) : false; busy = true; try { await typeOut(x.reply || NORMAL[P.norm(text).length % NORMAL.length]); } finally { busy = false; } await silent(x.run); x.n = (x.n || 0) + 1; save(); return true; };
  const echo = UI.echo; UI.echo = t => { const w = String(t || "").trim().split(/\s+/), c = (w[0] || "").toLowerCase(); return (ALIAS[c] || c) === "/phrase" && w.length > 2 && currentRole() === "ADMIN" ? `${w.slice(0, 2).join(" ")} ${"\u2022".repeat(8)}` : echo ? echo(t) : undefined; };
  N.spy("/phrase", "an ordinary sentence that secretly runs a command", async args => {
    const a = (args[0] || "").toLowerCase(), nr = +args[1];
    if (a === "add") {
      const x = P.parse(args.slice(1).join(" ")); if (x.err) { print(x.err, "warn"); return; } const no = refuse(x.run); if (no) { print(no, "err"); return; }
      if (P.match(list, x.say)) { print("THAT SENTENCE IS TOO CLOSE TO ANOTHER ONE", "err"); return; } list.push(x); save(); print(`PHRASE ${list.length} STORED // TRY IT: SAY IT LIKE AN ORDINARY MESSAGE`, "ok"); return;
    }
    if (a === "delete" && list[nr - 1]) { list.splice(nr - 1, 1); save(); print("PHRASE FORGOTTEN", "ok"); return; }
    print(`PHRASES // ${list.length}   (/phrase add <sentence> => <command> [=> answer] | delete <nr>)`, "ok"); list.forEach((x, i) => print(`  ${i + 1}  "${x.say}"  >  ${x.run}`, "machine")); if (!list.length) print("  /phrase add how was your day => /cover", "machine");
  });
  UI.phrase = { list: () => list, silent, refuse };
})();
