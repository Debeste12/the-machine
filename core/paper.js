// THE MACHINE // VRIJGEGEVEN DOSSIER (feature 78): een dossier als officieel document met zwarte balken.
// Wat zwart is, zit echt niet in de afbeelding. Ook de lengte van een balk verklapt niets: die is willekeurig.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util;
  // o: { p: { name, type, nr }, m, a: dreiging, role, cams: [namen], people: [andere namen], cases, now, hours: "09:00-10:00" }
  // -> regels { k, v, black }: black = standaard weggelakt
  function lines(o) {
    const d = t => t ? new Date(t).toISOString().slice(0, 10) : "UNKNOWN", l = [], add = (k, v, black) => { if (v) l.push({ k, v: String(v).toUpperCase(), black: !!black }); };
    add("SUBJECT", o.name); add("DESIGNATION", o.type); add("FILE OPENED", d(o.m.firstSeen)); add("LAST OBSERVED", d(o.m.lastSeen), true); add("OBSERVATIONS", o.m.sightings || 0);
    add("USUAL HOURS", o.hours, true); add("LOCATIONS", o.cams.join(", "), true); add("KNOWN CONTACTS", o.people.join(", "), true); add("CASES", o.cases ? `${o.cases} ON FILE` : "NONE");
    if (o.weapons) add("WEAPONS", o.weapons, false); add("THREAT ASSESSMENT", o.a ? `${Math.round(o.a.score)}% // ${U.levelOf(o.a.score)}` : "NOT ASSESSED"); (o.reasons || []).slice(0, 3).forEach((r, i) => add(i ? "" : "BASIS", r, i > 0));
    (o.notes || []).slice(-3).forEach((n, i) => add(i ? "" : "REMARKS", n, true));
    return l;
  }
  // stukken voor het tekenen: tekst per regel, of balken met een willekeurige breedte (in tekens). De echte tekst komt hier niet meer uit.
  function layout(list, width, rnd) {
    const r = rnd || Math.random, out = [];
    for (const l of list) {
      if (l.black) { const n = 1 + Math.floor(r() * 2); for (let i = 0; i < n; i++) out.push({ k: i ? "" : l.k, bars: Array.from({ length: 1 + Math.floor(r() * 3) }, () => 4 + Math.floor(r() * 12)) }); continue; }
      const w = l.v.split(" "); let cur = "", first = true;
      for (const x of w) { if (cur && (cur + " " + x).length > width) { out.push({ k: first ? l.k : "", v: cur }); first = false; cur = x; } else cur += (cur ? " " : "") + x; }
      out.push({ k: first ? l.k : "", v: cur.slice(0, width + 20) });
    }
    return out;
  }
  C.paper = { lines, layout };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
