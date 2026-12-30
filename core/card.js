// THE MACHINE // AANKOMSTKAART (feature 84): wat is er te zeggen over iemand die net binnenkomt? Alleen feiten uit het geheugen.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, AWAY = 30 * U.MIN;
  const gap = ms => ms < 90 * U.MIN ? `${Math.max(1, Math.round(ms / U.MIN))} MIN` : ms < 36 * U.HOUR ? `${Math.round(ms / U.HOUR)} HOURS` : `${Math.round(ms / U.DAY)} DAYS`;
  // o: { sightings van deze persoon, now, name } -> null (net nog gezien) of { gone, head, lines }
  function make(o) {
    const l = o.sightings.filter(s => s.s < o.now - 15000).sort((a, b) => a.s - b.s), last = l[l.length - 1]; if (last && o.now - last.e < AWAY) return null;
    if (!last) return { gone: null, head: "FIRST TIME HERE", lines: [] };
    const days = new Set(l.map(s => U.dayKey(s.s))), lines = [], today = U.dayKey(o.now), gone = o.now - last.e, D = U.startOfDay(o.now);
    // gewone aankomsttijd: het eerste moment van elke dag
    const first = {}; for (const s of l) { const k = U.dayKey(s.s); if (k !== today) first[k] = Math.min(first[k] == null ? 1e9 : first[k], (s.s - U.startOfDay(s.s)) / U.MIN); }
    const f = Object.values(first).sort((a, b) => a - b), n = f.length, me = (o.now - D) / U.MIN;
    if (n >= 5 && !days.has(today)) { const med = f[n >> 1], lo = f[Math.floor(n * .1)], hi = f[Math.ceil(n * .9) - 1], hm = m => `${U.pad2(Math.floor(m / 60))}:${U.pad2(Math.floor(m % 60))}`; if (me < lo - 30) lines.push(`EARLIER THAN USUAL // NORMALLY AROUND ${hm(med)}`); else if (me > hi + 30) lines.push(`LATER THAN USUAL // NORMALLY AROUND ${hm(med)}`); }
    if (gone > 7 * U.DAY) { let m = 0; for (let i = 1; i < l.length; i++) m = Math.max(m, l[i].s - l[i - 1].e); if (gone > m && l.length > 3) lines.push("LONGEST ABSENCE SO FAR"); }
    const nr = days.size + (days.has(today) ? 0 : 1); if (nr >= 10 && nr % 25 === 0) lines.push(`DAY ${nr} THAT I SEE ${o.name}`);
    return { gone, head: `LAST SEEN ${gap(gone)} AGO`, lines };
  }
  C.card = { make, gap, AWAY };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
