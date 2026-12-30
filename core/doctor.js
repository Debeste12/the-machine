// THE MACHINE // CORE // opslag nakijken vóór het starten. Eén kapot stukje in de opslag mag haar niet laten vastlopen:
// wat klopt blijft, wat niet klopt gaat eruit, en van het origineel blijft een kopie (machine.damaged.*).
(function (root) {
  "use strict";
  const C = root.MachineCore = root.MachineCore || {};
  const COPY = "machine.damaged.";
  const obj = v => !!v && typeof v === "object" && !Array.isArray(v), num = v => typeof v === "number" && isFinite(v), str = v => typeof v === "string";
  const face = d => Array.isArray(d) && d.length === 128 && d.every(num);
  // elke regel: waarde -> [schone waarde, aantal weggegooide stukken]; null = helemaal onbruikbaar
  const list = item => v => { if (!Array.isArray(v)) return null; const out = v.map(item).filter(x => x != null); return [out, v.length - out.length + out.filter(x => x.__fixed && delete x.__fixed).length]; };
  const fixed = (was, now) => { now.__fixed = true; return now; };
  const only = (a, ok) => a === undefined ? undefined : Array.isArray(a) ? a.filter(ok) : [];
  // veld nalopen; alleen aanraken als er echt iets mis is
  function tidy(o, rules) {
    let n = null; for (const [k, ok] of Object.entries(rules)) { const v = o[k]; if (v === undefined) continue; const w = ok(v); if (w !== v && !(Array.isArray(v) && Array.isArray(w) && v.length === w.length)) { n = n || { ...o }; if (w === undefined) delete n[k]; else n[k] = w; } }
    return n ? fixed(o, n) : o;
  }
  const arr = ok => v => only(v, ok), any = () => true, keep = ok => v => ok(v) ? v : undefined;
  const RULES = {
    "machine.people": list(p => {
      if (!obj(p) || !str(p.type) || !(p.name === undefined || str(p.name))) return null;
      const ds = Array.isArray(p.descriptors) ? p.descriptors.filter(face) : face(p.descriptor) ? [p.descriptor] : []; if (!ds.length) return null;          // zonder gezicht is het geen profiel
      const o = tidy(p, { descriptors: arr(face), voice: arr(x => x != null), voiceLearned: arr(x => x != null), learned: arr(l => obj(l) && face(l.d)), recent: arr(l => obj(l) && face(l.d)), alike: arr(x => x != null) }); return o;
    }),
    "machine.memory": v => { if (!obj(v)) return null; const out = {}; let n = 0; for (const [k, m] of Object.entries(v)) { if (!obj(m)) { n++; continue; } const t = tidy({ ...m, notes: m.notes === undefined ? [] : m.notes, chat: m.chat === undefined ? [] : m.chat }, { notes: arr(x => obj(x) && str(x.text)), chat: arr(x => obj(x) && str(x.content)), sightings: x => num(x) ? x : 0, seconds: x => num(x) ? x : 0 }); if (t.__fixed) { n++; delete t.__fixed; } out[k] = t; } return [out, n]; },
    "machine.visits": list(v => obj(v) && (v.name === undefined || str(v.name)) ? v : null),
    "machine.review": list(e => obj(e) && face(e.d) && num(e.ts) ? e : null),
    "machine.sightings": list(e => obj(e) && str(e.pid) && num(e.s) && num(e.e) ? e : null),
    "machine.links": v => { if (!obj(v)) return null; const out = {}; let n = 0; for (const [k, l] of Object.entries(v)) if (obj(l) && k.includes("|")) out[k] = l; else n++; return [out, n]; },
    "machine.cases": list(c => obj(c) && num(c.nr) && num(c.s) && num(c.e) ? tidy({ ...c, pids: c.pids === undefined ? [] : c.pids, cams: c.cams === undefined ? [] : c.cams, events: c.events === undefined ? [] : c.events, notes: c.notes === undefined ? [] : c.notes }, { pids: arr(str), cams: arr(str), events: arr(obj), notes: arr(obj) }) : null),
    "machine.caseseq": v => num(v) ? [v, 0] : null,
    "machine.map": v => obj(v) ? [obj(v.cams) ? v : { ...v, cams: {} }, 0] : v === null ? [v, 0] : null,
    "machine.lang": v => v === "en" || v === "nl" ? [v, 0] : null,
    "machine.voicelang": v => v === "en" || v === "nl" ? [v, 0] : null,
    "machine.tuning": v => { if (v === null) return [v, 0]; return list(x => obj(x) ? x : null)(v); },
    "machine.facedrift": v => obj(v) ? [v, 0] : null,
    "machine.unknowns": v => { if (v === null) return [v, 0]; return list(u => obj(u) && num(u.s) && num(u.e) ? u : null)(v); },
    "machine.threathist": v => { if (v === null) return [v, 0]; return list(h => Array.isArray(h) && h.length === 2 ? h : null)(v); },
  };
  // De losse vensters. Per sleutel: de vaste velden, en bij een lijst wat elk onderdeel minstens moet hebben
  // (s = tekst, n = getal, o = object, a = lijst; met ? = mag ontbreken). Een lijst met alleen teksten: "s".
  const IS = { s: str, n: num, o: obj, a: Array.isArray }, okay = (v, t) => v === undefined || v === null ? t.endsWith("?") : IS[t[0]](v);
  const item = spec => x => typeof spec === "string" ? (okay(x, spec) ? x : null) : obj(x) && Object.entries(spec).every(([k, t]) => okay(x[k], t)) ? x : null;
  const plain = v => v === null || obj(v) ? [v, 0] : null, lines = spec => v => v === null ? [v, 0] : list(item(spec))(v);
  // o: vaste velden (fout = dat veld weg, de app vult het aan), l: lijsten in het object
  const shape = (l, o = {}) => v => { if (v === null) return [v, 0]; if (!obj(v)) return null; const out = { ...v }; let n = 0;
    for (const [k, spec] of Object.entries(l)) { if (!Array.isArray(v[k])) { out[k] = []; if (v[k] !== undefined) n++; continue; } out[k] = v[k].map(item(spec)).filter(x => x != null); n += v[k].length - out[k].length; }
    for (const [k, [t, d]] of Object.entries(o)) if (!okay(v[k], t)) { out[k] = d(); n++; } return [out, n]; };
  const O = () => ({}), Z = () => 0, LINE = { pid: "s", k: "s", a: "n", b: "n", p: "n", raw: "n", q: "n" };      // LINE: een voorspelling (core/expect.js)
  Object.assign(RULES, {
    "machine.events": lines({ ts: "n", cat: "s", text: "s" }), "machine.uptime": plain, "machine.camfirst": plain,
    "machine.approach": plain, "machine.behaviour": plain, "machine.cards": plain, "machine.meetings": plain, "machine.shadow": plain, "machine.tried": plain, "machine.today": plain, "machine.undo": plain, "machine.nextstats": plain, "machine.cover": plain, "machine.knock": plain,
    "machine.head": shape({}, { tilt: ["o?", O] }), "machine.board": shape({}, { pos: ["o", O], notes: ["o", O] }),
    "machine.bait": shape({ list: { name: "s" }, log: { who: "a", shots: "a" } }), "machine.canary": shape({ docs: { to: "a" } }), "machine.contact": shape({ wait: { kind: "s", key: "s", ts: "n", text: "s" }, log: { id: "s", ts: "n", text: "s", keys: "a" } }, { phone: ["o?", () => null], vapid: ["o?", () => null], ans: ["o", O], sent: ["o", O], last: ["n?", Z] }), "machine.focus": shape({ log: { ts: "n", min: "n" } }), "machine.expect": shape({ list: LINE, past: { ...LINE, day: "s", o: "n?" }, days: { d: "s", on: "s", who: "a" } }, { day: ["s?", () => ""], made: ["n?", Z], seal: ["n?", Z], blind: ["o?", O] }), "machine.guard": shape({ list: { name: "s", cam: "s" }, log: { name: "s", ts: "n" } }),
    "machine.wire": shape({ list: { name: "s", cam: "s", a: "o", b: "o" }, log: { name: "s", ts: "n" } }), "machine.noise": shape({ log: { s: "n", e: "n" } }, { slots: ["o", O], told: ["n?", Z] }),
    "machine.pad": shape({ books: { nr: "n" } }, { seq: ["n?", Z] }), "machine.remind": shape({ list: { nr: "n", kind: "s", text: "s" } }, { seq: ["n?", Z] }), "machine.remote": shape({ list: { name: "s", h: "s" } }), "machine.talk": shape({ learned: { t: "s", l: "a" } }, {}), "machine.where": shape({ places: { c: "n", cam: "s", t: "n" } }), "machine.duress": shape({ log: "o" }), "machine.video": shape({ list: { nr: "n", id: "s", to: "s", state: "s", at: "n" } }, { seq: ["n?", Z] }), "machine.recall": shape({}, { seq: ["n?", Z], key: ["s?", () => ""] }), "machine.nearby": shape({ list: { id: "s", src: "s", name: "s" } }, { key: ["s?", () => ""], load: ["o?", O], km: ["n?", () => 25] }), "machine.vigil": shape({}, { w: ["o?", () => null], r: ["o?", () => null], beat: ["n?", Z] }), "machine.inquiry": shape({ list: { nr: "n", who: "s", opened: "n", obs: "a" } }, { seq: ["n?", Z], learn: ["o?", O] }), "machine.burner": shape({ list: { name: "s", h: "s" }, out: { to: "s", text: "s", t: "n" }, box: { t: "n", name: "s", text: "s" } }),
    "machine.capsule": lines({ made: "n", open: "n", text: "s?" }), "machine.sign": lines({ from: "n" }), "machine.vault": lines({ name: "s", b: "s" }), "machine.phrase": lines("o"), "machine.palette": lines("s"), "machine.cmdhist": lines("s"),
    "machine.coverlog": lines({ s: "n", e: "n", who: "a", shots: "a" }), "machine.typistlog": lines({ ts: "n" }), "machine.tamper.log": lines("o"), "machine.offline": lines("o"),
  });
  // tekst uit de opslag -> null (niets aan de hand) of { v (undefined = weg ermee), lost }
  function check(key, raw) {
    const rule = RULES[key]; if (!rule || raw == null) return null; let v; try { v = JSON.parse(raw); } catch { return { v: undefined, lost: "ALL" }; }
    let r = null; try { r = rule(v); } catch { r = null; } if (!r) return { v: undefined, lost: "ALL" }; return r[1] ? { v: r[0], lost: r[1] } : null;
  }
  // ls: localStorage; map: sleutel -> echte sleutel; copy: origineel bewaren. Geeft wat er gerepareerd is
  function run(ls, { map = k => k, copy = true } = {}) {
    const done = []; for (const key of Object.keys(RULES)) {
      let raw; try { raw = ls.getItem(map(key)); } catch { continue; } const r = check(key, raw); if (!r) continue; let kept = false;
      if (copy) try { ls.setItem(COPY + key.slice(8), raw); kept = true; } catch {}                    // opslag vol: dan zonder kopie
      try { if (r.v === undefined) ls.removeItem(map(key)); else ls.setItem(map(key), JSON.stringify(r.v)); } catch {} done.push({ key: key.slice(8), lost: r.lost, kept });
    } return done;
  }
  C.doctor = { check, run, COPY, KEYS: Object.keys(RULES) };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
