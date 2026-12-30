// THE MACHINE // BEWIJSBORD (feature 60): alles rond één persoon als prikbord met rode draden.
// build() kiest wat ertoe doet (mensen, zaken, wapens, camera's, afwijkingen, een voorspelde ontmoeting), theories() maakt daar
// verklaringen van met het bewijs erbij. Een verklaring is geen feit: de balk zegt alleen hoeveel er voor pleit.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  const camKey = t => String(t || "").replace(/^CAM_/, "").replace(/^S?\d+_/, "");
  const caseNr = n => "#" + String(n).padStart(4, "0");
  const nm = p => p.type === "ADMIN" && (!p.name || p.name === "admin") ? "ADMIN" : String(p.name || p.type).toUpperCase();
  const times = n => `${n}x`;

  // o: { pid, now, people, links, cases, memory, sightings, events, byId, tails, meet: [{ a, b, p, at, cam, danger }], notes: [{ id, text }] }
  // -> { nodes: [{ id, kind, title, sub, pid?, nr?, hot }], edges: [{ a, b, label, hot, w }] }
  function build(o) {
    const ppl = Object.fromEntries(o.people.map(p => [p.id, p])), me = ppl[o.pid], nodes = [], edges = [], has = new Set();
    if (!me) return { nodes, edges };
    const node = n => { if (!has.has(n.id)) { has.add(n.id); nodes.push(n); } return n.id; };
    const edge = (a, b, label, hot, w) => edges.push({ a, b, label: label || "", hot: !!hot, w: w || 1 });
    const A = id => o.byId[id] || { score: 0, risk: 0 }, isThreat = id => A(id).score >= 50;
    const person = id => node({ id: "p:" + id, kind: "PERSON", pid: id, title: nm(ppl[id]), sub: A(id).score >= 25 ? `THREAT ${Math.round(A(id).score)}%` : A(id).risk >= 25 ? `AT RISK ${Math.round(A(id).risk)}%` : ppl[id].type, hot: isThreat(id) });
    const c = person(me.id); nodes[0].center = true;

    // mensen: de sterkste banden, een dreiging gaat voor
    const ls = Object.keys(o.links).filter(k => k.split("|").includes(me.id)).map(k => ({ l: o.links[k], id: k.split("|").find(x => x !== me.id) })).filter(x => ppl[x.id] && (x.l.n || x.l.rel))
      .sort((x, y) => A(y.id).score + (y.l.rel ? 40 : 0) + Math.min(30, y.l.n || 0) - (A(x.id).score + (x.l.rel ? 40 : 0) + Math.min(30, x.l.n || 0))).slice(0, 5);
    for (const x of ls) edge(c, person(x.id), x.l.rel ? String(x.l.rel).toUpperCase() : `SEEN TOGETHER ${times(x.l.n)}`, isThreat(x.id) || isThreat(me.id), Math.min(3, 1 + Math.log2(1 + (x.l.n || 1)) / 2));
    // banden tussen die mensen onderling
    for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const l = o.links[[ls[i].id, ls[j].id].sort().join("|")]; if (l && (l.n || l.rel)) edge("p:" + ls[i].id, "p:" + ls[j].id, l.rel ? String(l.rel).toUpperCase() : "", isThreat(ls[i].id) || isThreat(ls[j].id), 1); }
    for (const t of (o.tails || []).filter(t => (t.by === me.id || t.who === me.id) && ppl[t.by] && ppl[t.who]).slice(0, 2)) edge(person(t.by), person(t.who), `FOLLOWS // ${times(t.hits.length)}`, true, 2.5);

    // zaken en wapens
    const cs = o.cases.filter(x => (x.pids || []).includes(me.id)).sort((a, b) => (b.status === "OPEN") - (a.status === "OPEN") || b.e - a.e).slice(0, 3);
    for (const x of cs) {
      const id = node({ id: "c:" + x.nr, kind: "CASE", nr: x.nr, title: `CASE ${caseNr(x.nr)}`, sub: `${x.kind} // ${x.status}`, ts: x.s, hot: x.status === "OPEN" });
      edge(c, id, x.pids[0] === me.id ? "PRIMARY SUBJECT" : "PRESENT", x.status === "OPEN", 1.5);
      for (const q of x.pids) if (q !== me.id && has.has("p:" + q)) edge("p:" + q, id, "", x.status === "OPEN", 1);
    }
    const ws = ((o.memory[me.id] || {}).weapons || []).slice(-2);
    for (const w of ws) edge(c, node({ id: "w:" + w.ts, kind: "WEAPON", title: w.label, sub: w.level === "THREAT" ? "CONFIRMED" : "SUSPECTED", ts: w.ts, hot: true }), "CARRIED", true, 2);

    // camera's: waar is deze persoon het meest, met de tijd erbij
    const cams = {};
    for (const s of o.sightings) if (s.pid === me.id && o.now - s.e < 14 * U.DAY) { const k = camKey(s.cam), x = cams[k] = cams[k] || { n: 0, ms: 0 }; x.n++; x.ms += s.e - s.s; }
    const top = Object.entries(cams).sort((a, b) => b[1].ms - a[1].ms).slice(0, 2);
    for (const [k, x] of top) edge(c, node({ id: "cam:" + k, kind: "CAMERA", title: k, sub: `${times(x.n)} IN 14 DAYS` }), "", false, 1);

    // afwijkingen: de laatste van elke soort
    const seen = new Set();
    for (let i = o.events.length - 1; i >= 0 && seen.size < 3; i--) {
      const e = o.events[i];
      if (e.pid !== me.id || o.now - e.ts > 7 * U.DAY || !(e.cat === "ANOMALY" || e.cat === "ACCESS" && e.kind === "DENIED") || seen.has(e.kind)) continue;
      seen.add(e.kind);
      edge(c, node({ id: "e:" + e.kind, kind: "SIGNAL", title: String(e.text).replace(nm(me) + " // ", "").split(" // ")[0].slice(0, 34), sub: e.cam ? camKey(e.cam) : e.cat, ts: e.ts, hot: e.sev >= 2 }), "", e.sev >= 2, 1);
    }
    for (const n of o.notes || []) { node({ id: "n:" + n.id, kind: "NOTE", title: n.text, sub: "" }); edge(c, "n:" + n.id, "", false, 1); }
    return { nodes, edges };
  }

  // vaste startplek per kaartje (0..1): midden = de persoon, eromheen in ringen per soort; daarna uit elkaar duwen
  const ANGLE = { PERSON: -150, CASE: -30, WEAPON: 10, SIGNAL: 60, CAMERA: 120, NOTE: 165 };
  function layout(nodes, fixed) {
    const pos = {}, by = {};
    for (const n of nodes) {
      if (n.center) { pos[n.id] = { x: .5, y: .5 }; continue; }
      const i = by[n.kind] = (by[n.kind] || 0) + 1, a = (ANGLE[n.kind] + (i - 1) * 27) * Math.PI / 180, r = .36 + (i % 2) * .05;
      pos[n.id] = { x: .5 + r * 1.12 * Math.cos(a), y: .5 + r * Math.sin(a) };
    }
    for (const id of Object.keys(fixed || {})) if (pos[id]) pos[id] = { ...fixed[id] };
    const free = n => !n.center && !(fixed && fixed[n.id]), W = .205, tall = n => /PERSON/.test(n.kind) ? .115 : .068;
    for (let it = 0; it < 400; it++) for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const A = nodes[i], B = nodes[j], H = tall(A) + tall(B), a = pos[A.id], b = pos[B.id], dx = b.x - a.x, dy = b.y - a.y, ox = W - Math.abs(dx), oy = H - Math.abs(dy);
      if (ox <= 0 || oy <= 0 || !free(A) && !free(B)) continue;
      const k = free(A) && free(B) ? .5 : 1, hx = ox / W < oy / H, s = (v => v < 0 ? -1 : 1)(hx ? dx : dy), d = (hx ? ox : oy) * k * .6 + .001;
      if (free(A)) a[hx ? "x" : "y"] -= s * d; if (free(B)) b[hx ? "x" : "y"] += s * d;
      for (const p of [a, b]) { p.x = U.clamp(p.x, .105, .895); p.y = U.clamp(p.y, .11, .89); }
    }
    return pos;
  }

  // verklaringen, sterkste eerst: [{ text, v: 0..1, for: [bewijs], against: [tegenbewijs], next }]
  function theories(o) {
    const ppl = Object.fromEntries(o.people.map(p => [p.id, p])), me = ppl[o.pid], out = [];
    if (!me) return out;
    const A = id => o.byId[id] || { score: 0, risk: 0, factors: [], riskFactors: [] }, N = nm(me), now = o.now;
    const evs = o.events.filter(e => e.pid === me.id && now - e.ts < 7 * U.DAY), kinds = k => evs.filter(e => e.cat === "ANOMALY" && e.kind === k).length;
    const mk = (text, pro, con, next) => { const up = U.noisyOr(pro.map(x => x[0])), down = con.reduce((s, x) => s * (1 - x[0]), 1); if (pro.length) out.push({ text, v: up * down, for: pro.map(x => x[1]), against: con.map(x => x[1]), next }); };
    const others = Object.keys(o.links).filter(k => k.split("|").includes(me.id)).map(k => ({ l: o.links[k], id: k.split("|").find(x => x !== me.id) })).filter(x => ppl[x.id]);
    const tail = (o.tails || []).filter(t => t.who === me.id || t.by === me.id);
    const trusted = C.threat.TRUSTED.has(me.type);
    // 1: doelwit van iemand
    for (const x of others.filter(x => A(x.id).score >= 50 && A(me.id).score < 50)) {
      const pro = [[.25 * A(x.id).score / 100 + .1, `${nm(ppl[x.id])} IS A THREAT (${Math.round(A(x.id).score)}%)`]], con = [];
      if (x.l.n) pro.push([Math.min(.4, .12 * x.l.n), `IN VIEW TOGETHER ${times(x.l.n)}`]);
      if (now - (x.l.first || now) < 7 * U.DAY) pro.push([.2, "THE CONTACT IS NEW (LESS THAN 7 DAYS)"]);
      const t = tail.find(t => t.by === x.id && t.who === me.id); if (t) pro.push([.45, `${nm(ppl[x.id])} KEEPS ARRIVING RIGHT AFTER ${N}`]);
      if (x.l.rel) con.push([.35, `THEY KNOW EACH OTHER (${String(x.l.rel).toUpperCase()})`]);
      if (!evs.some(e => e.kind === "CONTACT") && !t) con.push([.1, "NO WARNING SIGNAL YET"]);
      mk(`${N} IS A TARGET OF ${nm(ppl[x.id])}`, pro, con, `/watch ${me.name}`);
    }
    // 2: plant zelf iets
    if (!trusted) {
      const pro = [], con = [], w = (o.memory[me.id] || {}).weapons || [], den = evs.filter(e => e.cat === "ACCESS" && e.kind === "DENIED").length;
      if (w.length) pro.push([.4 * U.decay(now - w[w.length - 1].ts, 14 * U.DAY) + .1, `WEAPON SEEN // ${w[w.length - 1].label}`]);
      if (kinds("NIGHT")) pro.push([Math.min(.35, .14 * kinds("NIGHT")), `NIGHT ACTIVITY ${times(kinds("NIGHT"))} IN 7 DAYS`]);
      if (kinds("LOITER") > 1) pro.push([.12, `LOITERING ${times(kinds("LOITER"))}`]);
      if (kinds("CAMERA")) pro.push([.1, "NEW LOCATION"]);
      if (den) pro.push([Math.min(.4, .2 * den), `TRIED ${den} REFUSED COMMAND${den > 1 ? "S" : ""}`]);
      const t = tail.find(t => t.by === me.id); if (t && ppl[t.who]) pro.push([.4, `FOLLOWS ${nm(ppl[t.who])}`]);
      if (/THREAT/.test(me.type)) pro.push([.25, `CLASSIFIED ${me.type}`]);
      if (!w.length && !den) con.push([.25, "NO WEAPON, NO REFUSED COMMANDS"]);
      mk(`${N} IS PREPARING SOMETHING`, pro, con, `RULE: IF ${N} AT ${topCam(o) || "ENTRANCE"} THEN ALERT // /protocol`);
      // 3: handlangers
      for (const x of others.filter(x => A(x.id).score >= 40 && A(me.id).score >= 40)) mk(`${N} AND ${nm(ppl[x.id])} WORK TOGETHER`, [[Math.min(.5, .15 * (x.l.n || 0) + (x.l.rel ? .3 : 0)), x.l.n ? `IN VIEW TOGETHER ${times(x.l.n)}` : String(x.l.rel).toUpperCase()], [.15, "BOTH SCORE AS A THREAT"]], now - (x.l.last || 0) > 7 * U.DAY ? [[.3, "NOT SEEN TOGETHER FOR A WEEK"]] : [], "WATCH FOR THE NEXT MEETING ON THE NETWORK PAGE");
    }
    // 4: niets aan de hand
    const days = new Set(o.sightings.filter(s => s.pid === me.id).map(s => U.dayKey(s.s))).size, calm = 1 - Math.max(A(me.id).score, A(me.id).risk) / 100, dev = evs.filter(e => e.cat === "ANOMALY" && e.sev >= 2).length;
    mk(`NOTHING IS WRONG WITH ${N}`, [[.7 * calm, trusted ? `TRUSTED (${me.type})` : `THREAT ${Math.round(A(me.id).score)}%, RISK ${Math.round(A(me.id).risk)}%`], [Math.min(.35, days / 40), `KNOWN PATTERN OVER ${days} DAYS`]], dev ? [[Math.min(.6, dev * .15), `${dev} DEVIATION${dev > 1 ? "S" : ""} THIS WEEK`]] : [], "");
    return out.sort((a, b) => b.v - a.v).slice(0, 4);
  }
  const hm = t => { const d = new Date(t); return `${U.pad2(d.getHours())}:${U.pad2(d.getMinutes())}`; };
  function topCam(o) { const c = {}; for (const s of o.sightings) if (s.pid === o.pid) c[camKey(s.cam)] = (c[camKey(s.cam)] || 0) + 1; const t = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return t ? t[0] : null; }

  C.board = { build, layout, theories, camKey };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
