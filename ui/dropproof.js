// THE MACHINE // BEZORGBEWIJS (feature 50): bewijs dat een dead drop (34) echt gelezen is.
// - Gaat het kader van een drop open, dan maakt The Machine stil een fotootje van de ontvanger aan het bureau,
//   en nog een als het dichtgaat. Ze meet hoe lang zijn gezicht echt op de DESK-camera stond.
// - Gelezen = tekst helemaal uitgetypt en daarna lang genoeg gekeken (15 tekens per seconde, minstens 3 s).
//   Anders DISMISSED UNREAD met de reden (ENTER, WALKED AWAY, SOMEONE CAME IN, NOT LOOKING). Geen nieuwe bezorging (bewuste keuze).
// - Het LOG krijgt "DROP #3 DELIVERED TO JAN 16:02 // READ (14 S)". /drop toont ook de bezorgde drops,
//   /drop proof = lijst, /drop <nr> proof = fotootjes en tijden. Nooit de tekst, bewijs blijft 30 dagen.
// Rekenwerk: core/dropproof.js. Aangehaakt op ui/drops.js (34) via HOOK("dropShown") en HOOK("dropClosed").
(function () {
  "use strict";
  const UI = window.MachineUI, P = MachineCore.dropproof, D = MachineCore.drops;
  if (!UI || !P || !D || !UI.drops) return;   // zonder dead drop geen bezorgbewijs
  const KEY = "machine.dropproof", TICK_MS = 250, SHOT_H = 72;
  let list = P.prune(P.sanitize(store.get(KEY, [])), Date.now());
  const save = () => {
    list = P.prune(list, Date.now());
    if (store.set(KEY, list)) return;
    for (const r of list) if (r.shots.length) { r.shots = []; if (store.set(KEY, list)) return; }   // opslag vol: oudste fotootjes eerst weg
  };
  const recOf = id => list.find(r => r.id === String(id));
  let cur = null;   // het record waarvan het kader nu open is

  /* ---------- de ontvanger aan het bureau ---------- */
  function recipient(rec) {
    const l = deskFaces() || [];
    return l.find(x => x.person && x.person.id === rec.to && !x.zoomed) || null;
  }
  const sc = document.createElement("canvas");
  function shot(face) {
    try {
      const desk = deskFeed(), v = desk && (desk.vid || (desk === mainFeed ? video : null)), b = face && face.box;
      if (!v || !v.videoWidth || !b) return null;
      const m = b.width * .4, x = Math.max(0, b.x - m), y = Math.max(0, b.y - m);
      const w = Math.min(v.videoWidth - x, b.width + 2 * m), h = Math.min(v.videoHeight - y, b.height + 2 * m);
      if (w < 8 || h < 8) return null;
      sc.height = SHOT_H; sc.width = Math.round(SHOT_H * w / h);
      sc.getContext("2d").drawImage(v, x, y, w, h, 0, 0, sc.width, sc.height);
      return sc.toDataURL("image/jpeg", .6);
    } catch { return null; }
  }

  /* ---------- aanhaken op de dead drop ---------- */
  const prevShown = UI.dropShown;
  UI.dropShown = (drop, feed) => {
    let rec = recOf(drop.id);
    if (!rec) { rec = P.create(drop, Date.now()); list.push(rec); }
    P.shown(rec, Date.now());
    cur = rec;
    const f = recipient(rec);
    P.seen(rec, Date.now(), !!f);
    P.addShot(rec, shot(f));
    save();
    return prevShown ? prevShown(drop, feed) : undefined;
  };
  const prevClosed = UI.dropClosed;
  UI.dropClosed = (drop, how) => {
    const before = prevClosed ? prevClosed(drop, how) : undefined;
    const rec = recOf(drop.id);
    if (!rec) return before;
    const now = Date.now(), f = recipient(rec);
    P.seen(rec, now, !!f);
    P.closed(rec, now, how, drop.typedAt || null);
    if (f) P.addShot(rec, shot(f));
    cur = null;
    save();
    return (typeof before === "string" ? before : "") + P.logSuffix(rec);
  };
  // elke tik terwijl het kader open is: kijkt de ontvanger?
  setInterval(() => {
    if (!cur) return;
    const sh = UI.drops.showing();
    if (!sh || String(sh.id) !== cur.id) return;
    P.seen(cur, Date.now(), !!recipient(cur));
  }, TICK_MS);
  if (UI.hourly) UI.hourly.push(now => { const n = list.length; list = P.prune(list, now); if (list.length !== n) save(); });

  /* ---------- /drop uitbreiden ---------- */
  function who() {
    const role = currentRole(), sp = speaker(), p = sp && sp.person;
    return { role, name: p ? pName(p) : role === "TEMP ADMIN" ? "ADMIN" : role };
  }
  const visible = () => { const w = who(); return list.filter(r => r.status && r.status !== "SHOWING" && P.canSee(r, w.role, w.name)); };
  function photos(rec) {
    if (!rec.shots.length) { print("  NO PHOTO // RECIPIENT NOT IN VIEW", "machine"); return; }
    const row = print("  ", "machine").parentElement;
    for (const src of rec.shots) {
      const im = document.createElement("img"); im.src = src; im.alt = "PROOF";
      im.style.cssText = `height:${SHOT_H}px;margin:2px 6px 4px 0;border:1px solid var(--${rec.status === "READ" ? "white" : "yellow"});vertical-align:top`;
      row.appendChild(im);
    }
  }
  const prevCmd = UI.commands["/drop"];
  UI.commands["/drop"] = async args => {
    const a0 = (args[0] || "").toLowerCase(), a1 = (args[1] || "").toLowerCase(), PROOF = ["proof", "bewijs"];
    const proofAll = PROOF.includes(a0) && args.length === 1, proofOne = /^#?\d+$/.test(a0) && PROOF.includes(a1);
    if (!proofAll && !proofOne) {
      await prevCmd(args);
      if (!args.length && D.maySend(currentRole())) {
        const l = visible().slice(-5).reverse();
        if (l.length) { print(`DELIVERED // LAST ${l.length}   (/drop <nr> proof = photos)`, "ok"); l.forEach(r => print("  " + P.line(r), r.status === "READ" ? "machine" : "warn")); }
      }
      return;
    }
    if (!D.maySend(currentRole())) { print(denied(currentRole()), "err"); return; }
    if (proofAll) {
      const l = visible().reverse();
      if (!l.length) { print("NO DELIVERY PROOF YET // NO DROPS SHOWN IN THE LAST 30 DAYS", "ok"); return; }
      print(`DELIVERY PROOF // ${l.length} DROP${l.length === 1 ? "" : "S"} // LAST 30 DAYS   (/drop <nr> proof = photos)`, "ok");
      l.slice(0, 15).forEach(r => print("  " + P.line(r), r.status === "READ" ? "machine" : "warn"));
      return;
    }
    const nr = +a0.replace("#", ""), rec = visible().filter(r => r.nr === nr).pop();
    if (!rec) { print(`NO DELIVERY PROOF FOR DROP #${nr}`, "err"); return; }
    P.detail(rec).forEach((l, i) => print(l, i === 0 ? "ok" : /UNREAD/.test(l) ? "warn" : "machine"));
    photos(rec);
    $("out").scrollTop = $("out").scrollHeight;
  };
  UI.dropproof = { list: () => list.slice(), current: () => cur };   // voor tests
})();
