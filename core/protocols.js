// THE MACHINE // PROTOCOLLEN (feature 61): je eigen ALS-DAN-regels, in gewone taal (Engels of Nederlands).
//   IF viktor AT garage AFTER 22:00 THEN ALERT "garage at night"        ALS onbekende BIJ ingang 5 MIN DAN MELD
// parse() maakt er een regel van, holds() kijkt of hij nu klopt, step() laat hem één keer afgaan per keer dat hij waar wordt,
// en replay() speelt de tijdlijn terug: zo zie je vooraf hoe vaak een regel was afgegaan.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const COOL = 10 * U.MIN, MAX = 40;
  const camKey = t => String(t || "").replace(/^CAM_\d+_/, "").replace(/^CAM_/, "").toUpperCase();
  const DAYS = { MON: 0, MONDAY: 0, MAANDAG: 0, TUE: 1, TUESDAY: 1, DINSDAG: 1, WED: 2, WEDNESDAY: 2, WOENSDAG: 2, THU: 3, THURSDAY: 3, DONDERDAG: 3, FRI: 4, FRIDAY: 4, VRIJDAG: 4, SAT: 5, SATURDAY: 5, ZATERDAG: 5, SUN: 6, SUNDAY: 6, ZONDAG: 6 };
  const TAGS = ["ADMIN", "IRRELEVANT THREAT", "THREAT TO SYSTEM", "THREAT", "INDIGO", "FRIENDLY", "ASSET", "ANALOG INTERFACE", "IRRELEVANT"];
  const LEVELS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"], NLLEVEL = { LAAG: "LOW", MIDDEL: "MEDIUM", HOOG: "HIGH", KRITIEK: "CRITICAL" };
  const MODES = ["MONITORING", "SURVEILLANCE", "DEFENSE", "STANDBY"];
  const ACTS = { ALERT: "ALERT", ALARM: "ALERT", WARN: "ALERT", WAARSCHUW: "ALERT", LOG: "LOG", NOTE: "LOG", MELD: "ALERT", NOTEER: "LOG", CASE: "CASE", ZAAK: "CASE", WATCH: "WATCH", VOLG: "WATCH", MODE: "MODE", STAND: "MODE", LOCK: "LOCK", VERGRENDEL: "LOCK", COVER: "COVER", DEKMANTEL: "COVER" };
  const bad = m => { throw new Error(m); };
  const time = s => { if (s === undefined) bad("WHAT TIME? // USE 22:00"); const m = /^(\d{1,2})(?:[:.](\d\d))?$/.exec(s || ""); if (!m || +m[1] > 24 || +(m[2] || 0) > 59) bad(`"${s}" IS NOT A TIME // USE 22:00`); return +m[1] * 60 + +(m[2] || 0); };

  // woorden met tekst tussen aanhalingstekens als één stuk
  const tokens = s => (String(s).match(/"[^"]*"|\S+/g) || []);
  const split = (list, words) => list.reduce((r, w) => { if (words.includes(w.toUpperCase())) r.push([]); else r[r.length - 1].push(w); return r; }, [[]]);

  // ctx: { people: [{ id, name, type }], cams: ["GARAGE", ...] }
  function subject(ws, ctx) {
    const s = ws.join(" ").toUpperCase().replace(/^(A|AN|THE|EEN|DE|HET)\s+/, "").replace(/^#/, "");
    if (!s) bad("WHO? // USE A NAME, A TAG, ANYONE, UNKNOWN OR NOBODY");
    if (/^(ANYONE|SOMEONE|ANYBODY|IEMAND)$/.test(s)) return { any: true };
    if (/^(NOBODY|NO ONE|NOONE|NIEMAND)$/.test(s)) return { none: true };
    if (/^(UNKNOWN|STRANGER|ONBEKENDE?|VREEMDE)$/.test(s)) return { unknown: true };
    const p = ctx.people.find(p => p.name.toUpperCase() === s || p.type === "ADMIN" && s === "ADMIN" || p.nr === s);
    if (p) return { pid: p.id, name: p.name.toUpperCase() };
    if (TAGS.includes(s)) return { tag: s };
    bad(`I DO NOT KNOW "${s}" // USE A NAME, A TAG, ANYONE, UNKNOWN OR NOBODY`);
  }
  function camera(w, ctx) {
    const s = camKey(w), hit = ctx.cams.map(camKey).find(c => c === s || c.replace(/_/g, "") === s.replace(/_/g, "") || c.replace(/^S?\d+_/, "") === s);
    if (!hit) bad(`NO CAMERA "${w.toUpperCase()}" // KNOWN: ${ctx.cams.map(camKey).join(", ") || "NONE"}`);
    return hit;
  }
  function condition(ws, ctx) {
    const up = ws.map(w => w.toUpperCase()), j = up.join(" ");
    let m;
    if ((m = /^(?:THREAT LEVEL|LEVEL|DREIGING|NIVEAU)(?: (?:IS|AT LEAST|MINSTENS))? (\w+)$/.exec(j))) { const l = NLLEVEL[m[1]] || m[1]; if (!LEVELS.includes(l)) bad("LEVEL IS LOW, MEDIUM, HIGH OR CRITICAL"); return [{ k: "LEVEL", min: LEVELS.indexOf(l) }]; }
    if (/^(A |EEN )?(WEAPON|WAPEN)( DETECTED| GEZIEN)?$/.test(j)) return [{ k: "EVENT", cat: "WEAPON" }];
    if (/^(A |EEN )?(NEW |NIEUW )?(NUMBER|NUMMER)$/.test(j)) return [{ k: "EVENT", cat: "NUMBER", kind: "ISSUED" }];
    if (/^(CAMERA )?(TAMPER|TAMPERED|SABOTAGE)$/.test(j)) return [{ k: "EVENT", cat: "CAMERA", sev: 2 }];
    if (/^(I AM|I'M|IK BEN) (AWAY|WEG)$/.test(j) || /^ADMIN (IS )?(AWAY|WEG)$/.test(j)) return [{ k: "AWAY" }];
    // los tijdstuk, of een persoon met een plek en tijd erachter
    const out = [], who = [];
    let i = 0, cam = null, dur = 0;
    while (i < ws.length) {
      const w = up[i];
      if (["AT", "ON", "IN", "BIJ", "OP"].includes(w) && up[i + 1]) {
        if (/^WEEKDAYS?$|^WERKDAG(EN)?$/.test(up[i + 1])) { out.push({ k: "DAYS", d: [0, 1, 2, 3, 4] }); i += 2; continue; }
        if (/^WEEKENDS?$/.test(up[i + 1])) { out.push({ k: "DAYS", d: [5, 6] }); i += 2; continue; }
        const dn = up[i + 1].replace(/S$/, ""); if (dn in DAYS) { out.push({ k: "DAYS", d: [DAYS[dn]] }); i += 2; continue; }
        if (/^(NIGHT|NACHT)$/.test(up[i + 1])) { out.push({ k: "TIME", a: 23 * 60, b: 6 * 60 }); i += 2; continue; }
        cam = camera(ws[i + 1], ctx); i += 2; continue;
      }
      if (w === "BETWEEN" || w === "TUSSEN") { if (!["AND", "EN", "-", "TO", "TOT"].includes(up[i + 2])) bad("USE: BETWEEN 22:00 TO 06:00"); out.push({ k: "TIME", a: time(ws[i + 1]), b: time(ws[i + 3]) }); i += 4; continue; }
      if (w === "AFTER" || w === "NA") { out.push({ k: "TIME", a: time(ws[i + 1]), b: 1440 }); i += 2; continue; }
      if (w === "BEFORE" || w === "VOOR") { out.push({ k: "TIME", a: 0, b: time(ws[i + 1]) }); i += 2; continue; }
      if (w === "FOR" || w === "LANG" || w === "LONGER") { i++; continue; }
      if (/^\d+$/.test(w) && /^(MIN|MINS|MINUTES?|MINUTEN|MINUUT)$/.test(up[i + 1] || "")) { dur = +w; i += 2; continue; }
      if (/^\d+$/.test(w) && /^(S|SEC|SECONDS?|SECONDEN)$/.test(up[i + 1] || "")) { dur = +w / 60; i += 2; continue; }
      if (["IS", "SEEN", "STAYS", "COMES", "ARRIVES", "WALKS", "IN VIEW", "VIEW", "KOMT", "STAAT", "BLIJFT", "GEZIEN", "WORDT", "TOGETHER", "SAMEN", "BEELD", "ZIT"].includes(w)) { i++; continue; }
      if (cam || dur || out.length) bad(`I DO NOT UNDERSTAND "${ws[i].toUpperCase()}"`);
      who.push(ws[i]); i++;
    }
    if (who.length) {
      const parts = split(who, ["WITH", "MET", "+"]).filter(x => x.length).map(x => subject(x, ctx));
      out.unshift({ k: "SEEN", who: parts, cam, ms: dur * U.MIN });
    } else if (cam || dur) bad("WHO? // USE A NAME, A TAG, ANYONE, UNKNOWN OR NOBODY");
    if (!out.length) bad("EMPTY CONDITION");
    return out;
  }
  function action(ws) {
    const a = ACTS[(ws[0] || "").toUpperCase()];
    if (!a) bad(`UNKNOWN ACTION "${(ws[0] || "").toUpperCase()}" // USE ALERT, LOG, CASE, WATCH, MODE, LOCK OR COVER`);
    const text = ws.slice(1).join(" ").replace(/^"|"$/g, "");
    if (a === "MODE" && !MODES.includes(text.toUpperCase())) bad("MODE IS MONITORING, SURVEILLANCE, DEFENSE OR STANDBY");
    return a === "MODE" ? { a, text: text.toUpperCase() } : text ? { a, text } : { a };
  }
  function parse(text, ctx) {
    const t = tokens(text), up = t.map(w => w.toUpperCase());
    const i = ["IF", "WHEN", "ALS", "WANNEER"].includes(up[0]) ? 1 : 0, th = up.findIndex(w => w === "THEN" || w === "DAN");
    if (th < 0) bad("USE: IF <who/when> THEN <action>   (/protocol examples)");
    let c = t.slice(i, th);
    // "BETWEEN 22:00 AND 06:00": die AND hoort bij de tijd
    for (let k = 0; k < c.length; k++) if (/^(BETWEEN|TUSSEN)$/i.test(c[k]) && /^(AND|EN)$/i.test(c[k + 2] || "")) c[k + 2] = "TO";
    const conds = split(c, ["AND", "EN"]).flatMap(x => x.length ? condition(x, ctx) : bad("EMPTY CONDITION")), acts = split(t.slice(th + 1), ["AND", "EN"]).map(x => x.length ? action(x) : bad("EMPTY ACTION"));
    if (!acts.length) bad("WHAT SHOULD I DO? // ADD AN ACTION AFTER THEN");
    if (conds.every(x => x.k === "TIME" || x.k === "DAYS")) bad("ONLY A TIME IS NOT ENOUGH // ADD WHO OR WHAT");
    return { conds, acts };
  }

  /* ---------- kijken of het klopt ---------- */
  // s: { now, present: [{ pid, type, cam, since }], unknown: [{ no, cam, since }], level: 0..3, admin: bool, events: [recente] }
  const inTime = (now, a, b) => { const d = new Date(now), m = d.getHours() * 60 + d.getMinutes(); return a <= b ? m >= a && m < b : m >= a || m < b; };
  function matches(w, s, cam, ms) {
    const near = x => (!cam || camKey(x.cam) === cam) && s.now - x.since >= ms;
    if (w.unknown) return s.unknown.filter(near);
    const l = s.present.filter(x => near(x) && (w.any || w.pid && x.pid === w.pid || w.tag && x.type === w.tag));
    return w.any ? l.concat(s.unknown.filter(near)) : l;
  }
  // -> { ok, hits: [wie het deed waar worden] }
  function holds(rule, s) {
    const hits = [];
    for (const c of rule.conds) {
      if (c.k === "TIME") { if (!inTime(s.now, c.a, c.b)) return { ok: false }; }
      else if (c.k === "DAYS") { if (!c.d.includes((new Date(s.now).getDay() + 6) % 7)) return { ok: false }; }
      else if (c.k === "LEVEL") { if (s.level < c.min) return { ok: false }; }
      else if (c.k === "AWAY") { if (s.admin) return { ok: false }; }
      else if (c.k === "EVENT") { const e = (s.events || []).find(e => e.cat === c.cat && (!c.kind || e.kind === c.kind) && e.sev >= (c.sev || 0)); if (!e) return { ok: false }; hits.push({ pid: e.pid, cam: e.cam }); }
      else if (c.who[0].none) { if (matches({ any: true }, s, c.cam, 0).length) return { ok: false }; }
      else {
        const sets = c.who.map(w => matches(w, s, c.cam, c.ms));
        if (sets.some(x => !x.length)) return { ok: false };
        // twee mensen = samen, dus bij dezelfde camera en niet dezelfde persoon
        if (sets.length > 1) { const a = sets[0].find(x => sets.slice(1).every(l => l.some(y => y !== x && camKey(y.cam) === camKey(x.cam)))); if (!a) return { ok: false }; hits.push(a, ...sets.slice(1).map(l => l.find(y => y !== a && camKey(y.cam) === camKey(a.cam)))); }
        else hits.push(sets[0][0]);
      }
    }
    return { ok: true, hits };
  }
  // laat een regel afgaan op het moment dat hij waar wordt, met rust ertussen. Verandert rule.on / rule.last / rule.n
  function step(rule, s, cool) {
    const h = holds(rule, s), was = rule.on;
    rule.on = h.ok;
    if (!h.ok || was || rule.last && s.now - rule.last < (cool == null ? COOL : cool)) return null;
    rule.last = s.now; rule.n = (rule.n || 0) + 1;
    return h.hits;
  }
  // de regel over het verleden: [{ ts, hits }]
  function replay(rule, o) {
    const from = o.from, to = o.to, pts = new Set(), ms = Math.max(0, ...rule.conds.map(c => c.ms || 0));
    const S = o.sightings.filter(s => s.e >= from && s.s <= to), K = (o.unknowns || []).filter(u => u.e >= from && u.s <= to);
    for (const b of [...S, ...K]) { pts.add(Math.max(from, b.s)); pts.add(b.e + 1); if (ms && b.s + ms <= b.e) pts.add(b.s + ms); }
    // tijdgrenzen van de regel tellen ook als moment
    for (const c of rule.conds) if (c.k === "TIME" || c.k === "DAYS") for (let d = U.startOfDay(from); d <= to; d = U.startOfDay(d + 36 * U.HOUR)) for (const m of c.k === "TIME" ? [c.a, c.b] : [0]) { const t = d + m * U.MIN; if (t >= from && t <= to) pts.add(t); }
    for (const e of o.events || []) if (e.ts >= from && e.ts <= to && rule.conds.some(c => c.k === "EVENT")) { pts.add(e.ts); pts.add(e.ts + 60001); }
    const r = { ...rule, on: false, last: 0, n: 0 }, out = [], desk = o.isAdminAt || (() => true);
    for (const t of [...pts].sort((a, b) => a - b)) {
      const present = S.filter(x => x.s <= t && x.e >= t).map(x => ({ pid: x.pid, type: x.type, cam: x.cam, since: x.s }));
      const hits = step(r, { now: t, present, unknown: K.filter(x => x.s <= t && x.e >= t).map(x => ({ no: x.no, cam: x.cam, since: x.s })), level: 0, admin: desk(t, present),
        events: (o.events || []).filter(e => e.ts <= t && t - e.ts <= 60000) });
      if (hits) out.push({ ts: t, hits });
    }
    return out;
  }
  const fresh = (st, text, ctx) => { if (st.list.length >= MAX) bad(`NO MORE THAN ${MAX} PROTOCOLS`); const p = parse(text, ctx), r = { nr: ++st.seq, text: text.trim(), on: false, off: false, n: 0, last: 0, ...p }; st.list.push(r); return r; };
  function sanitize(raw) {
    if (!raw || !Array.isArray(raw.list)) return { seq: 0, list: [] };
    const list = raw.list.filter(r => r && r.nr && Array.isArray(r.conds) && Array.isArray(r.acts) && typeof r.text === "string").map(r => ({ ...r, on: false }));
    return { seq: Math.max(+raw.seq || 0, ...list.map(r => r.nr), 0), list };
  }
  const examples = nl => ['IF anyone AT entrance BETWEEN 23:00 AND 06:00 THEN ALERT "someone at the door"', "IF unknown AT entrance 2 MIN THEN CASE", "IF threat WITH friendly THEN ALERT AND MODE defense", "IF I am away AND unknown AT desk THEN LOCK AND ALERT", nl ? "ALS indigo BIJ hallway DAN NOTEER" : "IF indigo AT hallway THEN NOTE"];
  C.protocols = { COOL, examples, LEVELS, parse, holds, step, replay, fresh, sanitize, camKey };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
