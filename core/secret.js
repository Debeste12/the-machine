// THE MACHINE // CORE: verborgen dossierlaag (feature 45). Pure rekenlogica, zonder browser te testen.
// Elk dossier heeft een geheim deel dat alleen opengaat als de ADMIN 2 s onafgebroken alleen achter het bureau zit,
// en meteen dichtklapt zodra dat niet meer zo is. Opslag: { pid: [{ ts, text }] }, los van het gewone geheugen.
(function (g) {
  "use strict";
  const C = g.MachineCore = g.MachineCore || {};
  const OPT = { openMs: 2000, maxText: 300, maxPerPerson: 30 };

  function init(now) { return { open: false, aloneSince: 0 }; }
  // elke tick: alleen = aloneAtDesk(ADMIN). changed = scherm opnieuw tekenen, sealed = er was iets open en het ging dicht
  function step(st, alone, now) {
    const was = st.open;
    if (!alone) { st.aloneSince = 0; st.open = false; }
    else {
      if (!st.aloneSince) st.aloneSince = now;
      if (now - st.aloneSince >= OPT.openMs) st.open = true;
    }
    return { open: st.open, changed: st.open !== was, sealed: was && !st.open };
  }

  const isNote = n => n && typeof n === "object" && Number.isFinite(n.ts) && typeof n.text === "string" && n.text.trim();
  function sanitize(raw, pids) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const pid of Object.keys(raw)) {
      if (!pids.has(pid) || !Array.isArray(raw[pid])) continue;
      const l = raw[pid].filter(isNote).map(n => ({ ts: n.ts, text: n.text.slice(0, OPT.maxText) })).slice(-OPT.maxPerPerson);
      if (l.length) out[pid] = l;
    }
    return out;
  }
  function add(db, pid, text, now) {
    const t = String(text || "").trim().slice(0, OPT.maxText);
    if (!pid || !t) return false;
    db[pid] = (db[pid] || []).concat({ ts: now, text: t }).slice(-OPT.maxPerPerson);
    return true;
  }
  function clear(db, pid) { const n = (db[pid] || []).length; delete db[pid]; return n; }
  function list(db, pid) { return (db[pid] || []).slice().reverse(); }

  C.secret = { OPT, init, step, sanitize, add, clear, list };
})(typeof window !== "undefined" ? window : globalThis);
