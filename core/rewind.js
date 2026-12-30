// THE MACHINE // TERUGSPOELEN (feature 59): de toestand op elk moment in het verleden, uit de tijdlijn.
// index() maakt de tijdlijn doorzoekbaar; at(t) zegt wie waar was, wie onderweg was en van waar naar waar.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const WALK_MS = 10 * U.MIN;        // binnen deze tijd bij een andere camera = onderweg (anders: weg)
  const GLUE_MS = 45 * 1000;         // kleine gaatjes tussen twee blokken bij dezelfde camera overbruggen
  const camKey = t => String(t || "").replace(/^CAM_\d+_/, "");

  // sightings: [{ pid, cam, s, e, type }], unknowns: [{ no, cam, s, e }]
  function index(sightings, unknowns) {
    const by = {}, add = (id, b) => (by[id] = by[id] || []).push(b);
    for (const s of sightings || []) add(s.pid, { cam: camKey(s.cam), s: s.s, e: Math.max(s.e, s.s + 1000), type: s.type });
    for (const u of unknowns || []) add("u" + u.no, { cam: camKey(u.cam), s: u.s, e: Math.max(u.e, u.s + 1000), type: "IRRELEVANT", no: u.no });
    let first = Infinity, last = -Infinity;
    const spans = [];
    for (const id of Object.keys(by)) {
      by[id].sort((a, b) => a.s - b.s);
      for (const b of by[id]) { first = Math.min(first, b.s); last = Math.max(last, b.e); spans.push([b.s, b.e]); }
    }
    spans.sort((a, b) => a[0] - b[0]);
    const active = [];
    for (const [s, e] of spans) { const l = active[active.length - 1]; if (l && s <= l[1] + U.MIN) l[1] = Math.max(l[1], e); else active.push([s, e]); }
    return { by, first: first === Infinity ? null : first, last: last === -Infinity ? null : last, active };
  }
  // laatste blok met s <= t (binair zoeken)
  function lastIdx(l, t) { let lo = 0, hi = l.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (l[m].s <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }

  // -> [{ id, no?, type, cam, since } | { id, no?, type, from, to, k }]   k = 0..1, hoe ver onderweg
  function at(ix, t) {
    const out = [];
    for (const id of Object.keys(ix.by)) {
      const l = ix.by[id], i = lastIdx(l, t);
      if (i < 0) continue;
      // overlappende blokken (twee camera's zien dezelfde persoon): het nieuwste dat nog loopt
      let cur = null;
      for (let j = i; j >= Math.max(0, i - 6); j--) if (l[j].e >= t) { cur = l[j]; break; }
      const base = { id, type: l[i].type, ...(l[i].no ? { no: l[i].no } : {}) };
      if (cur) { out.push({ ...base, type: cur.type, cam: cur.cam, since: cur.s }); continue; }
      const a = l[i], b = l[i + 1];
      if (!b) continue;
      if (b.cam === a.cam) { if (b.s - a.e <= GLUE_MS) out.push({ ...base, cam: a.cam, since: a.s }); continue; }
      if (b.s - a.e <= WALK_MS) out.push({ ...base, from: a.cam, to: b.cam, k: (t - a.e) / Math.max(1, b.s - a.e) });
    }
    return out;
  }
  // volgende moment waarop er iets te zien is (t zelf als er nu iets is), of null
  function nextActive(ix, t) { for (const [s, e] of ix.active) { if (e >= t) return Math.max(s, t); } return null; }
  const isActive = (ix, t) => ix.active.some(([s, e]) => s <= t && e >= t);

  // hoe lang was er iemand per camera, tussen from en to (ms persoonstijd). id = alleen die persoon
  function occupancy(ix, from, to, id) {
    const out = {};
    for (const k of id ? [id] : Object.keys(ix.by)) for (const b of ix.by[k] || []) {
      const ms = Math.min(to, b.e) - Math.max(from, b.s);
      if (ms > 0) out[b.cam] = (out[b.cam] || 0) + ms;
    }
    return out;
  }
  // vaste plek voor elke camera op een schema (0..1), voor als er nog geen plattegrond is
  function schema(cams) {
    const l = cams.slice().sort(), out = {};
    l.forEach((c, i) => { const a = -Math.PI / 2 + i / Math.max(1, l.length) * 2 * Math.PI; out[c] = l.length === 1 ? { x: .5, y: .5 } : { x: .5 + .34 * Math.cos(a), y: .5 + .34 * Math.sin(a) }; });
    return out;
  }
  // gebeurtenissen in (a, b], oud -> nieuw: wat er tijdens een stap afspelen voorbijkomt
  const passed = (events, a, b) => events.filter(e => e.ts > a && e.ts <= b).sort((x, y) => x.ts - y.ts);

  C.rewind = { WALK_MS, camKey, index, at, nextActive, isActive, occupancy, schema, passed };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
