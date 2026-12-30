// THE MACHINE // SLOTSCHERM (feature 125): /seal zet alles versleuteld weg (browser en schijfkopieën) en stopt met kijken.
// Daarna begint ze met een wachtwoord in plaats van ACTIVATE, ook na een herstart van de computer. Openen: je gewone wachtwoord.
// Het noodwachtwoord werkt hier ook en opent de nep-Machine. Zelfde kist en dezelfde volgorde als ui/duress.js: nooit iets wissen voor de versleutelde kopie is nagekeken.
// Eerlijk: zolang ze aan staat zijn de gegevens gewoon leesbaar op deze computer. Alleen na /seal zit alles op slot.
(function () {
  "use strict";
  const UI = window.MachineUI, K = UI.locker, LOG = K.LOG;
  if (decoyActive) {                                                // de nep-Machine kan het "net even niet"
    UI.commands["/seal"] = async () => { if (await readSecret("YOUR PASSWORD:") == null) return; await sleep(900); print("SEAL FAILED // DISK COPY UNAVAILABLE // NOTHING CHANGED", "err"); }; return;
  }
  // foto's en namen uit het noodverslag horen ook in de kist
  const tuck = d => { if (!d.log.length) return; const l = d.log; d.log = []; K.put(d); try { localStorage.setItem(LOG, JSON.stringify(l)); } catch (e) { d.log = l; K.put(d); throw e; } };

  UI.commands["/seal"] = async () => {
    if (!["ADMIN", "TEMP ADMIN"].includes(currentRole())) { print("ACCESS DENIED", "err"); return; }
    if (!store.get(STORE.sudo, null)) { print("YOUR PASSWORD IS STILL THE DEFAULT ONE. CHANGE IT FIRST: /password", "warn"); return; }
    print("I WILL ENCRYPT EVERYTHING, STOP WATCHING, AND ONLY OPEN WITH YOUR PASSWORD. FORGET IT AND NOBODY CAN GET YOUR DATA BACK, NOT EVEN ME.", "warn");
    const pw = await readSecret("YOUR PASSWORD (ESC = CANCEL):"); if (pw == null) return;
    const s = await sudoHash(); if (await hashPw(pw, s.salt) !== s.hash) { print("WRONG PASSWORD // NOTHING CHANGED", "err"); return; }
    await UI.sealNow(pw);
  };
  // zonder wachtwoord (agententelefoon, ui/burner.js) kan het ook: op slot doen vraagt alleen de open sleutel, openen altijd je wachtwoord
  UI.sealNow = async pw => {
    let d = K.get(); if (!pw && !d.pub || d.box) return false; busy = true; print("ENCRYPTING...", "sys");
    try {
      if (pw && (!d.pub || !await K.B.key(d.priv, pw))) Object.assign(d, await K.B.make(pw));      // sleutel hoort altijd bij het wachtwoord van nu
      saveMemory(); saveSightings(); UI.persist(); UI.storeFrozen = true; tuck(d); const id = await K.lock(d); if (!id) throw new Error("LOCK");
      d.box = id; if (!K.put(d) || K.get().box !== id) throw new Error("STORAGE"); K.clean();
    } catch (e) { console.error(e); delete d.box; K.untuck(d); K.put(d); UI.storeFrozen = false; busy = false; print("COULD NOT LOCK // NOTHING CHANGED", "err"); return false; }
    print("LOCKING THE COPIES ON DISK...", "sys"); await Promise.race([sleep(20000), K.sealDisk()]); location.reload(); return true;   // niet op tijd klaar: het slotscherm gaat ermee verder
  };

  /* ---------- slotscherm ---------- */
  if (!K.get().box) return;
  UI.storeFrozen = true; try { K.clean(); } catch {}                // resten van een afgebroken /seal; de kist is dan al nagekeken
  const el = document.createElement("div"); el.id = "seal";
  el.innerHTML = `<form autocomplete="off"><h1>THE MACHINE</h1><p>SEALED</p><input ${HUSH_ATTR} aria-label="Password"><div role="status"></div></form>`;
  document.body.appendChild(el); const inp = el.querySelector("input"), msg = el.querySelector("[role=status]"); let tries = 0, on = false;
  $("app").inert = true; $("boot").inert = true; inp.focus(); el.onclick = () => inp.focus();
  addEventListener("keydown", e => { if (el.isConnected && !el.contains(e.target)) { e.stopImmediatePropagation(); inp.focus(); } }, true);   // geen sneltoetsen achter het slot langs
  const say = (t, bad) => { msg.textContent = t; msg.className = bad ? "bad" : ""; };
  el.querySelector("form").onsubmit = async e => {
    e.preventDefault(); const pw = inp.value; if (on || !pw) return; on = true; inp.value = ""; say("CHECKING...");
    let r = null; try { r = await UI.duressTry(pw); } catch (x) { console.error(x); }
    if (r === "done") { say("ACCESS GRANTED"); return; }            // ze herlaadt vanzelf
    if (r === "stuck") say("RIGHT PASSWORD, BUT THE LOCKED MEMORY DID NOT OPEN // NOTHING IS ERASED", true);
    else { const n = Math.min(30, 2 ** Math.max(0, ++tries - 3)); for (let i = n; i > 0; i--) { say(n > 1 ? `ACCESS DENIED // WAIT ${i}` : "ACCESS DENIED", true); await sleep(1000); } say("ACCESS DENIED", true); }
    on = false; inp.focus();
  };
  UI.sealed = true;
})();
