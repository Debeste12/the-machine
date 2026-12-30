// THE MACHINE // CORE: stille ooggetuige (feature 35). Pure rekenlogica, zonder browser te testen.
// Zit iemand anders aan de pc terwijl de ADMIN weg is, dan wordt daar stil een verslag van gemaakt:
// wie, van wanneer tot wanneer, een paar fotootjes, welke commando's er geprobeerd zijn en welke console-pagina's open gingen.
// step() krijgt elke halve seconde wat de DESK-camera ziet en geeft terug wat er moet gebeuren (verslag open/dicht, foto nemen).
(function (g) {
  "use strict";
  const C = g.MachineCore = g.MachineCore || {};
  const SEC = 1000, MIN = 60 * SEC, DAY = 24 * 60 * MIN;
  const OPT = {
    awayMs: 30 * SEC,       // zo lang moet de ADMIN niet op de DESK-camera zijn
    holdMs: 5 * SEC,        // zo lang moet iemand anders het grootste gezicht zijn voordat het verslag begint
    goneMs: 10 * SEC,       // zo lang geen gezicht meer: verslag dicht
    shotMs: 5 * SEC,        // zo vaak een fotootje voor de keuze begin/midden/eind
    poolMax: 9,             // zoveel fotootjes onthouden tijdens een verslag (daarna uitdunnen)
    keepMs: 30 * DAY,       // verslagen blijven 30 dagen
    maxReports: 40,         // en nooit meer dan dit (oudste eerst weg)
    maxCmds: 30, maxPages: 20,
  };
  // wie wordt vastgelegd: all = iedereen behalve ADMIN, unknown = alleen onbekenden en THREATs, noanalog = ook ANALOG INTERFACE niet
  const POLICIES = ["all", "unknown", "noanalog"];
  const NEVER = new Set(["ADMIN", "TEMP ADMIN"]);
  function eligible(face, policy) {
    if (!face) return false;
    const t = face.type || "IRRELEVANT";
    if (NEVER.has(t)) return false;
    if (policy === "unknown") return !face.pid || /THREAT/.test(t);
    if (policy === "noanalog") return t !== "ANALOG INTERFACE";
    return true;
  }

  // st: { adminAt, cand: { key, since }, open: verslag|null, lastFace, lastShot, recent: [{ts,kind,v}] }
  function init(now) { return { adminAt: now, cand: null, open: null, lastFace: 0, lastShot: 0, recent: [] }; }

  // obs: { admin: bool (ADMIN ergens op de DESK-camera), face: { key, pid, name, type } | null (grootste gezicht op DESK) }
  // geeft { st, open?: verslag (net begonnen), closed?: verslag (net klaar), shot?: true (nu een foto nemen) }
  function step(st, obs, now, opts) {
    const o = Object.assign({}, OPT, opts), policy = o.policy || "all", out = { st };
    // wat er getypt is sinds deze persoon ging zitten (of de laatste 2 s), voor als het verslag straks begint
    st.recent = st.recent.filter(r => st.cand ? r.ts >= st.cand.since - SEC : now - r.ts <= 2 * SEC).slice(-o.maxCmds);
    if (obs.admin) {
      st.adminAt = now; st.cand = null;
      if (st.open) out.closed = close(st, o);
      return out;
    }
    const away = now - st.adminAt >= o.awayMs;
    const f = eligible(obs.face, policy) ? obs.face : null;
    if (st.open) {
      if (f) {
        st.lastFace = now; st.open.e = now;
        if (!st.open.who.some(w => w.key === f.key)) st.open.who.push(who(f));
        else { const w = st.open.who.find(x => x.key === f.key); if (w.name === "UNKNOWN" && f.name && f.name !== "UNKNOWN") w.name = f.name; }   // nummer van de onbekende kwam later
        if (now - st.lastShot >= o.shotMs) { st.lastShot = now; out.shot = true; }
      } else if (now - st.lastFace >= o.goneMs) out.closed = close(st, o);
      return out;
    }
    if (!f) { st.cand = null; return out; }
    // wie er zit telt al vanaf het moment van gaan zitten, ook als de ADMIN toen net weg was; beginnen pas na 30 s weg
    if (!st.cand || st.cand.key !== f.key) { st.cand = { key: f.key, since: now }; return out; }
    if (!away || now - st.cand.since < o.holdMs) return out;
    const since = st.cand.since;
    st.open = { id: "w" + since.toString(36), s: since, e: now, who: [who(f)], cmds: [], pages: [], pool: [], shots: [], told: false };
    for (const r of st.recent) if (r.ts >= since - SEC) { add(st.open, r.kind, r.v, r.ts, o); if (r.denied) st.open.cmds[st.open.cmds.length - 1].denied = true; }   // al getypt voordat het verslag begon
    st.cand = null; st.lastFace = now; st.lastShot = now;
    out.open = st.open; out.shot = true;
    return out;
  }
  const who = f => ({ key: f.key, pid: f.pid || null, name: f.name || "UNKNOWN", type: f.type || "IRRELEVANT" });
  function close(st, o) {
    const r = st.open; st.open = null; st.cand = null;
    r.shots = pickShots(r.pool); delete r.pool;
    r.cmds = r.cmds.slice(0, o.maxCmds); r.pages = r.pages.slice(0, o.maxPages);
    return r;
  }

  // iets wat er gebeurde (commando getypt, chatbericht, console-pagina): alleen bewaren als er een verslag loopt (of bijna)
  // kind: "CMD" (v = alleen het commando, nooit de rest van de regel), "CHAT" (v leeg: nooit de tekst), "PAGE" (v = paginanaam)
  function note(st, kind, v, now, opts) {
    const o = Object.assign({}, OPT, opts);
    if (kind === "CMD") v = String(v || "").trim().split(/\s+/)[0].toLowerCase();
    else if (kind === "CHAT") v = "";
    else v = String(v || "").toUpperCase();
    if (st.open) add(st.open, kind, v, now, o);
    else st.recent.push({ ts: now, kind, v });
  }
  function add(r, kind, v, ts, o) {
    if (kind === "PAGE") { if (r.pages[r.pages.length - 1] !== v && r.pages.length < o.maxPages) r.pages.push(v); return; }
    if (r.cmds.length < o.maxCmds) r.cmds.push({ ts, c: kind === "CHAT" ? "(CHAT)" : v, denied: false });
  }
  // de rechtencheck zei nee: laatste gelijke commando als geweigerd markeren
  function denied(st, cmd) {
    const c = String(cmd || "").toLowerCase();
    if (st.open) { for (let i = st.open.cmds.length - 1; i >= 0; i--) if (st.open.cmds[i].c === c) { st.open.cmds[i].denied = true; return; } return; }
    for (let i = st.recent.length - 1; i >= 0; i--) if (st.recent[i].kind === "CMD" && st.recent[i].v === c) { st.recent[i].denied = true; return; }
  }
  // de onbekende aan het bureau krijgt een profiel (THREAT TO SYSTEM na een verboden commando): zelfde persoon, geen tweede naam
  function escalated(st, f) {
    if (st.cand && st.cand.key === "UNKNOWN") st.cand.key = f.key;
    const w = st.open && st.open.who.find(x => x.key === "UNKNOWN");
    if (w && !st.open.who.some(x => x.key === f.key)) Object.assign(w, who(f), { was: w.name });
  }
  // fotootje bewaren tijdens een verslag; pool uitdunnen maar de eerste en de laatste blijven altijd
  function addShot(st, img, now, opts) {
    const o = Object.assign({}, OPT, opts);
    if (!st.open || !img) return;
    const p = st.open.pool;
    p.push({ ts: now, img });
    if (p.length > o.poolMax) { const keep = [p[0]]; for (let i = 2; i < p.length - 1; i += 2) keep.push(p[i]); keep.push(p[p.length - 1]); st.open.pool = keep; }
  }
  // begin, midden, eind (minder als er minder zijn)
  function pickShots(pool) {
    const p = pool || [];
    if (p.length <= 3) return p.map(x => x.img);
    return [p[0], p[Math.floor((p.length - 1) / 2)], p[p.length - 1]].map(x => x.img);
  }

  /* ---------- opslag ---------- */
  function prune(list, now, opts) {
    const o = Object.assign({}, OPT, opts);
    return (list || []).filter(r => r && now - r.e <= o.keepMs).sort((a, b) => a.s - b.s).slice(-o.maxReports);
  }
  function sanitize(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter(r => r && typeof r.s === "number" && typeof r.e === "number" && Array.isArray(r.who)).map(r => ({
      id: String(r.id || "w" + r.s.toString(36)), s: r.s, e: r.e, told: !!r.told,
      who: r.who.filter(Boolean).map(w => Object.assign({ key: String(w.key || ""), pid: w.pid || null, name: String(w.name || "UNKNOWN"), type: String(w.type || "IRRELEVANT") }, w.was ? { was: String(w.was) } : {})),
      cmds: (Array.isArray(r.cmds) ? r.cmds : []).filter(c => c && c.c).map(c => ({ ts: +c.ts || r.s, c: String(c.c), denied: !!c.denied })),
      pages: (Array.isArray(r.pages) ? r.pages : []).map(String),
      shots: (Array.isArray(r.shots) ? r.shots : []).filter(s => typeof s === "string" && s.startsWith("data:image/")).slice(0, 3),
    }));
  }

  /* ---------- tekst ---------- */
  const pad2 = n => String(n).padStart(2, "0");
  const hm = ts => { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const dur = ms => ms < MIN ? `${Math.max(1, Math.round(ms / SEC))} SEC` : `${Math.round(ms / MIN)} MIN`;
  const names = r => r.who.map(w => w.was ? `${w.name} (${w.was})` : w.name).join(" + ");
  const tried = r => r.cmds.length;
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "S"}`;
  // één regel voor bij terugkomst, over alle verslagen die de ADMIN nog niet gehoord heeft
  function summary(list) {
    const l = (list || []).filter(r => !r.told);
    if (!l.length) return null;
    if (l.length === 1) {
      const r = l[0], n = tried(r);
      return `WHILE YOU WERE AWAY // ${hm(r.s)}-${hm(r.e)} ${names(r)} AT YOUR DESK (${dur(r.e - r.s)})${n ? ` // ${plural(n, "COMMAND")} TRIED` : ""} // /witness`;
    }
    const n = l.reduce((a, r) => a + tried(r), 0), ppl = new Set(l.flatMap(r => r.who.map(w => w.name)));
    return `WHILE YOU WERE AWAY // ${plural(l.length, "VISIT")} AT YOUR DESK // ${[...ppl].slice(0, 3).join(", ")}${ppl.size > 3 ? " ..." : ""}${n ? ` // ${plural(n, "COMMAND")} TRIED` : ""} // /witness`;
  }
  // regels voor /witness (nieuwste eerst); de fotootjes zet ui/witness.js erbij
  function lines(r) {
    const day = new Date(r.s), date = `${pad2(day.getDate())}-${pad2(day.getMonth() + 1)}`;
    const out = [`${date} ${hm(r.s)}-${hm(r.e)}  ${names(r)} // ${r.who.map(w => w.type).filter((t, i, a) => a.indexOf(t) === i).join(", ")} // ${dur(r.e - r.s)}`];
    if (r.cmds.length) out.push("  TRIED: " + r.cmds.map(c => c.c + (c.denied ? " (DENIED)" : "")).join(", "));
    if (r.pages.length) out.push("  OPENED: " + r.pages.join(", "));
    if (!r.cmds.length && !r.pages.length) out.push("  NO INPUT // ONLY PRESENT");
    return out;
  }
  // de regel voor het LOG (pas bij terugkomst van de ADMIN)
  const logText = r => `WITNESS // ${names(r)} AT DESK ${hm(r.s)}-${hm(r.e)}${r.cmds.length ? ` // ${plural(r.cmds.length, "COMMAND")}` : ""}`;

  C.witness = { OPT, POLICIES, eligible, init, step, note, denied, escalated, addShot, pickShots, prune, sanitize, summary, lines, logText };
})(typeof globalThis !== "undefined" ? globalThis : self);
