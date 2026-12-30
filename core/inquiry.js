// THE MACHINE // ONDERZOEK (feature 128): uit losse waarnemingen een zaak maken, verklaringen tegen elkaar afwegen en pas een nummer geven als het klopt.
// - Bewijs is altijd iets wat een camera echt gezien heeft, met tijd, camera en een foto van dat moment. Zonder foto telt het niet mee.
// - Er staat altijd minstens één onschuldige verklaring tegenover. De zekerheid volgt uit de regel van Bayes: hoe goed past dit bij elke verklaring?
// - Tien keer op één dag zegt minder dan één keer op drie dagen: herhaling op dezelfde dag telt nauwelijks, en elke volgende dag iets minder.
// - Ze voorspelt wanneer iemand weer komt en kijkt of dat klopt. Daarna leert ze van jouw oordeel welke aanwijzingen hier iets zeggen.
// st: { seq, mode, learn: { soort: [goed, fout] }, list: [{ nr, who, name, opened, closed, how, last, obs: [{ id, kind, ts, cam, of, ph, lag }], asked, pred, seqNr, sure }] }
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, camKey = t => String(t || "").replace(/^CAM_\d+_/, "");
  const SURE = .8, MIN_DAYS = 2, IDLE = 14 * U.DAY, KEEP = 60 * U.DAY, MAX_OPEN = 12, MAX_OBS = 80, TOL = 45 * U.MIN, NEAR = 60;
  const BAD = ["STALK", "PC", "SCOUT"], GOOD = ["SCHEDULE", "KNOWN", "CHANCE"], ALL = [...BAD, ...GOOD];
  const PRIOR = { STALK: .04, PC: .05, SCOUT: .05, SCHEDULE: .2, KNOWN: .26, CHANCE: .4 };
  // hoe goed past een waarneming bij elke verklaring (1 = zegt niets), in de volgorde van ALL
  const FIT = {
    HOUR:   [1.2, 1.5, 2,   3,   1,   1],
    NIGHT:  [1.5, 3,   4,   1.2, 1,   1],
    CAMERA: [1.5, 1.5, 3,   1.2, 1.2, 1],
    LOITER: [2,   1.5, 4,   .8,  1.2, 1],
    FOLLOW: [6,   1,   1.5, 1.2, 1.5, 1],
    DESK:   [1,   5,   1.3, 1,   2,   1],
    DENIED: [1,   5,   1.5, .7,  .6,  1],
    RETURN: [1.5, 1.2, 2.5, 1.5, 3,   1],
    CALM:   [.8,  .8,  .75, 1,   1.3, 1.2],
    HIT:    [1.2, 1.3, 1.3, 4,   1.6, .5],
    MISS:   [.6,  .6,  .6,  .35, .9,  1.3],
    YES:    [.15, .15, .15, 5,   5,   1],
    NO:     [3,   3,   3,   .15, .15, 1],
  };
  const SIGNAL = new Set(["HOUR", "NIGHT", "CAMERA", "LOITER", "FOLLOW", "DESK", "DENIED", "RETURN"]), STRONG = new Set(["NIGHT", "FOLLOW", "DESK", "DENIED"]), BARE = new Set(["CALM", "MISS", "YES", "NO"]);
  const dayW = i => Math.max(.25, [1, .8, .65, .5, .4, .3][i] || 0), sameDay = [1, .3];
  const MODES = ["after", "both", "separate"];
  const empty = () => ({ seq: 0, mode: "after", learn: {}, list: [] });
  function sanitize(raw) { const st = empty(); if (!raw || typeof raw !== "object" || !Array.isArray(raw.list)) return st; Object.assign(st, raw); st.list = raw.list.filter(c => c && c.nr && c.who && Array.isArray(c.obs)); if (!MODES.includes(st.mode)) st.mode = "after"; if (!st.learn || typeof st.learn !== "object") st.learn = {}; st.seq = Math.max(+raw.seq || 0, 0, ...st.list.map(c => c.nr)); return st; }
  const open = st => st.list.filter(c => !c.closed), find = (st, nr) => st.list.find(c => c.nr === +nr) || null;

  /* ---------- waarnemingen verzamelen ---------- */
  // o: { now, people, sightings, events, witness, traces, admins, related, photo(who, cam, ts) -> foto-id of null } -> [{ who, id, kind, ts, cam, of, lag, ph }]
  function gather(o) {
    const out = [], ppl = Object.fromEntries(o.people.map(p => [p.id, p])), ok = id => ppl[id] && !C.threat.TRUSTED.has(ppl[id].type), from = o.now - IDLE;
    const add = (who, kind, ts, cam, x) => { if (ts < from || ts > o.now) return; const ph = x && x.ph || (BARE.has(kind) ? null : o.photo(who, cam, ts)); if (!ph && !BARE.has(kind)) return; out.push({ who, id: `${kind}:${ts}`, kind, ts, cam: camKey(cam), ...x, ph: ph || undefined }); };
    const night = new Set(o.events.filter(e => e.kind === "NIGHT" && e.pid).map(e => e.pid + Math.round(e.ts / 1e4)));
    for (const e of o.events) {
      if (!e.pid || !ok(e.pid)) continue;
      if (e.cat === "ACCESS" && e.kind === "DENIED") add(e.pid, "DENIED", e.ts, e.cam);
      if (e.cat === "ANOMALY" && /^(HOUR|NIGHT|CAMERA|LOITER)$/.test(e.kind || "") && !(e.kind === "HOUR" && night.has(e.pid + Math.round(e.ts / 1e4)))) add(e.pid, e.kind, e.ts, e.cam);   // 's nachts is ook een ongewoon uur: één keer tellen
    }
    for (const r of o.witness || []) for (const w of r.who || []) if (w.pid && ok(w.pid)) add(w.pid, "DESK", r.s, "DESK", { ph: r.shots && r.shots.length ? "w:" + r.id : null });
    const T = o.traces || [];
    for (const t of T) {
      const who = "t" + t.nr, days = new Set();
      for (const v of t.visits) { const k = U.dayKey(v.s), h = new Date(v.s).getHours(); if (days.size && !days.has(k)) add(who, "RETURN", v.s, v.cam); days.add(k); if (h < 5) add(who, "NIGHT", v.s, v.cam); if (v.e - v.s >= 10 * U.MIN) add(who, "LOITER", v.s, v.cam); }
    }
    const un = T.flatMap(t => t.visits.map(v => ({ no: t.nr, cam: v.cam, s: v.s, e: v.e }))), id = x => /^u\d+$/.test(x) && !ppl[x] ? "t" + x.slice(1) : x;
    for (const f of C.tail.find({ sightings: o.sightings, unknowns: un, now: o.now, trusted: C.threat.TRUSTED, typeOf: i => (ppl[i] || {}).type, related: o.related })) if (ppl[f.who]) for (const h of f.hits) add(id(f.by), "FOLLOW", h.ts, h.cam, { of: f.who, lag: Math.round(h.lag / 1000) });
    return out.sort((a, b) => a.ts - b.ts);
  }
  // wanneer was deze persoon te zien (profiel of spoor)
  const seen = (o, who) => o.sightings.filter(s => s.pid === who).concat(...(o.traces || []).filter(t => "t" + t.nr === who).map(t => t.visits));

  /* ---------- afwegen ---------- */
  const learnW = (st, k) => { const [r, w] = (st.learn || {})[k] || [0, 0]; return U.clamp(2 * (r + 2) / (r + w + 4), .4, 1.5); };
  const target = c => { const n = {}; for (const x of c.obs) if (x.of) n[x.of] = (n[x.of] || 0) + 1; const t = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return t ? t[0] : null; };
  // -> { list: [{ h, p, pro: [soort], con: [soort] }] sterkste eerst, sure: kans dat er echt iets is, top: sterkste verdenking, days }
  function weigh(st, c, type) {
    const has = k => c.obs.some(x => x.kind === k), tgt = target(c), H = ALL.filter(h => h === "STALK" ? !!tgt : h === "PC" ? has("DESK") || has("DENIED") : true), E = {};
    // per soort: hoeveel keer telt het mee
    for (const k of Object.keys(FIT)) {
      const days = {}; for (const x of c.obs) if (x.kind === k && (k !== "FOLLOW" || x.of === tgt) && (x.ph || BARE.has(k))) { const d = U.dayKey(x.ts); days[d] = (days[d] || 0) + 1; }
      const n = Object.keys(days).sort().reduce((s, d, i) => s + dayW(i) * sameDay.slice(0, days[d]).reduce((a, b) => a + b, 0), 0); if (n) E[k] = n * (SIGNAL.has(k) ? learnW(st, k) : 1);
    }
    const pre = h => PRIOR[h] * (h === "KNOWN" ? (type === "FRIENDLY" || type === "INDIGO" ? 3 : 1) * (c.fine ? 3 : 1) : 1) * (BAD.includes(h) && /THREAT/.test(type || "") ? 2.5 : 1);
    const L = Object.fromEntries(H.map(h => [h, Math.log(pre(h)) + Object.entries(E).reduce((s, [k, n]) => s + n * Math.log(FIT[k][ALL.indexOf(h)]), 0)])), top = Math.max(...Object.values(L)), Z = H.reduce((s, h) => s + Math.exp(L[h] - top), 0);
    const list = H.map(h => {
      const d = Object.entries(E).map(([k, n]) => { const f = x => Math.log(FIT[k][ALL.indexOf(x)]); return [k, n * (f(h) - H.filter(x => x !== h).reduce((s, x) => s + f(x), 0) / (H.length - 1))]; });
      return { h, bad: BAD.includes(h), p: Math.exp(L[h] - top) / Z, pro: d.filter(x => x[1] > .15).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]), con: d.filter(x => x[1] < -.15).sort((a, b) => a[1] - b[1]).slice(0, 3).map(x => x[0]) };
    }).sort((a, b) => b.p - a.p);
    const bad = list.filter(x => x.bad), days = new Set(c.obs.filter(x => SIGNAL.has(x.kind) && x.ph).map(x => U.dayKey(x.ts))).size;
    return { list, sure: bad.reduce((s, x) => s + x.p, 0), top: bad[0], days, target: tgt };
  }

  /* ---------- voorspellen ---------- */
  // twee keer op dezelfde weekdag rond dezelfde tijd, of op twee dagen vlak na elkaar: dan verwacht ze de volgende keer
  function predict(c, now) {
    const l = c.obs.filter(x => SIGNAL.has(x.kind) || x.kind === "HIT"), min = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); }, day = t => U.startOfDay(t), gap = (a, b) => Math.abs(min(a) - min(b));
    for (let i = l.length - 1; i > 0; i--) for (let j = i - 1; j >= 0; j--) {
      const a = l[j], b = l[i], n = Math.round((day(b.ts) - day(a.ts)) / U.DAY); if (gap(a.ts, b.ts) > NEAR || n !== 7 && n !== 1 && n !== 14) continue;
      const step = n === 1 ? 1 : 7, m = Math.round((min(a.ts) + min(b.ts)) / 2); let at, k = step;
      do { const d = new Date(b.ts); at = new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, 0, m).getTime(); k += step; } while (at - TOL < now);
      return { at, cam: b.cam, weekly: step === 7 };
    }
    return null;
  }

  /* ---------- een ronde ---------- */
  // o: als bij gather, plus up (wanneer stond ze aan). -> { opened, closed, ready: [{ c, w }], found }
  function step(st, o) {
    const now = o.now, out = { opened: [], closed: [], ready: [], found: 0 }, all = gather(o), type = who => (o.people.find(p => p.id === who) || {}).type, alive = who => /^t\d+$/.test(who) && !type(who) ? (o.traces || []).some(t => "t" + t.nr === who) : !!type(who);
    const by = {}; for (const x of all) (by[x.who] = by[x.who] || []).push(x);
    for (const who of Object.keys(by)) {
      let c = open(st).find(c => c.who === who); const before = st.list.filter(c => c.who === who && c.closed), cut = Math.max(0, ...before.map(c => c.closed)), l = by[who].filter(x => x.ts > cut);
      if (!c) {
        if (!l.some(x => STRONG.has(x.kind)) && l.length < 2 || open(st).length >= MAX_OPEN) continue;
        c = { nr: ++st.seq, who, opened: now, last: l[l.length - 1].ts, obs: [] }; if (before.some(b => /^(WRONG|EXPLAINED)$/.test(b.how) && now - b.closed < KEEP)) c.fine = true;       // hier zat ze er al eens naast
        st.list.push(c); out.opened.push(c);
      }
      for (const { who: _, ...x } of l) if (!c.obs.some(y => y.id === x.id)) { c.obs.push(x); c.last = Math.max(c.last, x.ts); out.found++; }
    }
    for (const c of open(st)) {
      const S = seen(o, c.who);
      // gewone dagen tellen ook: iemand die er rustig is, is meestal gewoon rustig
      for (const d of new Set(S.filter(s => s.s > Math.max(c.opened, now - IDLE)).map(s => U.dayKey(s.s)))) if (d !== U.dayKey(now) && !c.obs.some(x => U.dayKey(x.ts) === d)) { const s = S.find(s => U.dayKey(s.s) === d); c.obs.push({ id: "CALM:" + d, kind: "CALM", ts: s.s, cam: camKey(s.cam) }); }
      // kwam de voorspelling uit?
      if (c.pred && now > c.pred.at + TOL) {
        const p = c.pred, s = S.find(s => s.s <= p.at + TOL && s.e >= p.at - TOL), at = s && Math.max(s.s, p.at - TOL), ph = s && o.photo(c.who, s.cam, at); let up = true; for (let t = p.at - TOL; t <= p.at + TOL; t += 15 * U.MIN) if (!C.patterns.upAt(o.up || {}, t)) up = false;
        if (s && ph) c.obs.push({ id: "HIT:" + p.at, kind: "HIT", ts: at, cam: camKey(s.cam), ph }); else if (!s && up) c.obs.push({ id: "MISS:" + p.at, kind: "MISS", ts: p.at, cam: p.cam });
        c.pred = null;
      }
      if (!c.pred) c.pred = predict(c, now);
      if (c.obs.length > MAX_OBS) c.obs = c.obs.sort((a, b) => a.ts - b.ts).slice(-MAX_OBS); c.obs.sort((a, b) => a.ts - b.ts);
      const w = weigh(st, c, type(c.who)); c.sure = Math.round(w.sure * 1000) / 1000;
      if (!alive(c.who)) { end(c, now, "GONE"); out.closed.push(c); continue; }
      if (c.seqNr) continue;                                                     // er is al een nummer: wachten op jouw oordeel
      if (now - Math.max(c.last, 0) >= IDLE) { end(c, now, "QUIET"); out.closed.push(c); continue; }
      if (w.sure < .08 && (w.days >= 3 || c.obs.some(x => x.kind === "YES"))) { end(c, now, "EXPLAINED"); out.closed.push(c); continue; }
      if (w.sure >= SURE && w.days >= MIN_DAYS) out.ready.push({ c, w });
    }
    st.list = st.list.filter(c => !c.closed || now - c.closed < KEEP);
    return out;
  }
  function end(c, now, how) { c.closed = now; c.how = how; c.pred = null; }

  /* ---------- jij ---------- */
  // welke vraag zou het meest helpen? Hooguit één per zaak; ja = er is niets aan de hand
  function question(c, w) { if (c.closed || c.seqNr || c.obs.some(x => x.kind === "YES" || x.kind === "NO")) return null; const n = c.obs.filter(x => SIGNAL.has(x.kind) && x.ph).length; if (n < 2 || w.sure < .2) return null; return w.top.h === "STALK" ? "TOGETHER" : w.top.h === "PC" ? "PC" : "EXPECTED"; }
  function answer(c, yes, now) { c.obs.push({ id: "ANSWER", kind: yes ? "YES" : "NO", ts: now, cam: "" }); c.last = Math.max(c.last, now); }
  // klopte het? Alle aanwijzingen in deze zaak gaan daarna iets zwaarder of lichter wegen
  function verdict(st, c, right, now) {
    if (c.how === "RIGHT" || c.how === "WRONG") return false; for (const k of new Set(c.obs.filter(x => SIGNAL.has(x.kind) && x.ph).map(x => x.kind))) { const l = st.learn[k] = st.learn[k] || [0, 0]; l[right ? 0 : 1]++; } end(c, now, right ? "RIGHT" : "WRONG"); st.done = st.done || [0, 0]; st.done[right ? 0 : 1]++; return true;
  }
  const learned = st => Object.keys(st.learn).map(k => ({ kind: k, w: learnW(st, k), right: st.learn[k][0], wrong: st.learn[k][1] })).filter(x => FIT[x.kind] && Math.abs(x.w - 1) > .05).sort((a, b) => b.w - a.w);
  const photos = (st, now) => new Set(st.list.filter(c => !c.closed || now - c.closed < 30 * U.DAY).flatMap(c => c.obs.map(x => x.ph)).filter(Boolean));

  /* ---------- in woorden ---------- */
  const say = (h, n, t) => ({ STALK: `${n} IS FOLLOWING ${t}`, PC: `${n} IS AFTER SOMETHING ON YOUR PC`, SCOUT: `${n} IS CHECKING THIS PLACE OUT`, SCHEDULE: `${n} HAS A NEW SCHEDULE`, KNOWN: `${n} HAS A GOOD REASON TO BE HERE`, CHANCE: "COINCIDENCE" })[h];
  const WORD = { HOUR: "HERE AT AN UNUSUAL TIME", NIGHT: "HERE AT NIGHT", CAMERA: "SOMEWHERE NEW", LOITER: "HUNG AROUND", FOLLOW: "RIGHT BEHIND SOMEONE", DESK: "AT YOUR PC WITHOUT YOU", DENIED: "REFUSED COMMAND", RETURN: "CAME BACK", CALM: "NORMAL DAYS", HIT: "CAME WHEN I EXPECTED", MISS: "DID NOT COME WHEN I EXPECTED", YES: "YOU SAID IT IS FINE", NO: "YOU SAID IT IS NOT" };
  C.inquiry = { SURE, MIN_DAYS, IDLE, TOL, BAD, MODES, FIT, WORD, empty, sanitize, open, find, gather, weigh, predict, step, question, answer, verdict, learned, learnW, photos, target, say, end, SIGNAL };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
