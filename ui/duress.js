// THE MACHINE // NOODWACHTWOORD (feature 64): dwingt iemand je om in te loggen, geef dan het tweede wachtwoord.
// - /duress set (alleen ADMIN, alleen aan het bureau). Daarna: /sudo_admin met het noodwachtwoord -> "ACCESS GRANTED" en een nep-Machine:
//   verzonnen gewone mensen, geen zaken, geen dreigingen. Je echte gegevens blijven onaangeraakt in hun eigen opslag.
// - Ondertussen maakt ze stil foto's van wie er aan het bureau zit en noteert ze welke commando's er getypt worden.
// - Terug: /sudo_admin met je gewone wachtwoord. Dan krijg je het verslag (/duress log).
// - De nep-Machine zegt nergens dat ze nep is. Bestaat voor niemand anders: ieder ander krijgt "onbekend commando".
// Op slot (feature 122): zodra het noodwachtwoord gebruikt wordt gaan de echte gegevens en alle schijfkopieën versleuteld weg (core/sealbox.js).
// Volgorde, zodat er nooit iets kwijt kan raken: versleutelen, bewaren in IndexedDB, teruglezen en vergelijken, dan pas het origineel wissen.
// Terug: eerst alles terugschrijven en nakijken, dan pas de nep-Machine uitzetten. Lukt iets niet, dan blijft het bij alleen de nep-Machine.
// Eerlijk: dat er iets op slot staat is te zien voor wie de browseropslag doorzoekt. Wat erin zit niet.
(function () {
  "use strict";
  const UI = window.MachineUI, N = UI.north, KEY = "machine.duress", GRANT = "machine.sim.grant", MAX_SHOTS = 12, SHOT_EVERY = 20000, MAX_LINES = 60;
  const get = () => { const d = store.get(KEY, null); return d && typeof d === "object" ? d : { log: [] }; };
  // rechtstreeks: ook terwijl opslaan verder geblokkeerd is (vlak voor het herladen)
  const put = d => { while (true) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { const r = d.log.find(x => x.shots.length); if (!r) return false; r.shots.pop(); } } };
  const cur = d => d.log.find(r => !r.end);
  function photo(d) { const r = cur(d); if (!r || r.shots.length >= MAX_SHOTS) return; const s = N.shot(84); if (s) r.shots.push(s); for (const n of N.atDesk()) if (!r.who.includes(n)) r.who.push(n); }

  const B = MachineCore.sealbox, PRE = "machine.sim.", API = { cache: "no-store", headers: { "X-Machine": "1" } }, post = (p, body) => fetch(p, { ...API, method: "POST", ...(body ? { body, headers: { ...API.headers, "Content-Type": "application/json" } } : {}) }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); });
  const db = (how, f) => new Promise((ok, no) => { const q = indexedDB.open("machine-sealed", 1); q.onupgradeneeded = () => q.result.createObjectStore("box"); q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction("box", how), r = f(t.objectStore("box")); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }; });
  const realKeys = () => Object.keys(localStorage).filter(k => k.startsWith("machine.") && !k.startsWith(PRE) && !SIM_SHARED.has(k));
  // -> nummer van de kist, of null als het niet kon (dan blijft alles zoals het was)
  async function lock(d, plain) {
    if (!d.pub && !plain) return null; try {
      const all = {}; for (const k of realKeys()) all[k] = localStorage.getItem(k); const id = hex(crypto.getRandomValues(new Uint8Array(8))), text = JSON.stringify(all);
      if (!d.pub) { await db("readwrite", s => s.put({ id, plain: text }, "real")); const r = await db("readonly", s => s.get("real")); return r && r.id === id && r.plain === text ? id : null; }     // geen slot ingesteld: alleen opzij leggen
      const box = await B.close(d.pub, text); await db("readwrite", s => s.put({ id, priv: d.priv, box }, "real")); const r = await db("readonly", s => s.get("real")); return r && r.id === id && r.box.b === box.b && r.box.k === box.k && r.box.iv === box.iv ? id : null;
    } catch (e) { console.error(e); return null; }
  }
  const clean = () => { for (const k of realKeys()) localStorage.removeItem(k); };
  // de kopieën op schijf, een voor een. De server bewaart alleen via state, dus die komt als laatste weer goed te staan. f: tekst -> nieuwe tekst, of null = overslaan
  async function disk(f) {
    const get = async p => { const r = await fetch(p, API); return r.ok && r.status !== 204 ? r.text() : null; }, was = await get("data/state"); let now = was == null ? null : await f(was) || was; if (now != null && now !== was) await post("data/state", now); let dirty = false;
    for (const s of await fetch("data/snapshots", API).then(r => r.json())) { const t = await get("data/snapshot?name=" + s.name), n = t && await f(t); if (!n) continue; await post("data/state", n); dirty = true; await post("data/snapshot?name=" + s.name); }
    if (dirty && now != null) await post("data/state", now);
  }
  const parse = t => { try { return JSON.parse(t); } catch { return null; } };
  // alles terug met het gewone wachtwoord. true = gelukt
  async function unlock(d, pw) {
    let all = null, key = null; const r = await db("readonly", s => s.get("real")).catch(() => null);
    if (r && r.id === d.box && r.plain) all = parse(r.plain); else if (r && r.id === d.box) { key = await B.key(r.priv, pw); const t = key && await B.open(key, r.box); all = t && parse(t); }
    if (!all) try { const o = parse(await fetch("data/state", API).then(x => x.text())); if (B.sealed(o)) { key = await B.key(o.priv, pw); const t = key && await B.open(key, o.sealed); all = t ? MachineCore.retention.unpack(parse(t)) : null; } } catch (e) { console.error(e); }   // kist weg: de laatste kopie van schijf
    if (!all) return false; for (const k of Object.keys(localStorage)) if (k.startsWith(PRE) && k !== SIM_FLAG && k !== DECOY_FLAG) localStorage.removeItem(k);                                                        // ruimte maken
    const back = () => { clean(); for (const k in all) localStorage.setItem(k, all[k]); };
    // Net te vol doordat het verslag gegroeid is: het verslag wijkt, nooit de gegevens. Zonder verslag, vlaggen en kistnummer is er altijd minstens zoveel plek als ervoor
    try { back(); } catch {
      const { box, ...rest } = d; clean(); localStorage.removeItem(SIM_FLAG); localStorage.removeItem(DECOY_FLAG); localStorage.setItem(KEY, JSON.stringify({ ...rest, log: [] }));
      try { back(); } catch (e) { console.error(e); clean(); localStorage.setItem(SIM_FLAG, "1"); localStorage.setItem(DECOY_FLAG, "1"); put(d); return false; }
    }
    if (Object.keys(all).some(k => localStorage.getItem(k) !== all[k])) return false; delete d.box; if (key) await Promise.race([sleep(15000), disk(async t => { const o = parse(t); return B.sealed(o) ? B.open(key, o.sealed) : null; }).catch(e => console.error(e))]); return true;                                                // lukt dit niet, dan vraagt /restore later om het wachtwoord
  }
  // sleutelpaar bij een (nieuw) gewoon wachtwoord; nooit terwijl er iets op slot staat
  UI.sudoChanged = async pw => { const d = get(); if (!d.pub && !d.hash || d.box) return; Object.assign(d, await B.make(pw)); put(d); };
  UI.unsealFile = async (o, pw) => { const k = await B.key(o.priv, pw), t = k && await B.open(k, o.sealed); return t ? parse(t) : null; };

  // de schijfkopieën op slot; één tegelijk, en openen wacht erop (anders lopen op slot doen en openen door elkaar)
  let sealing = null; const sealDisk = () => sealing || (sealing = (async () => { const d = get(); if (!d.pub) return; await disk(async t => { const o = parse(t); return o && !B.sealed(o) ? B.file(d.pub, d.priv, t) : null; }); })().catch(e => { console.error(e); setTimeout(() => { if (get().box) sealDisk(); }, 60000); }).finally(() => { sealing = null; }));
  const LOG = "machine.duresslog", untuck = d => { const l = parse(localStorage.getItem(LOG)); localStorage.removeItem(LOG); if (Array.isArray(l)) d.log = l.concat(d.log).slice(-5); };   // het verslag van eerder zat bij /seal ook in de kist
  UI.locker = { B, LOG, get, put, lock, clean, sealDisk, untuck };
  const locked = !decoyActive && !!get().box;                       // begonnen met alles op slot: slotscherm (ui/seal.js)

  function leave() { try { localStorage.removeItem(SIM_FLAG); } catch {} UI.sim.wipe(); }
  UI.duressTry = async pw => {
    const d = get();
    const isDuress = d.hash && await hashPw(pw, d.salt) === d.hash;
    if (!decoyActive && d.box && !isDuress) {                      // de nep-Machine is er met geweld uitgehaald: je gewone wachtwoord haalt alles alsnog terug
      const s = await sudoHash(); if (await hashPw(pw, s.salt) !== s.hash) return null; UI.storeFrozen = true;
      if (sealing) await Promise.race([sealing, sleep(15000)]); if (!await unlock(d, pw)) return "stuck"; untuck(d); put(d); UI.sim.reload(true); return "done";
    }
    if (!decoyActive) {
      if (!isDuress) return null;
      if (!simActive) { saveMemory(); saveSightings(); UI.persist(); }
      d.log.push({ s: Date.now(), end: 0, lines: [], shots: [], who: [], told: false }); d.log = d.log.slice(-5);
      photo(d); UI.storeFrozen = true; const box = d.box ? null : await lock(d);
      let ok = UI.sim.enable(); if (!ok) {                          // geheugen vol: eerst de echte gegevens opzij, dan is er plek
        const id = box || await lock(d, true), admin = people.find(p => p.type === "ADMIN") && (store.get(STORE.people, []) || []).find(p => p.type === "ADMIN"), all = {}; if (id) { for (const k of realKeys()) all[k] = localStorage.getItem(k); clean(); d.box = id; ok = put(d) && UI.sim.enable(admin); if (!ok) { UI.sim.wipe(); delete d.box; for (const k in all) localStorage.setItem(k, all[k]); } }
      }
      if (!ok) { UI.storeFrozen = locked; cur(d).end = Date.now(); put(d); return null; }
      if (box && !d.box) { d.box = box; if (put(d) && get().box === box) clean(); } else put(d);
      try { localStorage.setItem(GRANT, "1"); } catch {}
      print("ACCESS GRANTED", "ok"); print("SYNCHRONIZING...", "sys");
      UI.sim.reload(true);
      return "done";
    }
    if (isDuress) return "grant";                                  // in de nep-Machine is dit gewoon het wachtwoord
    const real = await sudoHash();
    if (await hashPw(pw, real.salt) !== real.hash) return null;     // fout wachtwoord: zelfde afhandeling als altijd
    const r = cur(d); if (r) { photo(d); r.end = Date.now(); }
    UI.storeFrozen = true; print("ACCESS GRANTED", "ok"); print("SYNCHRONIZING...", "sys");
    if (sealing) await Promise.race([sealing, sleep(15000)]);
    if (d.box && !await unlock(d, pw)) { put(d); print("SYNCHRONIZATION FAILED // TRY AGAIN", "err"); return "done"; }   // alles blijft op slot staan en de nep-Machine blijft draaien
    untuck(d); put(d); leave();
    UI.sim.reload(true);
    return "done";
  };

  if (decoyActive) {
    if (get().box) { try { clean(); } catch {} sealDisk(); }   // na een onderbreking: resten weg en verder met de schijfkopieën
    try { if (localStorage.getItem(GRANT)) tempUntil = Date.now() + 6 * TEMP_MS; } catch {}   // meteen, anders word je de eerste tel geweigerd; hieronder gaat de tijd pas echt lopen
    const w = setInterval(() => {                                  // na het herladen even TEMP ADMIN, zoals het hoort
      if (!terminalReady) return; clearInterval(w);
      try { if (localStorage.getItem(GRANT)) { localStorage.removeItem(GRANT); tempUntil = Date.now() + 6 * TEMP_MS; } } catch {}
    }, 300);
    setInterval(() => { const d = get(); if (!cur(d)) return; photo(d); put(d); }, SHOT_EVERY);
    const prev = UI.typed;
    UI.typed = text => {
      const d = get(), r = cur(d); if (r && r.lines.length < MAX_LINES) { r.lines.push([Date.now(), String(text).slice(0, 90)]); put(d); }
      if (prev) prev(text);
    };
    return;                                                        // /duress bestaat hier niet
  }

  /* ---------- echte Machine: verslag melden en instellen ---------- */
  if (locked) sealDisk();                                          // na een onderbreking: verder met de schijfkopieën
  if (!get().box) db("readwrite", s => s.delete("real")).catch(() => {});   // weer open: de versleutelde kopie is niet meer nodig
  setInterval(() => {
    if (!terminalReady || busy || simActive || !N.adminAlone()) return;
    const d = get(), f = d.log.filter(r => r.end && !r.told); if (!f.length) return;
    f.forEach(r => { r.told = true; }); put(d);
    N.mine(`DURESS SESSION RECORDED // ${f[f.length - 1].lines.length} COMMANDS, ${f[f.length - 1].shots.length} PHOTOS // /duress log`, "err");
    UI.emit("ACCESS", 3, `DURESS PASSWORD WAS USED ${N.hm(f[0].s)} // REAL DATA UNTOUCHED`, { kind: "DURESS" });
  }, 2000);
  UI.commands["/duress"] = async args => {
    if (currentRole() !== "ADMIN" || !N.adminAlone()) { N.unknownCommand(); return; }
    const a = (args[0] || "").toLowerCase(), d = get();
    if (a === "set") {
      const one = await readSecret("DURESS PASSWORD:"); if (one == null) return;
      if (one.length < 4) { print("AT LEAST 4 CHARACTERS", "err"); return; }
      const s = await sudoHash(); if (await hashPw(one, s.salt) === s.hash) { print("MUST DIFFER FROM YOUR NORMAL PASSWORD", "err"); return; }
      const two = await readSecret("REPEAT:"); if (two == null) return;
      if (one !== two) { print(L().pwMismatch, "err"); return; }
      d.salt = newSalt(); d.hash = await hashPw(one, d.salt); delete d.pub; delete d.priv; put(d);
      print("DURESS PASSWORD SET // /sudo_admin + THIS PASSWORD = A HARMLESS MACHINE. YOUR NORMAL PASSWORD BRINGS YOU BACK.", "ok");
      if (!store.get(STORE.sudo, null)) { print("YOUR NORMAL PASSWORD IS STILL THE DEFAULT ONE. CHANGE IT: /password. ONLY THEN CAN I ALSO LOCK YOUR REAL DATA.", "warn"); return; }
      const own = await readSecret("YOUR NORMAL PASSWORD, SO I CAN LOCK YOUR REAL DATA WHEN IT IS USED (ESC = DO NOT LOCK):"); if (own == null) return;
      const s2 = await sudoHash(); if (await hashPw(own, s2.salt) !== s2.hash) { print("THAT IS NOT YOUR NORMAL PASSWORD // YOUR DATA WILL ONLY BE HIDDEN, NOT LOCKED // /duress set", "err"); return; }
      Object.assign(d, await B.make(own)); if (!put(d)) return; print("YOUR REAL DATA WILL BE ENCRYPTED THE MOMENT IT IS USED, DISK COPIES TOO // FORGET YOUR NORMAL PASSWORD AND NOBODY CAN GET IT BACK, NOT EVEN ME", "warn");
    } else if (a === "off") { for (const k of ["hash", "salt", "pub", "priv"]) delete d[k]; put(d); print("DURESS PASSWORD REMOVED", "ok"); }
    else if (a === "clear") { d.log = d.log.filter(r => !r.end); put(d); print("DURESS LOG ERASED", "ok"); }
    else if (a === "log") {
      const l = d.log.filter(r => r.end); if (!l.length) { print("DURESS PASSWORD HAS NEVER BEEN USED", "ok"); return; }
      for (const r of l) {
        print(`${N.day(r.s)} ${N.hm(r.s)}-${N.hm(r.end)} // AT THE DESK: ${r.who.join(", ") || "NOBODY SEEN"}`, "warn"); N.photos(r.shots);
        r.lines.forEach(([t, x]) => print(`  ${N.hm(t)}  ${x}`, "machine"));
      }
    } else print(`DURESS PASSWORD ${d.hash ? "SET" : "NOT SET"} // REAL DATA ${d.pub ? "LOCKS WHEN USED" : "ONLY HIDDEN, NOT LOCKED"} // USED ${d.log.length}x   (/duress set | off | log | clear)`, "ok");
  };
  UI.duress = { get };
})();
