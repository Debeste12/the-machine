// THE MACHINE // STRUIKELDRAAD (feature 92): /wire add door, en sleep een lijn over het camerabeeld. Ze houdt bij wie eroverheen loopt, wanneer en welke kant op.
// Was je weg, dan hoor je het als je weer alleen bent. Rekenwerk: core/wire.js.
(function () {
  "use strict";
  const UI = window.MachineUI, W = MachineCore.wire, N = UI.north, KEY = "machine.wire", MAX = 4, KEEP = 200, IMGS = 20;
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.list) || !Array.isArray(db.log)) db = { list: [], log: [] };
  const save = () => { db.log = db.log.slice(-KEEP); db.log.slice(0, -IMGS).forEach(x => { delete x.img; }); store.set(KEY, db); }, st = new Map(), wait = [], c = document.createElement("canvas");
  const feedOf = x => feeds.find(f => camKey(f.tag) === x.cam && f.vid && f.vid.readyState >= 2 && f.vid.videoWidth);
  // wie er nu loopt: op het grote beeld het hele lichaam, op de andere camera's het gezicht. Plek = midden, 0-1 van het beeld
  function points(f) {
    const v = f.vid, at = b => ({ x: (b.x + b.width / 2) / v.videoWidth, y: (b.y + b.height / 2) / v.videoHeight, box: b });
    if (f !== mainFeed) return (fresh(f) ? f.hits : []).filter(h => h.box).map((h, i) => ({ id: "h" + (h.person ? h.person.id : i), ...at(h.box), who: () => h.person ? h.person.id : null }));
    const now = performance.now(), l = bodies.filter(b => now - b.seen < 400).map(b => ({ id: "b" + b.id, ...at(b.box), who: () => { const t = tracks.find(t => t.body === b) || b.lastTrack; return t && t.person ? t.person.id : null; } }));
    return l.concat(tracks.filter(t => !t.ghost && t.detection && !(t.body && bodies.includes(t.body))).map(t => ({ id: t._wire || (t._wire = "t" + Math.random()), ...at(t.detection.box), who: () => t.person ? t.person.id : null })));
  }
  function photo(f, b) { try { const v = f.vid, m = b.width * .2, x = Math.max(0, b.x - m), y = Math.max(0, b.y - m), w = Math.min(v.videoWidth - x, b.width + 2 * m), h = Math.min(v.videoHeight - y, b.height + 2 * m); c.height = 110; c.width = Math.max(1, Math.min(180, Math.round(110 * w / h))); c.getContext("2d").drawImage(v, x, y, w, h, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .6); } catch { return null; } }
  setInterval(() => {
    if (!db.list.length || !terminalReady || decoyActive) return; const now = Date.now();
    for (const w of db.list) { const f = feedOf(w); if (!f) continue; const p = points(f), s = st.get(w.name) || st.set(w.name, new Map()).get(w.name); for (const e of W.step(s, w, p, now)) { const o = p.find(x => x.id === e.id); wait.push({ at: now + 2500, who: o.who, pid: o.who(), x: { ts: now, name: w.name, cam: w.cam, dir: e.dir, img: photo(f, o.box), told: adminOnDesk() } }); } }
    for (const q of wait.slice()) { q.pid = q.pid || q.who(); if (now < q.at) continue; wait.splice(wait.indexOf(q), 1); const p = q.pid && personById(q.pid); if (p && p.type === "ADMIN") q.x.told = true; q.x.pid = p ? p.id : null; db.log.push(q.x); save(); }     // na 2,5 s: dan is het gezicht meestal ook herkend
  }, 150);
  const name = x => x.pid && personById(x.pid) ? pName(personById(x.pid)) : "UNKNOWN", arrow = x => x.dir === "IN" ? "> IN " : "< OUT";
  setInterval(() => { if (!terminalReady || busy || pendingSecret || !N.adminAlone()) return; const l = db.log.filter(x => !x.told); if (!l.length) return; l.forEach(x => { x.told = true; }); save(); N.mine(`TRIPWIRE // CROSSED ${l.length}X WHILE YOU WERE AWAY // ${[...new Set(l.map(x => `${name(x)} (${x.name.toUpperCase()} ${N.hm(x.ts)})`))].slice(-5).join(", ")}   (/wire log)`, "err"); }, 2000);
  let svg = null, hide = 0;
  function show(ms) {                                              // draden even laten zien, met een pijl naar de IN-kant
    if (svg) svg.remove(); const host = $("feed"), f = mainFeed, l = db.list.filter(w => f && w.cam === camKey(f.tag)); if (!l.length) return; const V = N.view(f, host.clientWidth, host.clientHeight); svg = document.createElement("div"); svg.id = "wireShow";
    svg.innerHTML = `<svg>${l.map(w => { const a = V.from(w.a), b = V.from(w.b), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], mid = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let n = [-(b[1] - a[1]) / L * 34, (b[0] - a[0]) / L * 34]; const V2 = V.to([m[0] + n[0], m[1] + n[1]]); if (W.side(w, V2) < W.side(w, mid)) n = [-n[0], -n[1]]; const t = [m[0] + n[0], m[1] + n[1]]; return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><line class="ar" x1="${m[0]}" y1="${m[1]}" x2="${t[0]}" y2="${t[1]}"/><circle cx="${t[0]}" cy="${t[1]}" r="4"/><text x="${t[0] + 8}" y="${t[1] + 4}">${N.E(w.name.toUpperCase())} IN</text>`; }).join("")}</svg>`; host.appendChild(svg); clearTimeout(hide); hide = setTimeout(() => { svg.remove(); svg = null; }, ms || 8000);
  }
  N.spy("/wire", "draw a line and see who crosses it", async args => {
    const a = (args[0] || "").toLowerCase(), n = args.slice(1).join(" ").trim().slice(0, 24), w = db.list.find(x => x.name.toLowerCase() === n.toLowerCase());
    if (a === "add") {
      if (!n || w || db.list.length >= MAX) { print(!n ? "USAGE: /wire add <name>   (for example: /wire add door)" : w ? "THAT NAME IS ALREADY IN USE" : `NO MORE THAN ${MAX} WIRES`, "warn"); return; } if (!mainFeed) { print("NO CAMERA", "err"); return; }
      print("DRAG A LINE ACROSS THE CAMERA VIEW, WHERE THE MIDDLE OF A BODY PASSES", "warn"); const d = await N.drag("line", "DRAG A LINE WHERE PEOPLE PASS // ESC = CANCEL"); if (!d || Math.hypot((d.a[0] - d.b[0]) * d.w / d.h, d.a[1] - d.b[1]) < .08) { print("CANCELLED // DRAG A LONGER LINE", "err"); return; }
      db.list.push({ name: n, cam: d.cam, a: d.a, b: d.b, ar: d.w / d.h, flip: false }); save(); show(); print(`TRIPWIRE "${n.toUpperCase()}" SET @ ${N.cam(d.cam)} // THE ARROW POINTS IN (/wire flip ${n} = OTHER WAY)`, "ok"); return;
    }
    if (a === "flip" && w) { w.flip = !w.flip; st.delete(w.name); save(); show(); print("ARROW TURNED AROUND", "ok"); return; }
    if (a === "off") { const l = db.list.length; db.list = n ? db.list.filter(x => x !== w) : []; save(); print(l > db.list.length ? "TRIPWIRE REMOVED" : "NO SUCH WIRE", l > db.list.length ? "ok" : "err"); return; }
    if (a === "clear") { db.log = []; save(); print("TRIPWIRE LOG ERASED", "ok"); return; }
    if (a === "log") { if (!db.log.length) { print("NOBODY CROSSED A WIRE YET", "ok"); return; } for (const x of db.log.slice(-10)) print(`  ${N.day(x.ts).padEnd(6)} ${N.hm(x.ts)}  ${x.name.toUpperCase().padEnd(10)} ${arrow(x)}  ${name(x)}`, "machine"); N.photos(db.log.slice(-6).map(x => x.img).filter(Boolean)); return; }
    const day = MachineCore.util.startOfDay(Date.now()); print(`TRIPWIRES // ${db.list.length}   (/wire add <name> | flip <name> | off [name] | log | clear)`, "ok"); for (const x of db.list) { const l = db.log.filter(o => o.name === x.name && o.ts >= day); print(`  ${x.name.toUpperCase().padEnd(12)} ${N.cam(x.cam).padEnd(10)} TODAY ${l.filter(o => o.dir === "IN").length} IN, ${l.filter(o => o.dir === "OUT").length} OUT${feedOf(x) ? "" : " // CAMERA OFFLINE"}`, "machine"); } show();
  });
  UI.wire = { db: () => db, points };
})();
