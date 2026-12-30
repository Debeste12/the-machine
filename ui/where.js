// THE MACHINE // WAAR IS MIJN ... (feature 117): "waar is mijn telefoon?" of /where phone. Ze zegt wanneer en op welke camera ze hem het laatst zag, met foto.
// Loopt mee met de scan die toch al naar lichamen zoekt. Zet uit met /where off. Rekenwerk: core/where.js.
(function () {
  "use strict";
  const UI = window.MachineUI, W = MachineCore.where, N = UI.north, KEY = "machine.where", NOW = 20000;
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.places)) db = { on: true, places: [] }; db.places = db.places.filter(p => p && W.ITEMS[p.c]); const m = { places: db.places, wait: [] }; let dirty = false, side = 0;
  const save = () => { dirty = false; db.places = m.places; if (!store.set(KEY, db)) for (const p of m.places) delete p.img; }, on = () => db.on && !decoyActive && terminalReady && people.some(p => p.type === "ADMIN");
  // stuk beeld met ruim wat eromheen en een kader om het voorwerp: zo herken je de plek
  function photo(v, d) { const vw = v.videoWidth, vh = v.videoHeight, x = d.x * vw, y = d.y * vh, w = d.w * vw, h = d.h * vh, W2 = Math.min(vw, Math.max(w * 3.2, vw * .45)), H2 = Math.min(vh, W2 * .7), X = Math.max(0, Math.min(vw - W2, x + w / 2 - W2 / 2)), Y = Math.max(0, Math.min(vh - H2, y + h / 2 - H2 / 2)), c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 260; c.height = Math.round(260 * H2 / W2); const k = 260 / W2; g.drawImage(v, X, Y, W2, H2, 0, 0, c.width, c.height); g.strokeStyle = "#f5d90a"; g.lineWidth = 2; g.strokeRect((x - X) * k, (y - Y) * k, w * k, h * k); return c.toDataURL("image/jpeg", .6); }
  UI.objects = (out, grid, r, v) => {
    if (!on() || !v || !v.videoWidth) return; const f = feeds.find(f => f.vid === v) || (v === video ? mainFeed : null); if (!f) return; const now = Date.now();
    for (const p of W.see(m, camKey(f.tag), W.decode(out, grid, r, v.videoWidth, v.videoHeight), now)) { try { p.img = photo(v, p); p.shot = now; } catch {} if (p.from === now) { const l = f === mainFeed ? faces.filter(x => !x.ghost) : f.hits || [], who = l.find(x => x.person); p.pid = who ? who.person.id : undefined; } } dirty = true;
  };
  // kleine camera's: om de 6 seconden is genoeg
  UI.wantObjects = () => { if (!on() || feeds.length < 2 || Date.now() - side < 6000) return false; side = Date.now(); return true; };
  setInterval(() => { if (dirty) save(); }, 15000);
  function tell(c) {
    const l = W.last(m, c), n = W.name(c); if (!l.length) { print(db.on ? `I HAVE NOT SEEN A ${n} YET` : "I AM NOT LOOKING FOR THINGS // /where on", "warn"); return; }
    const say = p => `${Date.now() - p.t < NOW ? "IN VIEW NOW" : `${N.day(p.t)} ${N.hm(p.t)}`} // ${N.cam(p.cam)}, ${W.spot(p)}${p.pid && personById(p.pid) && personById(p.pid).type !== "ADMIN" ? ` // ${pName(personById(p.pid))} WAS THERE WHEN IT APPEARED` : ""}`;
    print(`${n} // ${say(l[0])}`, "ok"); if (l[0].img) N.photos([l[0].img]); for (const p of l.slice(1)) print(`  BEFORE THAT: ${say(p)}`, "machine");
  }
  const mine = role => role === "ADMIN" || role === "TEMP ADMIN", no = () => print("I CANNOT RECOGNIZE THAT, IT IS TOO SMALL FOR ME // /guard add keys WATCHES ONE SPOT YOU CHOOSE", "warn"), prev = UI.say;
  UI.say = async (text, role) => { const q = mine(role) && !decoyActive && text.length < 120 && W.ask(text); if (!q || q.c && !W.last(m, q.c).length && !db.on) return prev ? prev(text, role) : false; if (q.no) no(); else tell(q.c); return true; };
  UI.commands["/where"] = async args => {
    const a = args.join(" ").trim().toLowerCase(); if (/^(on|aan|off|uit)$/.test(a)) { db.on = /^(on|aan)$/.test(a); save(); print(`LOOKING FOR THINGS ${db.on ? "ON" : "OFF"}`, "ok"); return; } if (/^(clear|wis)$/.test(a)) { m.places = []; m.wait = []; save(); print("FORGOTTEN WHERE EVERYTHING WAS", "ok"); return; }
    if (a) { const q = W.ask("where is " + a); if (q && q.no) no(); else if (q) tell(q.c); else print(`I ONLY RECOGNIZE: ${Object.values(W.ITEMS).map(x => x[0]).join(", ").toUpperCase()}`, "warn"); return; }
    const seen = [...new Set(m.places.slice().sort((a, b) => b.t - a.t).map(p => p.c))]; print(`THINGS // ${db.on ? "LOOKING" : "OFF"}   (/where <thing> | on | off | clear)`, "ok"); for (const c of seen) { const p = W.last(m, c)[0]; print(`  ${W.name(c).padEnd(12)} ${Date.now() - p.t < NOW ? "IN VIEW NOW" : `${N.day(p.t)} ${N.hm(p.t)}`} // ${N.cam(p.cam)}`, "machine"); } if (!seen.length) print("  NOTHING SEEN YET // TRY HOLDING UP YOUR PHONE OR A CUP", "machine");
  };
  UI.where = { state: () => m, on: () => db.on, find: c => W.last(m, c)[0] || null };
})();
