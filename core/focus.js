// THE MACHINE // FOCUS (feature 87): telt alleen de tijd dat je echt aan je bureau zit, en ziet dat je je telefoon pakt.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, AWAY = 20000, PHONE_ON = 3, PHONE_WIN = 5000, PHONE_OFF = 12000;
  const start = (mins, goal, now) => ({ goal: goal || "", need: mins * U.MIN, done: 0, from: now, last: now, seen: now, away: false, left: 0, phones: 0, phoneMs: 0, on: false, marks: [], phoneAt: 0 });
  // o: { now, desk: ADMIN aan het bureau, phone: telefoon in beeld bij deze meting } -> [ "left" | "back" | "phone" | "phone-off" | "half" | "done" ]
  function step(f, o) {
    const out = [], dt = Math.min(65000, Math.max(0, o.now - f.last)); f.last = o.now;
    if (o.desk) { if (f.away) { f.away = false; out.push("back"); } f.seen = o.now; } else if (!f.away && o.now - f.seen > AWAY) { f.away = true; f.left++; out.push("left"); }
    if (o.phone) { f.marks.push(o.now); f.phoneAt = o.now; } f.marks = f.marks.filter(t => o.now - t < PHONE_WIN);
    if (!f.on && f.marks.length >= PHONE_ON) { f.on = true; f.phones++; out.push("phone"); } else if (f.on && o.now - f.phoneAt > PHONE_OFF) { f.on = false; out.push("phone-off"); }
    if (f.on) f.phoneMs += dt; const was = f.done; if (!f.away && !f.on) f.done += dt;
    if (was < f.need / 2 && f.done >= f.need / 2 && f.need >= 20 * U.MIN) out.push("half"); if (f.done >= f.need) out.push("done");
    return out;
  }
  // deel van de verstreken tijd dat echt gewerkt is
  const score = f => Math.round(100 * Math.min(1, f.done / Math.max(1, f.last - f.from)));
  // log: [{ ts, min }] -> laatste 7 dagen en hoeveel dagen op rij (vandaag mag nog leeg zijn)
  function stats(log, now) {
    const by = {}; for (const l of log) by[U.dayKey(l.ts)] = (by[U.dayKey(l.ts)] || 0) + l.min; const day = i => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return d.getTime(); };
    const week = Array.from({ length: 7 }, (_, i) => ({ ts: day(6 - i), min: Math.round(by[U.dayKey(day(6 - i))] || 0) })); let streak = 0, i = by[U.dayKey(now)] ? 0 : 1; while (by[U.dayKey(day(i))]) { streak++; i++; }
    return { week, streak, total: week.reduce((s, d) => s + d.min, 0) };
  }
  C.focus = { start, step, score, stats };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
