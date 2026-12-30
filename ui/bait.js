// THE MACHINE // LOKDOSSIER (feature 69): een nepdossier met een spannende naam. Wie het opent, wordt gezien.
// - /bait add <naam> (alleen ADMIN). De naam staat als CLASSIFIED tussen de echte mensen op SUBJECTS en werkt met /dossier <naam>.
// - Opent iemand anders het, dan is het heel lang aan het "ontsleutelen". Intussen worden er stil foto's gemaakt. Niets in het LOG.
// - Ben je weer alleen aan je bureau, dan hoor je wie het was. /bait log laat de foto's zien.
(function () {
  "use strict";
  const UI = window.MachineUI, N = UI.north, E = N.E, KEY = "machine.bait", MAX_SHOTS = 5;
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.list) || !Array.isArray(db.log)) db = { list: [], log: [] };
  const save = () => { db.log = db.log.slice(-20); while (!store.set(KEY, db)) { const r = db.log.find(x => x.shots.length); if (!r) break; r.shots = []; } };
  const find = t => { const s = String(t || "").trim().toLowerCase(); return s && db.list.find(b => b.name.toLowerCase() === s); };
  const box = document.createElement("div"); box.id = "baitBox"; $("feed").appendChild(box);
  let timer = null, rec = null;
  const close = () => { box.classList.remove("on"); clearInterval(timer); timer = null; if (rec) { rec.e = Date.now(); rec = null; save(); } };

  function open(b, via) {
    if (currentRole() === "ADMIN") { print(`"${b.name.toUpperCase()}" IS YOUR OWN BAIT FILE // OPENED ${db.log.filter(l => l.name === b.name).length}x // /bait log`, "warn"); return; }
    close();
    rec = { name: b.name, s: Date.now(), e: 0, via, who: [], shots: [], told: false }; db.log.push(rec);
    let n = 0, p = 0;
    const snap = () => { if (!rec) return; for (const w of N.atDesk()) if (!rec.who.includes(w)) rec.who.push(w); if (rec.shots.length < MAX_SHOTS) { const s = N.shot(96); if (s) rec.shots.push(s); } save(); };
    const blk = k => `<span class="red">${"&#9608;".repeat(k)}</span>`;
    const draw = () => { box.innerHTML = `<div class="hd">CLASSIFIED // EYES ONLY</div>SUBJECT: ${E(b.name.toUpperCase())}<br>STATUS: ${blk(9)}<br>LOCATION: ${blk(16)}<br>LINKED TO: ${blk(7)} ${blk(11)}<br><br>DECRYPTING FILE... ${p.toFixed(0)}%<div class="tbar"><i style="width:${p}%;background:var(--yellow)"></i></div><br>${p > 30 ? `KEY FRAGMENT 1/4 ACCEPTED<br>` : ""}${p > 60 ? `KEY FRAGMENT 2/4 ACCEPTED<br>` : ""}${p > 88 ? "WAITING FOR KEY SERVER..." : ""}<br><span style="color:var(--grey);font-size:10px">ESC = CLOSE</span>`; };
    closeConsole(); closeDossier(); box.classList.add("on"); draw(); snap();
    timer = setInterval(() => { n++; p += (97 - p) * .035; draw(); if (n % 6 === 0) snap(); if (n > 180) close(); }, 500);     // komt nooit verder dan 97%
  }
  UI.baitOpen = text => { const b = find(text); if (!b) return false; open(b, "/dossier"); return true; };
  UI.baitRows = role => db.list.map(b => `<tr data-ui="bait" data-v="${E(b.name)}" style="cursor:pointer"><td style="--c:var(--red)"><div class="noimg"></div></td><td>${E(b.name.toUpperCase())}</td><td><span style="color:var(--red)">CLASSIFIED</span></td><td>--</td><td>--</td><td>${E(ago(b.seen))}</td><td class="c3">--</td><td class="c1">--</td><td class="c2">--</td><td>${role === "ADMIN" ? `<span class="ax">BAIT</span>` : `<button data-ui="bait" data-v="${E(b.name)}">FILE</button>`}</td></tr>`).join("");
  $("console").addEventListener("click", e => { const x = e.target.closest('[data-ui="bait"]'); if (!x) return; e.stopPropagation(); e.preventDefault(); const b = find(x.dataset.v); if (b) open(b, "CONSOLE"); }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && box.classList.contains("on")) { e.stopPropagation(); close(); } }, true);
  setInterval(() => {
    if (!terminalReady || busy || box.classList.contains("on") || !N.adminAlone()) return;
    const f = db.log.filter(l => !l.told); if (!f.length) return;
    f.forEach(l => { l.told = true; }); save();
    for (const l of f) { N.mine(`BAIT TAKEN // "${l.name.toUpperCase()}" OPENED ${N.day(l.s)} ${N.hm(l.s)} BY ${l.who.join(", ") || "SOMEONE OUT OF VIEW"} // /bait log`, "err"); UI.emit("ACCESS", 3, `BAIT FILE "${l.name.toUpperCase()}" OPENED BY ${l.who.join(", ") || "SOMEONE OUT OF VIEW"}`, { kind: "BAIT" }); }
  }, 2000);
  UI.commands["/bait"] = async args => {
    if (currentRole() !== "ADMIN") { N.unknownCommand(); return; }
    const a = (args[0] || "").toLowerCase(), n = args.slice(1).join(" ").trim().slice(0, 40);
    if (a === "add") {
      if (!n) { print("USAGE: /bait add <name>   (for example: /bait add Samaritan)", "warn"); return; }
      if (find(n) || people.some(p => p.name.toLowerCase() === n.toLowerCase())) { print("THAT NAME IS ALREADY IN USE", "err"); return; }
      if (db.list.length >= 5) { print("5 BAIT FILES IS ENOUGH", "warn"); return; }
      db.list.push({ name: n, seen: Date.now() - 3 * 86400000 }); save(); print(`BAIT FILE "${n.toUpperCase()}" PLACED // VISIBLE ON SUBJECTS AND WITH /dossier ${n}`, "ok");
    } else if (a === "off" || a === "remove") { const l = db.list.length; db.list = n ? db.list.filter(b => b.name.toLowerCase() !== n.toLowerCase()) : []; save(); print(`${l - db.list.length} BAIT FILE${l - db.list.length === 1 ? "" : "S"} REMOVED`, "ok"); }
    else if (a === "clear") { db.log = []; save(); print("BAIT LOG ERASED", "ok"); }
    else if (a === "log") { if (!db.log.length) { print("NOBODY HAS TAKEN THE BAIT", "ok"); return; } for (const l of db.log.slice(-8)) { l.told = true; print(`${N.day(l.s)} ${N.hm(l.s)} // "${l.name.toUpperCase()}" // ${l.who.join(", ") || "NOBODY IN VIEW"} // ${Math.max(1, Math.round(((l.e || Date.now()) - l.s) / 1000))}S // VIA ${l.via}`, "warn"); N.photos(l.shots); } save(); }
    else print(`BAIT // ${db.list.map(b => b.name.toUpperCase()).join(", ") || "NONE"} // TAKEN ${db.log.length}x   (/bait add <name> | off [name] | log | clear)`, "ok");
    if (cOpen) renderConsole(false);
  };
  UI.bait = { db: () => db, close };
})();
