// THE MACHINE // VOORSPELLEN MET EEN RAPPORTCIJFER (155): wie verwacht ze vandaag en hoe laat, klopte het gisteren, en hoe goed is ze erin? Geen DOM, geen opslag.
// Ze telt uit jullie eigen dagen, alleen dagen waarop ze echt aanstond. Een dag loopt van 04:00 tot 04:00 (net als de dagstart) en bestaat uit 48 halve uren.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {}, U = C.util, T = C.today;
  const SLOTS = 48, KEEP = 60, ENOUGH = .75, MIN = 5, MAX = 8, GRADE = 30;
  const EASY = .75, NEVER = .2;                                // weet een simpele gok het al voor driekwart, dan zegt ze het niet; komt iemand zo zelden, dan is het "niet vandaag"
  const HALF = 28, KIND = 2, SAME = 2, LONG = .12;             // een dag telt na 28 dagen nog half. Een uur langer tijdvak moet 12% zekerder zijn, anders neemt ze het korte
  const POINTS = 4, BLIND = 10;                                // S.hist heeft elke vijf minuten een punt: vanaf vier van de zes in een half uur telt ze als aan. Zolang mag de camera daarin weg zijn (minuten)
  const row = f => Array.from({ length: SLOTS }, (_, i) => f(i) ? "1" : "0").join("");

  /* ---------- tijd ---------- */
  const time = (day, slot) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d, 4, slot * 30).getTime(); };
  const back = (day, n) => { const [y, m, d] = day.split("-").map(Number); return U.dayKey(new Date(y, m - 1, d - n, 12).getTime()); };
  // hoeveel halve uren na 04:00 van die dag. Op de klok gerekend, dus ook goed in de nacht dat de klok verzet wordt
  const slot = (day, ts) => { const d = new Date(ts), k = U.dayKey(ts); return ((k > day ? 24 : k < day ? -24 : 0) + d.getHours() - 4) * 2 + (d.getMinutes() + d.getSeconds() / 60) / 30; };
  const clock = s => `${U.pad2((4 + Math.floor(s / 2)) % 24)}:${s % 2 >= 1 ? "30" : "00"}`;

  /* ---------- een dag samenvatten ---------- */
  // w = { sightings, hist: S.hist, up: S.up, st: wat bewaard is } -> { d: dag, on: per half uur of ze keek, who: [{ pid, m: per half uur of die persoon er was }] }
  // st.blind = { half uur: minuten zonder camera } van de dag st.day: bezet door een videogesprek of eruit getrokken, dan keek ze niet
  function digest(day, w) {
    const dim = w.st && w.st.day === day && w.st.blind || {}, from = time(day, 0), to = time(day, SLOTS), who = {}, n = new Array(SLOTS).fill(0), exact = w.hist.length > 0 && w.hist[0][0] <= from;       // dicht of in slaapstand = geen punten. Verder terug weet ze alleen de uren
    if (exact) for (const [t] of w.hist) if (t >= from && t < to) n[Math.floor(slot(day, t))]++;
    for (const s of w.sightings) {
      if (s.e < from || s.s >= to) continue; const m = who[s.pid] = who[s.pid] || new Array(SLOTS).fill(false), a = Math.floor(slot(day, Math.max(s.s, from))), b = Math.floor(slot(day, Math.min(s.e, to - 1000)));
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) m[i] = true;
    }
    return { d: day, on: row(i => (exact ? n[i] >= POINTS : C.patterns.upAt(w.up, time(day, i))) && !(dim[i] >= BLIND)), who: Object.keys(who).map(pid => ({ pid, m: row(i => who[pid][i]) })) };
  }
  // de afgelopen dagen, oudste eerst. old = wat ze al had samengevat: de tijdlijn bewaart maar 4000 blokken, dit houdt het 60 dagen vast.
  // De dag van de oudste waarneming telt niet: die is misschien half
  function history(w) {
    const whole = d => d.on.length === SLOTS && d.who.every(x => x && typeof x.pid === "string" && typeof x.m === "string"), today = T.day(w.now), have = new Map((w.old || []).filter(whole).map(d => [d.d, d])), first = w.sightings.length ? T.day(w.sightings.reduce((m, s) => Math.min(m, s.s), Infinity)) : today, out = [];
    for (let i = KEEP; i > 0; i--) { const k = back(today, i), d = have.get(k) || (k > first ? digest(k, w) : null); if (d && (d.who.length || d.on.includes("1"))) out.push(d); }
    return out;
  }

  /* ---------- klopte het? ---------- */
  // een voorspelling: { pid, k, a, b }, a en b in halve uren. k = "at": die persoon is er tussen a en b. "come": komt nog (vanaf a). "not": komt niet meer. "stop": jij stopt tussen a en b
  const when = (d, pid) => { const w = d.who.find(w => w.pid === pid); return w ? w.m : ""; }, seen = (m, a, b) => m.slice(Math.max(0, a), b).includes("1"), watched = (d, a, b) => !d.on.slice(Math.max(0, a), b).includes("0");
  // op hoeveel dagen was iemand er in elk half uur, en welk deel van die uren was ze op dag d aan?
  function usual(days, pid) { const n = new Array(SLOTS).fill(0); for (const d of days) { const m = when(d, pid); for (let i = 0; i < m.length; i++) if (m[i] === "1") n[i]++; } return n; }
  function covered(d, use, a) { let all = 0, on = 0; for (let i = a; i < SLOTS; i++) { all += use[i]; if (d.on[i] === "1") on += use[i]; } return all > 0 && on / all >= ENOUGH; }
  // 1 = klopte, 0 = klopte niet, null = telt niet mee. Gezien is gezien; niet gezien telt alleen als ze echt keek
  function verdict(x, d, use) {
    const m = when(d, x.pid); if (x.k === "stop") { const last = m.lastIndexOf("1"); return last < 0 ? null : +(last >= x.a && last < x.b); }
    const s = seen(m, x.a, x.b); if (x.k === "at") return s ? 1 : watched(d, x.a, x.b) ? 0 : null; return s ? +(x.k === "come") : covered(d, use, x.a) ? +(x.k === "not") : null;
  }
  const truth = (x, d, days) => verdict(x, d, usual(days, x.pid));
  // overdag, d = vandaag tot nu toe -> open, right, wrong of off (niet gekeken)
  function state(x, d, now) {
    const m = when(d, x.pid); if (x.k === "stop") return m.lastIndexOf("1") >= x.b ? "wrong" : "open";
    if (seen(m, x.a, x.b)) return x.k === "not" ? "wrong" : "right"; return x.k !== "at" || now < x.b ? "open" : watched(d, x.a, x.b) ? "wrong" : "off";
  }

  /* ---------- wat verwacht ze? ---------- */
  const dow = day => (new Date(time(day, 16)).getDay() + 6) % 7, ago = (day, d) => Math.round((time(day, 16) - time(d, 16)) / U.DAY);      // maandag = 0
  // hoe zwaar elke dag telt voor een voorspelling over deze dag. like: 1 = zomaar een dag, 2 = dezelfde soort dag, 3 = dezelfde weekdag. Voor hoe laat je stopt telt of je de volgende dag vrij bent (vrijdag en zaterdag)
  function weigh(l, day, night) { const kind = w => night ? w === 4 || w === 5 : w > 4, w = dow(day); return l.map(d => { const e = dow(d.d); return { d, v: Math.pow(.5, ago(day, d.d) / HALF), like: e === w ? 3 : kind(e) === kind(w) ? 2 : 1 }; }); }
  // op welk deel van de dagen is iets waar? q = elke dag telt even zwaar: de simpele gok. p = eerst alle dagen, dan dezelfde soort dag, dan dezelfde weekdag; elke stap begint bij het antwoord
  // van de vorige, dus met weinig dagen blijft ze voorzichtig. Vorige week telt zwaarder dan vorige maand
  function rate(l, test, plain = test) {
    const k = [0, 0, 0], n = [0, 0, 0]; let sum = 0, all = 0; for (const x of l) { const t = test(x.d); if (t === null) continue; sum += plain(x.d); all++; for (let i = 0; i < x.like; i++) { n[i] += x.v; k[i] += x.v * t; } }
    if (all < MIN) return null; const q = sum / all; return { q, p: [1, KIND, SAME].reduce((p, m, i) => (k[i] + m * p) / (n[i] + m), q) };
  }
  // een half uur eerder of later telt een beetje mee. Anders kiest ze het tijdvak dat toevallig goed uitkwam, en is ze zekerder dan ze zou moeten zijn
  function soft(test, d, a, b) { const m = test(d, a, b), or = x => x === null ? m : x; return m === null ? null : (2 * m + or(test(d, a - 1, b - 1)) + or(test(d, a + 1, b + 1))) / 4; }
  // hoe vaak klopte zo'n soort voorspelling toen ze even zeker was?
  function adjust(raw, k, past) { const l = past.filter(x => x.o != null && x.k === k && Math.abs(x.raw - raw) < .1); return (l.reduce((s, x) => s + x.o, 0) + raw * 8) / (l.length + 8); }
  // o = { day, slot: hoe laat het nu is, people: [{ id, admin, since: de dag dat ze die persoon leerde kennen }], past }
  function predict(days, o) {
    const from = Math.max(0, Math.ceil(o.slot - .34)), out = [];
    for (const { id: pid, admin, since = (days.find(d => when(d, pid)) || o).d || o.day } of o.people) {
      const near = days.filter(d => d.d > since && d.d < o.day), l = weigh(near, o.day, admin), share = (test, a, b) => rate(l, d => soft(test, d, a, b), d => test(d, a, b));
      const say = (k, a, b, x) => { if (!x || x.q >= EASY) return; const sure = adjust(x.p, k, o.past); if (sure >= .5) out.push({ pid, k, a, b, p: U.clamp(Math.round(sure * 20) / 20, .5, .95), raw: x.p, q: x.q }); };
      const best = test => { let top = null; for (let len = 2; len < 5; len++) for (let a = from; a + len <= SLOTS; a++) { const x = share(test, a, a + len), s = x ? x.p - len / 2 * LONG : 0; if (x && (!top || s > top.s + 1e-9)) top = { a, b: a + len, s, x }; } return top; };
      if (admin) { const w = best((d, a, b) => when(d, pid).lastIndexOf("1") < from ? null : verdict({ pid, k: "stop", a, b }, d)); if (w && w.x.p >= .5) say("stop", w.a, w.b, w.x); continue; }
      // het tijdvak waarin iemand meestal aankomt; daarna de kans dat die er dan is
      const w = best((d, a, b) => { const m = when(d, pid), i = m.indexOf("1", from); return i >= a && i < b ? 1 : seen(m, a, b) || watched(d, a, b) ? 0 : null; }), t = w && share((d, a, b) => verdict({ pid, k: "at", a, b }, d), w.a, w.b); if (t && t.p >= .5) { say("at", w.a, w.b, t); continue; }
      const use = usual(near, pid), c = rate(l, d => verdict({ pid, k: "come", a: from, b: SLOTS }, d, use)); if (!c) continue; if (c.p >= .5) say("come", from, SLOTS, c); else if (c.p <= NEVER) say("not", from, SLOTS, { p: 1 - c.p, q: 1 - c.q });
    }
    // hooguit acht: wat het meest afwijkt van de simpele gok. Op tijd, dan wie nog komt, dan wie niet komt, en jij als laatste
    const mine = out.filter(x => x.k === "stop"), ORDER = ["at", "come", "not"]; return [...out.filter(x => x.k !== "stop").sort((x, y) => Math.abs(y.p - y.q) - Math.abs(x.p - x.q)).slice(0, MAX - mine.length).sort((x, y) => ORDER.indexOf(x.k) - ORDER.indexOf(y.k) || x.a - y.a), ...mine];
  }

  /* ---------- hoe goed is ze? ---------- */
  // de laatste dag die ze nakeek: { day, ok: zoveel klopten, n: zoveel telden mee, off: zoveel niet }
  function score(past) { if (!past.length) return null; const day = past.reduce((m, x) => x.day > m ? x.day : m, ""), l = past.filter(x => x.day === day), c = l.filter(x => x.o != null); return { day, ok: c.filter(x => x.o).length, n: c.length, off: l.length - c.length }; }
  // rapportcijfer over de laatste 30 dagen, pas vanaf 30 voorspellingen. Zoals bij weersvoorspellingen (Brier): fout zitten kost meer naarmate ze zekerder was.
  // 5,5 = net zo goed als een simpele gok, 10 = altijd goed
  function grade(past, day) {
    const l = past.filter(x => x.o != null && x.day >= back(day, GRADE) && x.day < day), n = l.length; if (n < GRADE) return { n, g: null };
    const miss = k => l.reduce((s, x) => s + (x[k] - x.o) * (x[k] - x.o), 0), own = miss("p"), plain = miss("q"), skill = plain ? 1 - own / plain : own ? -1 : 0; return { n, g: U.round1(U.clamp(5.5 + 4.5 * skill, 1, 10)) };
  }
  // vingerafdruk van een regel, voor het verzegelde logboek. Zonder namen; verandert er later iets aan de regel, dan klopt hij niet meer
  const mark = (day, x) => C.ledger.sha256([day, x.pid, x.k, x.a, x.b, x.p].join("|")).slice(0, 8).toUpperCase();
  // wanneer zag ze die persoon in het tijdvak voor het eerst (bij stop: wanneer zag ze jou voor het laatst)? null = niet
  function moment(x, day, sightings) {
    const stop = x.k === "stop", a = time(day, stop ? 0 : x.a), b = time(day, stop ? SLOTS : x.b); let t = null;
    for (const s of sightings) if (s.pid === x.pid && s.e >= a && s.s < b) t = stop ? Math.max(t || 0, Math.min(s.e, b)) : Math.min(t || Infinity, Math.max(s.s, a)); return t;
  }
  // st = { day, made, list, past, days, blind }. Is er een nieuwe dag begonnen, dan kijkt ze de vorige lijst na en maakt ze een nieuwe; anders komt st ongewijzigd terug.
  // w = { now, sightings, hist, up, people, ok: klopt deze regel nog met zijn vingerafdruk? }
  function roll(st, w) {
    const day = T.day(w.now), old = { day: "", list: [], past: [], days: [], ...st }; if (old.day === day) return st.list && st.past && st.days ? st : old;
    const days = history({ ...w, old: old.days, st: old }), d = days.find(d => d.d === old.day), before = days.filter(d => d.d < old.day), done = old.day < day ? old.list : [];      // lijst uit de toekomst: de klok stond verkeerd
    const past = [...old.past, ...done.map(x => { const ok = w.ok(x), t = moment(x, old.day, w.sightings); return { ...x, day: old.day, o: ok && d ? truth(x, d, before) : null, ...(t && { t }), ...(!ok && { bad: 1 }) }; })].filter(x => x.day >= back(day, GRADE));
    return { day, made: w.now, list: predict(days, { day, slot: slot(day, w.now), people: w.people, past }), past, days };
  }

  /* ---------- in woorden ---------- */
  const SAY = {
    come: ["COMES TODAY", "KOMT VANDAAG"], not: ["NOT TODAY", "NIET VANDAAG"], stop: ["STOP", "STOPT"], you: ["YOU", "JIJ"], open: ["NOT YET", "NOG NIET"], fine: ["SO FAR RIGHT", "TOT NU TOE GOED"], right: ["RIGHT", "KLOPT"], wrong: ["WRONG", "KLOPT NIET"], seen: ["SEEN", "GEZIEN"], stopped: ["YOU STOPPED", "JE STOPTE"], on: ["YOU WENT ON", "JE GING DOOR"],
    off: ["DOES NOT COUNT, I WAS OFF", "TELT NIET MEE, IK STOND UIT"], gone: ["DOES NOT COUNT, I DID NOT SEE YOU", "TELT NIET MEE, IK ZAG JE NIET"], bad: ["CHANGED AFTER SEALING, DOES NOT COUNT", "LATER VERANDERD, TELT NIET MEE"],
  };
  const hm = t => { const d = new Date(t); return `${U.pad2(d.getHours())}:${U.pad2(d.getMinutes())}`; };
  // alles wat op het scherm komt. o = wat digest nodig heeft, en { now, nl, name: pid -> naam (null = jij, undefined = kent ze niet meer), ok: klopt deze regel nog met zijn vingerafdruk? }
  // -> { list en past: [{ pid, who, what, p, note, cls }], none: waarom de lijst leeg is, score, grade: [regels], fixed }
  function tell(st, o) {
    const nl = o.nl ? 1 : 0, S = k => SAY[k][nl], today = digest(st.day, { ...o, st }), now = slot(st.day, o.now), span = x => `${clock(x.a)}-${clock(x.b)}`;
    // s = hoe het afliep (state), done = die dag is voorbij. De tijd erbij is die van de tijdlijn: in het tijdvak, of anders de eerste keer die dag
    function line(x, day, s, done) {
      const n = o.name(x.pid); if (n === undefined) return null; const stop = x.k === "stop", t = x.t || moment(x, day, o.sightings) || (stop ? null : moment({ ...x, a: 0, b: SLOTS }, day, o.sightings)), at = !t || s !== "right" && s !== "wrong" ? "" : `, ${stop ? done ? `${S("stopped")} ${hm(t)}` : S("on") : `${S("seen")} ${hm(t)}`}`;
      return { pid: x.pid, who: n === null ? S("you") : n, what: x.k === "at" ? span(x) : stop ? `${S("stop")} ${span(x)}` : S(x.k), p: `${Math.round(x.p * 100)}%`, note: s === "bad" ? S("bad") : s === "off" ? S(stop ? "gone" : "off") : s === "open" ? S(x.k === "not" ? "fine" : "open") : S(s) + at, cls: { right: "ok", wrong: "warn", bad: "err" }[s] || "sys" };
    }
    const list = st.list.map(x => line(x, st.day, o.ok(x) ? state(x, today, now) : "bad", false)).filter(Boolean), last = score(st.past), g = grade(st.past, st.day), n = st.days.length;
    const past = last ? st.past.filter(x => x.day === last.day).map(x => line(x, x.day, x.bad ? "bad" : x.o == null ? "off" : x.o ? "right" : "wrong", true)).filter(Boolean) : [];
    const when = last && (last.day === back(st.day, 1) ? nl ? "GISTEREN" : "YESTERDAY" : new Date(time(last.day, 16)).toLocaleDateString(nl ? "nl-NL" : "en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase().replace(/\./g, ""));
    return { list, past, none: list.length ? "" : n < MIN ? nl ? `IK HEB ${n} VAN DE ${MIN} DAGEN DIE IK NODIG HEB` : `I HAVE ${n} OF THE ${MIN} DAYS I NEED` : nl ? "NIETS WAT IK BETER WEET DAN EEN GOK" : "NOTHING I KNOW BETTER THAN A GUESS",
      score: !last ? "" : !last.n ? `${when}: ${S("off")}` : nl ? `${when}: ${last.ok} VAN ${last.n} GOED` : `${when}: ${last.ok} OF ${last.n} RIGHT`,
      grade: g.g == null ? [nl ? `CIJFER NA ${GRADE} VOORSPELLINGEN, NU ${g.n}` : `GRADE AFTER ${GRADE} PREDICTIONS, NOW ${g.n}`] : nl ? [`CIJFER, LAATSTE ${GRADE} DAGEN: ${g.g.toFixed(1).replace(".", ",")}`, "(5,5 = EEN SIMPELE GOK)"] : [`GRADE, LAST ${GRADE} DAYS: ${g.g.toFixed(1)}`, "(5.5 = A SIMPLE GUESS)"],
      fixed: nl ? `STAAT VAST SINDS ${hm(st.made)} // VERZEGELD IN HET LOGBOEK` : `FIXED SINCE ${hm(st.made)} // SEALED IN THE LOG` };
  }
  // je vraagt naar iemand die niet op de lijst staat
  function why(days, p, name, nl) {
    const l = p.since ? days.filter(d => d.d > p.since) : days, n = l.length, k = l.filter(d => when(d, p.id).includes("1")).length;
    return n < MIN ? nl ? `NOG GEEN VOORSPELLING VOOR ${name} // IK HEB ${MIN} DAGEN NODIG, NU ${n}` : `NO PREDICTION FOR ${name} YET // I NEED ${MIN} DAYS, I HAVE ${n}` : nl ? `GEEN VOORSPELLING VOOR ${name} VANDAAG // GEZIEN OP ${k} VAN DE ${n} DAGEN` : `NO PREDICTION FOR ${name} TODAY // SEEN ON ${k} OF ${n} DAYS`;
  }

  C.expect = { SLOTS, GRADE, slot, clock, time, back, digest, history, truth, state, predict, score, grade, mark, moment, roll, tell, why };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
