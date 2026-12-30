// THE MACHINE // NEP-MACHINE: de gegevens achter het noodwachtwoord (ui/duress.js). Schrijft verzonnen gewone mensen (core/sim.js)
// in een eigen naamruimte (machine.sim.*), zodat echte profielen en dossiers onaangeraakt blijven.
// Alleen het echte ADMIN-profiel (gezicht en stem) gaat mee. Buiten het noodwachtwoord is deze wereld nergens te openen.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, U = C.util, SIM = C.sim;
  const PRE = "machine.sim.", AUTO = "machine.autostart";
  const simKeys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PRE)) out.push(k); } } catch {} return out; };
  const wipe = () => { for (const k of simKeys()) try { localStorage.removeItem(k); } catch {} };
  // gewone ids: aan "sim-..." zou je in de opslag zien dat deze mensen verzonnen zijn
  const ids = {}, put = (k, v) => localStorage.setItem(PRE + k, JSON.stringify(v).replace(/sim-[a-z]+/g, x => ids[x] = ids[x] || newId()));

  if (simActive && !decoyActive) { wipe(); location.reload(); return; }   // een demo uit een oudere versie: opruimen en terug naar de echte gegevens
  if (!simActive) wipe();   // resten opruimen

  // schrijft de verzonnen wereld weg en herlaadt; daarna leest de app alles uit machine.sim.*
  function enable(admin) {
    const real = admin || (store.get(STORE.people, []) || []).find(p => p.type === "ADMIN");
    const now = Date.now(), w = SIM.build({ now, seed: 1966, admin: real, decoy: true });
    try {
      wipe();
      put("people", w.people.map((p, i) => ({ ...p, nr: i + 1 })));
      put("memory", w.memory); put("sightings", w.sightings); put("links", w.links); put("cases", w.cases); put("caseseq", w.caseSeq);
      put("visits", w.visits); put("events", w.events.map(e => C.events.make(e.cat, e.sev, e.text, e))); put("unknowns", w.unknowns);
      put("uptime", w.uptime); put("camfirst", w.camFirst);
      put("threathist", history(w, now));
      localStorage.setItem(DECOY_FLAG, "1");
      localStorage.setItem(SIM_FLAG, "1");
      sessionStorage.setItem(AUTO, "1");
    } catch (e) { wipe(); console.warn("decoy", e.name); return false; }   // vol: ui/duress.js maakt dan eerst plaats
    return true;
  }
  // dreigingsverloop van de afgelopen 24 uur, afgeleid uit wie er toen in beeld was
  function history(w, now) {
    const byId = C.threat.assessAll({ now, people: w.people, memory: w.memory, sightings: w.sightings, links: w.links, cases: w.cases, events: w.events }).byId;
    const out = [];
    for (let t = now - U.DAY; t < now; t += 5 * U.MIN) {
      const inView = [...new Set(w.sightings.filter(s => s.s <= t + 5 * U.MIN && s.e >= t).map(s => s.pid))];
      const open = w.cases.filter(c => c.s <= t && (c.status === "OPEN" || (c.closedAt || c.e) > t)).map(c => ({ ...c, status: "OPEN", e: Math.min(c.e, t) }));
      out.push([t, Math.round(C.threat.ambient({ now: t, inView, byId, numbers: [], cases: open }).value * 100)]);
    }
    return out;
  }
  function reload(auto) { try { if (auto) sessionStorage.setItem(AUTO, "1"); } catch {} setTimeout(() => location.reload(), 900); }

  UI.sim = { enable, wipe, reload };
})();
