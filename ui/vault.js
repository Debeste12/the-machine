// THE MACHINE // KLUIS VOOR TWEE (feature 74): /vault add kade kluiscode. Gaat alleen open als jullie allebei aan het bureau zitten
// en ieder zijn eigen code typt. Echt versleuteld (core/crypt.js): zonder beide codes kan niemand erbij, ook The Machine zelf niet.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.crypt, N = UI.north, E = N.E, KEY = "machine.vault", LOCK_MS = 60000, SHOW_S = 60;
  let list = store.get(KEY, []); if (!Array.isArray(list)) list = [];
  list = list.filter(v => v && v.name && v.pid && typeof v.b === "string");
  const save = () => store.set(KEY, list), admin = () => (deskFaces() || []).some(f => f.type === "ADMIN"), here = pid => admin() && (deskFaces() || []).some(f => f.person && f.person.id === pid);
  const who = v => { const p = personById(v.pid); return p ? pName(p) : "SOMEONE I FORGOT"; };
  async function code(name) { const c = await readSecret(`CODE OF ${name} (THE OTHER ONE LOOKS AWAY):`); return c == null ? null : c; }
  UI.vault = { list: () => list };
  if (decoyActive) return;
  UI.commands["/vault"] = async args => {
    const a = (args[0] || "").toLowerCase(), rest = args.slice(1);
    if (currentRole() !== "ADMIN" && !admin()) { N.unknownCommand(); return; }      // samen achter het bureau: dan mag het grootste gezicht ook van de ander zijn
    if (a === "add") {
      const r = resolvePerson(rest), name = (r.rest || []).join(" ").trim().slice(0, 40);
      if (!r.p || !name || r.p.type === "ADMIN" || /THREAT/.test(r.p.type)) { print("USAGE: /vault add <partner> <name>   (for example: /vault add kade safe code)", "warn"); return; }
      if (list.some(v => v.name.toLowerCase() === name.toLowerCase()) || list.length >= 20) { print("THAT NAME IS ALREADY IN USE", "err"); return; }
      if (!here(r.p.id)) { print(`I NEED TO SEE BOTH OF YOU AT THE DESK // YOU AND ${pName(r.p)}`, "err"); return; }
      const text = await readSecret("WHAT DO YOU WANT TO LOCK AWAY?"); if (!text) return;
      const codes = [];
      for (const n of ["ADMIN", pName(r.p)]) {
        const c = await code(n); if (c == null) return; if (c.length < 4) { print("AT LEAST 4 CHARACTERS", "err"); return; }
        const d = await readSecret("REPEAT:"); if (d !== c) { print("CODES DO NOT MATCH // NOTHING STORED", "err"); return; } codes.push(c);
      }
      if (codes[0] === codes[1]) { print("CHOOSE TWO DIFFERENT CODES", "err"); return; }
      list.push({ name, pid: r.p.id, made: Date.now(), fails: 0, until: 0, b: K.b64(await K.seal(text, K.both(...codes))) }); save();
      print(`VAULT "${name.toUpperCase()}" CLOSED // ONLY OPENS WITH ${pName(r.p)} AND YOU TOGETHER // FORGET A CODE AND IT STAYS CLOSED FOREVER`, "ok");
    } else if (a === "open") {
      const v = list.find(v => v.name.toLowerCase() === rest.join(" ").trim().toLowerCase()); if (!v) { print("NO SUCH VAULT // /vault", "err"); return; }
      if (!here(v.pid)) { print(`I NEED TO SEE BOTH OF YOU AT THE DESK // ADMIN AND ${who(v)}`, "err"); return; }
      if (v.until > Date.now()) { print(`LOCKED FOR ANOTHER ${Math.ceil((v.until - Date.now()) / 1000)} S`, "err"); return; }
      const x = await code("ADMIN"); if (x == null) return; const y = await code(who(v)); if (y == null) return;
      const text = await K.open(K.unb64(v.b), K.both(x, y));
      if (text == null) { v.fails++; if (v.fails % 3 === 0) v.until = Date.now() + LOCK_MS; save(); print(`WRONG // I DO NOT KNOW WHICH OF THE TWO${v.until > Date.now() ? " // LOCKED FOR 60 S" : ""}`, "err"); UI.emit("ACCESS", 2, `VAULT "${v.name.toUpperCase()}" // WRONG CODE`, { kind: "VAULT" }); return; }
      if (!here(v.pid)) { print("ONE OF YOU LEFT // STAYS CLOSED", "err"); return; }
      v.fails = 0; save(); UI.emit("ACCESS", 1, `VAULT "${v.name.toUpperCase()}" OPENED BY ADMIN AND ${who(v)}`, { kind: "VAULT", pid: v.pid });
      const m = N.modal(`VAULT // ${v.name.toUpperCase()}`, `<div class="big">${E(text)}</div><div class="ax">CLOSES IN <b id="vtS">${SHOW_S}</b> S, OR AS SOON AS ONE OF YOU LEAVES</div>`, { keep: () => here(v.pid), leave: true });
      let s = SHOW_S; const t = setInterval(() => { if (!m.open()) return clearInterval(t); if (--s <= 0) { clearInterval(t); m.close(); } else m.el.querySelector("#vtS").textContent = s; }, 1000);
    } else if (a === "delete") {
      const n = rest.join(" ").trim().toLowerCase(), l = list.length; if (!n) { print("USAGE: /vault delete <name>", "warn"); return; } list = list.filter(v => v.name.toLowerCase() !== n); save(); print(l > list.length ? "VAULT DESTROYED, WITH EVERYTHING IN IT" : "NO SUCH VAULT", l > list.length ? "ok" : "err");
    } else { print(`VAULTS // ${list.length}   (/vault add <partner> <name> | open <name> | delete <name>)`, "ok"); for (const v of list) print(`  ${v.name.toUpperCase().padEnd(20)} WITH ${who(v)}`, "machine"); }
  };
})();
