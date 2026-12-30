// THE MACHINE // WACHTSTAND (feature 130): wanneer mag ze indutten, wanneer kijkt ze op, wat maakt haar wakker, en wat zag ze intussen? Geen DOM.
// - AWAKE: alles aan. DOZE: zwart scherm en rustig kijken. LOOK: iets bewoog, dus ze kijkt even op volle snelheid, scherm nog zwart.
// - DARK: er is iemand, ze is klaarwakker, maar het scherm blijft zwart tot de ADMIN er is (alleen met /vigil dark).
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, QUIET = 60000, STILL = 10 * U.MIN, LOOK = 12000, JOIN = 2 * U.MIN, GAP = 150000, SHORT = 10 * U.MIN, MAX = 200, PART = .012;
  const fresh = now => ({ s: "AWAKE", at: now, seen: now, move: now, moves: [], n0: 0, slept: 0, leave: 0, look: 0, next: 0, blanks: 0 });

  // indutten. leave = zoveel ms de tijd om zelf weg te lopen (/vigil now)
  function sleep(st, n, now, leave = 0) { Object.assign(st, { s: "DOZE", at: now, slept: now + (leave ? 3000 : 0), leave: now + leave, n0: n, blanks: 0, next: 0, moves: [] }); return st.s; }
  // o: { n: mensen in beeld, admin: is de ADMIN erbij, moved: bewoog er iets, touch: laatste toets of muis, hold: nu niet indutten }
  function step(st, o, now) {
    if (o.moved) { st.move = now; st.moves.push(now); } st.moves = st.moves.filter(t => now - t < 20000); if (o.n) st.seen = now;
    const go = s => { if (st.s !== s) { st.s = s; st.at = now; } return s; };
    if (st.s === "AWAKE" || st.s === "DARK") {
      if (st.s === "DARK" && (o.admin || o.touch > st.slept || o.hold)) return go("AWAKE");
      // niemand te zien, of alles staat al tien minuten doodstil (iemand slaapt, of het is een poster)
      if (!o.hold && now - o.touch > QUIET && now - st.at > QUIET && (now - st.seen > QUIET || now - st.move > STILL)) { return sleep(st, o.n, now, 0); }
      return st.s;
    }
    if (o.hold || o.touch > st.slept) return go("AWAKE");
    if (now < st.leave) { st.n0 = o.n; st.moves = []; return st.s; }
    // wie er al was toen ze indutte telt pas als die echt opstaat: bewegen over minstens zes seconden
    const long = st.moves.length >= 5 && now - st.moves[0] >= 6000, who = o.n > st.n0 || o.n > 0 && long; st.n0 = Math.min(st.n0, o.n);
    if (who) return go(o.dark && !o.admin ? "DARK" : "AWAKE");
    if (st.s === "LOOK") { if (now >= st.look) go("DOZE"); return st.s; }
    // steeds niets te zien (een gordijn, een boom buiten): dan steeds minder vaak opkijken
    if (o.moved && now >= st.next) { st.blanks++; st.look = now + LOOK; st.next = st.look + Math.min(2 * U.MIN, 8000 * (st.blanks - 1)); return go("LOOK"); }
    return st.s;
  }
  const calm = st => st.s === "DOZE", black = st => st.s !== "AWAKE";

  /* ---------- wat zag ze ---------- */
  // w: { from, seen: [{ s, e, cam, who: [pid], n }], out: [{ s, e }], k: keren gekeken, d: keren te donker }. o: { cam, who, n } zonder de ADMIN
  function note(w, o, now) {
    if (!o.n) return null; const last = w.seen.filter(v => v.cam === o.cam && now - v.e < JOIN), same = v => !v.who.length || !o.who.length || v.who.some(x => o.who.includes(x));
    let v = last.reverse().find(same); if (!v) { if (w.seen.length >= MAX) w.seen.shift(); w.seen.push(v = { s: now, e: now, cam: o.cam, who: [], n: 0 }); }
    v.e = now; v.n = Math.max(v.n, o.n); for (const x of o.who) if (!v.who.includes(x)) v.who.push(x); return v;
  }
  // stond ze even helemaal stil (laptop sliep of ze was dicht)? last = laatste teken van leven
  function gap(w, last, now) { if (!last || now - last < GAP) return false; w.out.push({ s: last, e: now }); return true; }
  // afsluiten als de ADMIN terug is op camera cam. Eén tel een onbekende vlak voor ze de ADMIN herkende, was de ADMIN zelf
  function finish(w, cam, now) { const seen = w.seen.filter(v => v.who.length || v.e - v.s >= 2000 && !(v.cam === cam && now - v.e < 8000 && v.e - v.s < 8000)); return { from: w.from, to: now, seen, out: w.out, blind: w.k > 0 && w.d / w.k > .5 }; }
  const worth = r => r.seen.length > 0 || r.out.length > 0 || r.to - r.from >= SHORT;
  const dur = ms => { const m = Math.round(ms / U.MIN); return m < 1 ? "LESS THAN A MINUTE" : m < 60 ? `${m} MIN` : `${Math.floor(m / 60)}H${m % 60 ? " " + m % 60 + "M" : ""}`; };

  /* ---------- stroom ---------- */
  // b: { charging, level 0-1 } of null als de browser het niet zegt -> mag ze de laptop wakker houden?
  const power = b => !b || b.charging || b.level > .15;
  C.vigil = { QUIET, STILL, LOOK, GAP, PART, LEAVE: 60000, fresh, sleep, step, calm, black, note, gap, finish, worth, dur, power };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
