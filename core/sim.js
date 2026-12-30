// THE MACHINE // CORE: verzonnen wereld voor de nep-Machine (ui/duress.js) en voor de tests. Maakt een complete, verzonnen wereld: tien subjecten, vier camera's en 14 dagen
// geschiedenis (tijdlijn, netwerk, zaken, wapens, gebeurtenissen).
// Alles volgt vast uit een seed, zodat tests herhaalbaar zijn. Alle namen en gebeurtenissen zijn verzonnen.
// De afwijkingen in de geschiedenis komen uit dezelfde logica als in het echt (core/patterns.js).
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, P = C.patterns;
  const DESK = "CAM_01_DESK", HALL = "CAM_S2_HALLWAY", ENTR = "CAM_S3_ENTRANCE", GAR = "CAM_S4_GARAGE";
  const CAMS = [DESK, HALL, ENTR, GAR];
  const ROLES = [
    { id: "sim-admin", type: "ADMIN", name: "admin", age: 34 },
    { id: "sim-nora", type: "ANALOG INTERFACE", name: "nora", age: 29, note: "speaks for the machine" },
    { id: "sim-kade", type: "ASSET", name: "kade", age: 41, note: "former military // available on call" },
    { id: "sim-iris", type: "FRIENDLY", name: "iris", age: 31 },
    { id: "sim-tom", type: "FRIENDLY", name: "tom", age: 33 },
    { id: "sim-hale", type: "INDIGO", name: "hale", age: 47, note: "government // keeps asking questions" },
    { id: "sim-sam", type: "IRRELEVANT", name: "sam", age: 24, note: "parks in the garage after work" },
    { id: "sim-bo", type: "IRRELEVANT", name: "bo", age: 38, note: "courier // weekdays before noon" },
    { id: "sim-viktor", type: "THREAT", name: "viktor", age: 44, note: "was told to stay away" },
    { id: "sim-dane", type: "IRRELEVANT THREAT", name: "dane", age: 27 },
  ];
  // de nep-Machine achter het noodwachtwoord: dezelfde gewoontes, andere namen, en niets om te verbergen
  const DECOY = { "sim-nora": ["claire", "FRIENDLY", "colleague"], "sim-kade": ["martin", "FRIENDLY"], "sim-iris": ["eva", "FRIENDLY"], "sim-tom": ["lucas", "FRIENDLY"], "sim-hale": ["walter", "IRRELEVANT", "meter readings"],
                  "sim-sam": ["ben", "IRRELEVANT"], "sim-bo": ["parcel service", "IRRELEVANT"], "sim-viktor": ["neighbour", "IRRELEVANT"], "sim-dane": ["cleaner", "IRRELEVANT"] };
  const COLOR = { ADMIN: "#f5d90a", "ANALOG INTERFACE": "#f5d90a", ASSET: "#f5d90a", FRIENDLY: "#2bd92b", INDIGO: "#1e7bff", IRRELEVANT: "#f2f2f2", THREAT: "#ff2a2a", "IRRELEVANT THREAT": "#ff2a2a" };
  const caseNr = n => "#" + String(n).padStart(4, "0");
  // dossierfoto: silhouet met de eerste letter (geen echte gezichten in de simulatie)
  const photo = p => "data:image/svg+xml;utf8," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#161616"/><circle cx="48" cy="36" r="17" fill="#3a3a3a"/><path d="M14 96c2-26 18-36 34-36s32 10 34 36z" fill="#3a3a3a"/>` +
    `<text x="48" y="43" font-family="monospace" font-size="20" text-anchor="middle" fill="${COLOR[p.type] || "#f2f2f2"}">${p.name[0].toUpperCase()}</text></svg>`);

  // opts: { now, seed, admin? } (admin = het echte ADMIN-profiel: naam, descriptors, learned, voice)
  function build(opts) {
    const CAST = opts.decoy ? ROLES.map(c => DECOY[c.id] ? { id: c.id, age: c.age, name: DECOY[c.id][0], type: DECOY[c.id][1], note: DECOY[c.id][2] } : c) : ROLES;
    const now = opts.now, rnd = U.mulberry32(opts.seed == null ? 1 : opts.seed), day0 = U.startOfDay(now);
    const jit = mins => Math.round((rnd() * 2 - 1) * mins) * U.MIN;
    const sightings = [], links = {}, events = [], cases = [], unknowns = [], memory = {}, visits = [];
    const people = CAST.map(c => ({ id: c.id, type: c.type, name: c.name, descriptors: [Array.from({ length: 128 }, () => +(rnd() * 0.5 - 0.25).toFixed(4))], voice: [], voiceLearned: [], learned: [] }));
    if (opts.admin && opts.admin.descriptors && opts.admin.descriptors.length) {
      const a = people[0];
      a.name = opts.admin.name || "admin"; a.descriptors = opts.admin.descriptors; a.learned = opts.admin.learned || [];
      a.voice = opts.admin.voice || []; a.voiceLearned = opts.admin.voiceLearned || [];
    }
    const typeOf = Object.fromEntries(people.map(p => [p.id, p.type]));
    const nameOf = id => { const p = people.find(x => x.id === id); return p.type === "ADMIN" ? "ADMIN" : p.name.toUpperCase(); };
    const at = (d, h, m) => day0 - d * U.DAY + h * U.HOUR + (m || 0) * U.MIN;      // d dagen geleden om h:m
    const dow = d => (new Date(day0 - d * U.DAY).getDay() + 6) % 7;                // maandag = 0
    const see = (pid, cam, s, mins) => {
      const e = Math.min(now, s + Math.max(1, mins) * U.MIN);
      if (s < now) sightings.push({ pid, cam, s, e, type: typeOf[pid] });
      return s < now;
    };
    const together = (a, b, cam, ts, mins) => {
      if (ts >= now) return;
      const k = a < b ? `${a}|${b}` : `${b}|${a}`, l = links[k] || (links[k] = { n: 0, secs: 0, first: ts, cams: [] });
      l.n++; l.secs += Math.round(mins * 60); l.last = Math.max(l.last || 0, ts + mins * U.MIN);
      if (!l.cams.includes(cam)) l.cams.push(cam);
    };
    const ev = (ts, cat, sev, text, extra) => { if (ts <= now) events.push({ ts, cat, sev, text, ...(extra || {}) }); };

    // VIKTOR en SAM: de laatste drie werkdagen samen in de garage
    const meetDays = new Set(); for (let d = 1; meetDays.size < 3; d++) if (dow(d) < 5) meetDays.add(d);
    for (let d = 14; d >= 0; d--) {
      const wd = dow(d), week = wd < 5;
      if (week) {
        // ADMIN: werkdag achter de pc
        const start = at(d, 9, 0) + jit(20);
        see("sim-admin", DESK, start, 190 + jit(15) / U.MIN);
        see("sim-admin", DESK, at(d, 13, 5) + jit(10), 250 + jit(25) / U.MIN);
        // NORA: komt langs door de gang en zit even bij ADMIN
        const n1 = at(d, 10, 0) + jit(8);
        see("sim-nora", HALL, n1, 3);
        if (see("sim-nora", DESK, n1 + 4 * U.MIN, 35)) together("sim-admin", "sim-nora", DESK, n1 + 4 * U.MIN, 35);
        see("sim-nora", HALL, at(d, 12, 30) + jit(10), 4); see("sim-nora", HALL, at(d, 15, 0) + jit(10), 3);
        // BO: koerier, elke werkdag vlak voor de middag
        see("sim-bo", ENTR, at(d, 11, 15) + jit(10), 2 + rnd() * 2);
        // SAM: parkeert na het werk
        const sj = jit(10); see("sim-sam", GAR, meetDays.has(d) ? at(d, 17, 45) : at(d, 17, 45) + sj, 5);
      } else if (rnd() < .6) see("sim-admin", DESK, at(d, 11, 0) + jit(30), 110);
      if (rnd() < .4) see("sim-admin", DESK, at(d, 20, 0) + jit(20), 80);
      // KADE: dinsdag en donderdag overleg
      if (wd === 1 || wd === 3) {
        const k = at(d, 14, 0) + jit(10);
        see("sim-kade", ENTR, k - 3 * U.MIN, 2);
        if (see("sim-kade", DESK, k, 45)) together("sim-admin", "sim-kade", DESK, k, 45);
      }
      // IRIS en TOM: komen 's avonds samen thuis, in het weekend ook overdag
      const home = at(d, 18, 30) + jit(15);
      if (see("sim-iris", ENTR, home, 2)) { see("sim-tom", ENTR, home + 10000, 2); together("sim-iris", "sim-tom", ENTR, home, 2); }
      if (see("sim-iris", HALL, home + 3 * U.MIN, 6)) { see("sim-tom", HALL, home + 3 * U.MIN + 20000, 5); together("sim-iris", "sim-tom", HALL, home + 3 * U.MIN, 5); }
      if (!week) { const t = at(d, 12, 30) + jit(30); if (see("sim-iris", HALL, t, 25)) { see("sim-tom", HALL, t + 30000, 22); together("sim-iris", "sim-tom", HALL, t, 22); } }
      // HALE: twee keer in twee weken aan de deur
      if (d === 10 || d === 3) { see("sim-hale", ENTR, at(d, 11, 0) + jit(15), 9); if (d === 3) see("sim-hale", HALL, at(d, 11, 12), 6); }
      // VIKTOR: eerst overdag (vast patroon), de laatste nachten in de garage
      if (d >= 6 && d <= 13) {
        const v = at(d, 14, 0) + jit(25);
        see("sim-viktor", ENTR, v, 3); see("sim-viktor", GAR, v + 5 * U.MIN, 6);
      }
      if (d >= 1 && d <= 3) see("sim-viktor", GAR, at(d - 1, 2, 10) + jit(10), 13);    // de nacht ná dag d
      if (meetDays.has(d)) {                                                          // steeds twee minuten na SAM
        const t = at(d, 17, 47);
        if (see("sim-viktor", GAR, t, 4)) together("sim-sam", "sim-viktor", GAR, t, 4);
      }
      // DANE: af en toe met VIKTOR, zes dagen geleden met een wapen
      if (d === 8 || d === 6) {
        const t = at(d, 14, 6) + jit(3);
        if (see("sim-dane", GAR, t, 5)) together("sim-dane", "sim-viktor", GAR, t, 5);
      }
      if (d === 6) see("sim-dane", ENTR, at(d, 21, 0), 7);
      // onbekenden bij de ingang
      if (rnd() < .45) { const t = at(d, 9 + Math.floor(rnd() * 11), Math.floor(rnd() * 60)); if (t < now) unknowns.push({ no: unknowns.length + 1, cam: ENTR, s: t, e: Math.min(now, t + (1 + Math.floor(rnd() * 4)) * U.MIN) }); }
      if (at(d, 8, 55) < now) ev(at(d, 8, 55), "SYSTEM", 0, "SYSTEM ONLINE // 10 PROFILES");
    }
    sightings.sort((a, b) => a.s - b.s);

    // zaken en losse voorvallen
    const tagAt = at(13, 14, 2);
    cases.push({ nr: 1, kind: "THREAT", status: "CLOSED", s: tagAt, e: tagAt + 4 * U.MIN, closedAt: tagAt + 30 * U.MIN, closedBy: "ADMIN", reason: "identified // keep watching", pids: ["sim-viktor"], unk: 0, cams: [ENTR],
      events: [{ ts: tagAt, text: "TAGGED THREAT BY ADMIN", cam: ENTR }, { ts: tagAt + 30 * U.MIN, text: "CLOSED BY ADMIN // IDENTIFIED // KEEP WATCHING" }], notes: [] });
    ev(tagAt, "CASE", 3, `CASE ${caseNr(1)} OPENED // THREAT // VIKTOR @ ${ENTR}`, { pid: "sim-viktor", cam: ENTR, nr: 1, kind: "OPENED" });
    ev(tagAt + 30 * U.MIN, "CASE", 1, `CASE ${caseNr(1)} CLOSED BY ADMIN // IDENTIFIED // KEEP WATCHING`, { pid: "sim-viktor", nr: 1, kind: "CLOSED" });
    const wAt = at(6, 21, 2);
    cases.push({ nr: 2, kind: "THREAT", status: "CLOSED", s: wAt, e: wAt + 5 * U.MIN, closedAt: wAt + 50 * U.MIN, closedBy: "ADMIN", reason: "police informed", pids: ["sim-dane"], unk: 0, cams: [ENTR],
      events: [{ ts: wAt, text: "WEAPON DETECTED // KNIFE 64%", cam: ENTR }, { ts: wAt + 40000, text: "WEAPON CONFIRMED // KNIFE 87%", cam: ENTR }, { ts: wAt + 50 * U.MIN, text: "CLOSED BY ADMIN // POLICE INFORMED" }],
      notes: [{ ts: wAt + 20 * U.MIN, by: "ADMIN", text: "left on foot towards the garage" }] });
    ev(wAt, "WEAPON", 2, "DANE // WEAPON DETECTED // KNIFE", { pid: "sim-dane", cam: ENTR, kind: "POTENTIAL THREAT" });
    ev(wAt + 2000, "CASE", 3, `CASE ${caseNr(2)} OPENED // WEAPON // DANE @ ${ENTR}`, { pid: "sim-dane", cam: ENTR, nr: 2, kind: "OPENED" });
    ev(wAt + 40000, "WEAPON", 3, "DANE // WEAPON CONFIRMED // KNIFE", { pid: "sim-dane", cam: ENTR, kind: "THREAT" });
    ev(wAt + 50 * U.MIN, "CASE", 1, `CASE ${caseNr(2)} CLOSED BY ADMIN // POLICE INFORMED`, { pid: "sim-dane", nr: 2, kind: "CLOSED" });
    for (const t of [at(4, 16, 20), at(4, 16, 21)]) ev(t, "ACCESS", 2, "DENIED /MODE // DANE // IRRELEVANT THREAT", { pid: "sim-dane", kind: "DENIED" });
    ev(at(2, 10, 30), "SUBJECT", 1, "HALE // NOTE ADDED // ASKED ABOUT THE CAMERAS", { pid: "sim-hale", kind: "PROFILE" });

    // aankomsten en afwijkingen: de tijdlijn opnieuw afspelen met de echte patroonlogica
    const lastEnd = {}, lastAnom = {}, camAge = 30 * U.DAY;
    for (let i = 0; i < sightings.length; i++) {
      const s = sightings[i], nm = nameOf(s.pid), trusted = P.TRUSTED.has(s.type);
      if (lastEnd[s.pid] == null || s.s - lastEnd[s.pid] > 5 * U.MIN) ev(s.s, "SUBJECT", /THREAT/.test(s.type) ? 2 : 0, `${s.type} ${nm} @ ${s.cam}`, { pid: s.pid, cam: s.cam, kind: "ARRIVAL" });
      lastEnd[s.pid] = Math.max(lastEnd[s.pid] || 0, s.e);
      const found = P.checkSighting({ sighting: s, profile: P.profile(sightings.slice(0, i), s.pid, { to: s.s }), type: s.type, camAgeMs: camAge });
      const lo = P.loiter(s.e - s.s, s.type);
      if (lo) found.push({ kind: "LOITER", w: lo.w, text: `${lo.text} // ${s.cam}`, late: s.e });
      for (const a of found) {
        const k = s.pid + "|" + a.kind;
        if (s.s - (lastAnom[k] || 0) < 6 * U.HOUR) continue;
        lastAnom[k] = s.s;
        ev(a.late || s.s, "ANOMALY", trusted ? 0 : a.kind === "LOITER" && lo.step === 1 ? 1 : 2, `${nm} // ${a.text}`, { pid: s.pid, cam: s.cam, kind: a.kind, w: a.w });
      }
    }
    // eerste contact van SAM met VIKTOR
    const sv = links["sim-sam|sim-viktor"];
    if (sv) ev(sv.first, "ANOMALY", 2, "SAM // FIRST CONTACT WITH VIKTOR (THREAT)", { pid: "sim-sam", cam: GAR, kind: "CONTACT", w: 0.15 });
    if (opts.decoy) {                                               // geen wapens, zaken of dreiging in de nep-Machine
      cases.length = 0;
      for (let i = events.length - 1; i >= 0; i--) if (["CASE", "WEAPON", "ACCESS", "ANOMALY"].includes(events[i].cat) || events[i].kind === "PROFILE") events.splice(i, 1);
      for (let i = sightings.length - 1; i >= 0; i--) { const h = new Date(sightings[i].s).getHours(); if (h < 7 && sightings[i].pid !== "sim-admin") sightings.splice(i, 1); }
    }
    events.sort((a, b) => a.ts - b.ts);

    // dossiers
    for (const c of CAST) {
      const own = sightings.filter(s => s.pid === c.id), p = people.find(x => x.id === c.id);
      memory[c.id] = { notes: c.note ? [{ ts: at(12, 9, 30), text: c.note, via: "note" }] : [], chat: [], age: c.age, emotion: "neutral", photo: photo(p), photoTs: now,
        firstSeen: own.length ? own[0].s : undefined, lastSeen: own.length ? Math.max(...own.map(s => s.e)) : undefined,
        sightings: own.length, seconds: Math.round(own.reduce((n, s) => n + (s.e - s.s), 0) / 1000) };
    }
    if (!opts.decoy) memory["sim-dane"].weapons = [{ ts: wAt, label: "KNIFE", score: 0.87, level: "THREAT" }];
    if (!opts.decoy) memory["sim-hale"].notes.push({ ts: at(2, 10, 30), text: "asked about the cameras", via: "note" });

    const uptime = {}, camFirst = {};
    for (let t = now - 14 * U.DAY; t <= now; t += U.HOUR) P.markUp(uptime, t);
    for (const c of CAMS) camFirst[c.replace(/^CAM_\d+_/, "")] = now - camAge;
    return { people, memory, sightings, links, cases, caseSeq: cases.length, unknowns, events, uptime, camFirst, visits };
  }

  C.sim = { CAST: ROLES, CAMS, DESK, build };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
