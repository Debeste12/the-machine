// THE MACHINE // BEWAAKT VOORWERP (feature 71): /guard add laptop, en sleep een kader om het voorwerp op het camerabeeld.
// Verplaatst iemand het terwijl jij weg bent, dan bewaart ze stil een foto van ervoor en erna en wie er was. Je hoort het als je weer alleen bent.
// Verplaats je het zelf, dan onthoudt ze gewoon de nieuwe plek. Rekenwerk: core/guard.js.
(function () {
  "use strict";
  const UI = window.MachineUI, G = MachineCore.guard, N = UI.north, KEY = "machine.guard", MAX = 5, WHO_MS = 60000, VIEWS = 3, SETTLE = 10000, id = x => x.name + "|" + x.cam;
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.list) || !Array.isArray(db.log)) db = { list: [], log: [] };
  db.list = db.list.filter(x => x && x.name && x.r && Array.isArray(x.ref) && x.ref.length === G.N * G.N);
  const save = () => { db.log = db.log.slice(-15); while (!store.set(KEY, db)) { const r = db.log.find(x => x.before); if (!r) break; r.before = r.after = null; } };
  const run = new Map(), clean = new Map(), who = new Map();            // naam en camera -> toestand; idem -> laatste goede foto; camera -> [{ n, t }]
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  const feedOf = x => feeds.find(f => camKey(f.tag) === x.cam && f.vid && f.vid.readyState >= 2 && f.vid.videoWidth);
  const rect = (x, v) => [x.r[0] * v.videoWidth, x.r[1] * v.videoHeight, x.r[2] * v.videoWidth, x.r[3] * v.videoHeight];
  function patch(x, v) { c.width = c.height = G.N; g.drawImage(v, ...rect(x, v), 0, 0, G.N, G.N); return G.gray(g.getImageData(0, 0, G.N, G.N).data); }
  function photo(x, v) { const [a, b, w, h] = rect(x, v), m = .5, X = Math.max(0, a - w * m), Y = Math.max(0, b - h * m), W = Math.min(v.videoWidth - X, w * (1 + 2 * m)), H = Math.min(v.videoHeight - Y, h * (1 + 2 * m)); c.height = 96; c.width = Math.max(1, Math.round(96 * W / H)); g.drawImage(v, X, Y, W, H, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .6); }
  // gezichten en lichamen op deze camera, in beeldpunten
  function peopleOn(f) { return f === mainFeed ? faces.filter(o => !o.ghost).map(o => ({ b: o.detection.box, n: o.person ? pName(o.person) : "UNKNOWN" })) : (fresh(f) ? f.hits : []).filter(h => h.box).map(h => ({ b: h.box, n: h.person ? pName(h.person) : "UNKNOWN" })); }
  function blocked(x, v, ppl, f) {
    const [a, b, w, h] = rect(x, v), hit = (q, m) => q.x - m < a + w && q.x + q.width + m > a && q.y - m < b + h && q.y + q.height + m > b;
    return ppl.some(p => hit(p.b, p.b.width * .3)) || f === mainFeed && bodies.some(o => performance.now() - o.seen < 1000 && o.box && hit(o.box, 0) && o.box.width * o.box.height < .85 * v.videoWidth * v.videoHeight);
  }
  setInterval(() => {
    if (!terminalReady || !db.list.length) return;
    const now = Date.now(), admin = adminOnDesk();
    for (const x of db.list) {
      const f = feedOf(x); if (!f || UI.tampered && UI.tampered(f) && UI.tamperState(f).state !== "FROZEN") continue;     // camera zelf afgedekt: dat meldt /tamper al
      const ppl = peopleOn(f), seen = (who.get(x.cam) || []).filter(o => now - o.t < WHO_MS && !ppl.some(p => p.n === o.n)); who.set(x.cam, seen.concat([...new Set(ppl.map(p => p.n))].map(n => ({ n, t: now }))));
      let p; try { p = patch(x, f.vid); } catch { continue; }
      const st = run.get(id(x)) || run.set(id(x), Object.assign(G.start(x.ref), { moved: !!x.moved })).get(id(x)), blk = blocked(x, f.vid, ppl, f), r = G.step(st, { patch: p, now, blocked: blk, admin });
      if (!st.moved && !blk && G.same(st.ref, p) > .8) { clean.set(id(x), photo(x, f.vid)); st.ok = now; }
      if (!r) continue;
      x.ref = st.ref.map(Math.round); x.moved = st.moved;
      const near = who.get(x.cam).map(o => o.n), open = db.log.find(o => o.name === x.name && !o.told && !o.back && o.cam !== x.cam);
      if (r === "moved" && open) { open.by = [...new Set([...(open.by || [open.cam]), x.cam])]; open.who = [...new Set([...open.who, ...near])]; }     // een andere camera zag het ook: zelfde voorval
      else if (r === "moved") db.log.push({ name: x.name, ts: now, cam: x.cam, by: [x.cam], who: near, before: clean.get(id(x)) || x.img || null, after: photo(x, f.vid), told: false });
      if (r === "back") { const l = db.log.slice().reverse().find(o => o.name === x.name && !o.back); if (l) l.back = now; }
      if (r === "accepted") x.img = photo(x, f.vid);
      save();
    }
  }, 500);
  setInterval(() => {
    if (!terminalReady || busy || !N.adminAlone()) return;
    const now = Date.now(), l = db.log.filter(o => !o.told && now - o.ts > SETTLE); if (!l.length) return;                                        // even wachten: misschien ziet een andere camera het nog staan
    for (const o of l) { o.told = true; const doubt = !o.back && G.verdict(state(o.name)) === "doubt", t = `"${o.name.toUpperCase()}" WAS MOVED ${N.day(o.ts)} ${N.hm(o.ts)}${o.back ? ` AND PUT BACK ${N.hm(o.back)}` : ""} // SEEN NEARBY: ${o.who.join(", ") || "NOBODY IN VIEW"}${o.by && o.by.length > 1 ? ` // SEEN BY ${o.by.length} CAMERAS` : ""}${doubt ? " // BUT ANOTHER CAMERA STILL SEES IT IN ITS PLACE. DID A CAMERA MOVE?" : ""}`; o.doubt = doubt; N.mine(t + " // /guard log", doubt ? "warn" : "err"); UI.emit("ANOMALY", doubt ? 1 : 3, t, { cam: o.cam, kind: "GUARD" }); }
    save();
  }, 2000);

  // staat contact aan (ui/contact.js), dan hoor je het op je telefoon, ook als je weg bent
  setInterval(() => { if (!UI.objectMoved) return; const now = Date.now(); for (const o of db.log) if (!o.told && !o.sent && !o.back && now - o.ts > SETTLE && now - o.ts < 10 * 60000 && G.verdict(state(o.name)) !== "doubt") { o.sent = true; UI.objectMoved(o); save(); } }, 2000);

  // wat elke camera nu van dit voorwerp vindt
  const state = n => db.list.filter(x => x.name === n).map(x => { const s = run.get(id(x)); return !feedOf(x) || !s ? "blind" : s.moved ? "moved" : Date.now() - (s.ok || 0) < 5000 ? "place" : "blind"; });
  // kader slepen op het camerabeeld (ui/north.js)
  async function select() {
    const d = await N.drag("box", "DRAG A BOX AROUND THE OBJECT // ESC = CANCEL"); if (!d) return null;
    const x0 = Math.min(d.a[0], d.b[0]), y0 = Math.min(d.a[1], d.b[1]), w = Math.abs(d.a[0] - d.b[0]), h = Math.abs(d.a[1] - d.b[1]);
    return w * d.w < 16 || h * d.h < 16 ? null : { cam: d.cam, r: [x0, y0, w, h] };
  }
  UI.commands["/guard"] = async args => {
    if (currentRole() !== "ADMIN") { N.unknownCommand(); return; }
    const a = (args[0] || "").toLowerCase(), n = args.slice(1).join(" ").trim().slice(0, 30), same = x => x.name.toLowerCase() === n.toLowerCase();
    if (a === "add") {
      if (!n) { print("USAGE: /guard add <name>   (for example: /guard add laptop)", "warn"); return; }
      const had = db.list.filter(same); if (had.length >= VIEWS || !had.length && new Set(db.list.map(x => x.name)).size >= MAX) { print(had.length ? `NO MORE THAN ${VIEWS} CAMERAS PER OBJECT` : `NO MORE THAN ${MAX} OBJECTS`, "err"); return; }
      if (!mainFeed) { print("NO CAMERA", "err"); return; } if (had.some(x => x.cam === camKey(mainFeed.tag))) { print(`${N.cam(camKey(mainFeed.tag))} ALREADY WATCHES IT // SHOW ANOTHER CAMERA FIRST TO ADD A SECOND VIEW`, "err"); return; }
      print("DRAG A BOX AROUND THE OBJECT ON THE CAMERA VIEW", "warn");
      const s = await select(); if (!s) { print("CANCELLED // DRAG A LARGER BOX", "err"); return; }
      const x = { name: had.length ? had[0].name : n, ...s }, f = feedOf(x); if (!f) { print("CAMERA OFFLINE", "err"); return; }
      x.ref = patch(x, f.vid);
      if (!G.usable(x.ref)) { print("NOT ENOUGH DETAIL THERE // DRAG THE BOX SO THE EDGES OF THE OBJECT ARE INSIDE", "err"); return; }
      x.img = photo(x, f.vid); db.list.push(x); save(); print(`GUARDING "${n.toUpperCase()}" @ ${N.cam(x.cam)}${had.length ? ` // ${had.length + 1} CAMERAS NOW` : ""}`, "ok"); N.photos([x.img]);
    } else if (a === "off" || a === "remove") { for (const x of db.list) if (!n || same(x)) { run.delete(id(x)); clean.delete(id(x)); } const k = new Set(db.list.map(x => x.name)).size; db.list = n ? db.list.filter(x => !same(x)) : []; save(); const gone = k - new Set(db.list.map(x => x.name)).size; print(`${gone} OBJECT${gone === 1 ? "" : "S"} NO LONGER GUARDED`, "ok"); }
    else if (a === "clear") { db.log = []; save(); print("GUARD LOG ERASED", "ok"); }
    else if (a === "log") { if (!db.log.length) print("NOTHING WAS MOVED", "ok"); for (const o of db.log.slice(-6)) { o.told = true; print(`${N.day(o.ts)} ${N.hm(o.ts)} // "${o.name.toUpperCase()}" MOVED${o.back ? ` // PUT BACK ${N.hm(o.back)}` : ""}${o.doubt ? " (IN DOUBT: ANOTHER CAMERA STILL SAW IT)" : ""} // SEEN NEARBY: ${o.who.join(", ") || "NOBODY IN VIEW"} // BEFORE, AFTER:`, "warn"); N.photos([o.before, o.after].filter(Boolean)); } save(); }
    else { print(`GUARDED OBJECTS // ${new Set(db.list.map(x => x.name)).size}   (/guard add <name> | off [name] | log | clear)`, "ok"); for (const x of db.list) print(`  ${x.name.toUpperCase().padEnd(16)} ${N.cam(x.cam).padEnd(12)} ${!feedOf(x) ? "CAMERA OFFLINE" : x.moved ? "MOVED" : "IN PLACE"}`, x.moved ? "err" : "machine"); }
  };
  // "let op mijn tas" (ui/talk.js): ziet ze het ding nu zelf staan (/where), dan hoef je geen kader te slepen. -> naam van de camera, of null
  function auto(name) {
    const W = MachineCore.where, c = W.known(name), n = String(name).slice(0, 30); if (c == null || !UI.where || !UI.where.on() || db.list.some(x => x.name.toLowerCase() === n.toLowerCase()) || new Set(db.list.map(x => x.name)).size >= MAX) return null;
    const near = UI.where.state().places.filter(p => p.c === c && Date.now() - p.t < 15000); if (near.length !== 1) return null; const p = near[0], x0 = Math.max(0, p.x), y0 = Math.max(0, p.y), r = [x0, y0, Math.min(1, p.x + p.w) - x0, Math.min(1, p.y + p.h) - y0], x = { name: n, cam: camKey(p.cam), r }, f = feedOf(x);
    if (!f || r[2] * f.vid.videoWidth < 16 || r[3] * f.vid.videoHeight < 16 || blocked(x, f.vid, peopleOn(f), f)) return null; try { x.ref = patch(x, f.vid); } catch { return null; } if (!G.usable(x.ref)) return null;
    x.img = photo(x, f.vid); db.list.push(x); save(); N.photos([x.img]); return N.cam(x.cam);
  }
  UI.guard = { db: () => db, run: () => run, auto };
})();
