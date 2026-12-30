// THE MACHINE // DAGSTART (feature 135): wat moet je weten als je voor het eerst op een dag gaat zitten? Geen DOM. Alleen wat ze zelf gezien heeft of wat jij haar vertelde.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {}, U = C.util;
  const GAP = 3 * U.HOUR, FLIP = 4 * U.HOUR, MAX = 3 * U.DAY;          // zo lang weg = een nieuwe dag; een dag begint om 4 uur 's nachts, want laat opblijven hoort bij gisteren
  const day = t => U.dayKey(t - FLIP), dayEnd = t => { const d = new Date(t - FLIP); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1); d.setHours(4); return d.getTime(); };
  // wanneer zat je er hiervoor voor het laatst? sightings van jou -> tijd, of null als ze je nog nooit eerder zag
  function left(list, now) {
    const l = list.filter(s => s.s <= now).sort((a, b) => b.s - a.s); let start = now; for (const s of l) { if (start - s.e >= GAP) return Math.max(s.e, now - MAX); start = Math.min(start, s.s); } return null;
  }
  // st = { on, day }: is de dagstart nog niet geweest?
  const due = (st, list, now) => st.on !== false && st.day !== day(now) && left(list, now) != null && day(left(list, now)) !== day(now);
  // d: { now, reminders: [{ nr, kind, at, text, who }], y: { desk, focus } } -> { hello, today, more, y }
  function build(d) {
    const h = new Date(d.now).getHours(), end = dayEnd(d.now), all = (d.reminders || []).filter(r => r.kind === "time" ? r.at < end : r.who).sort((a, b) => (a.at || Infinity) - (b.at || Infinity));
    return { hello: h < 4 ? "night" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening", today: all.slice(0, 6), more: Math.max(0, all.length - 6), y: d.y && (d.y.desk >= U.MIN || d.y.focus > 0) ? d.y : null };
  }
  C.today = { GAP, day, dayEnd, left, due, build };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
