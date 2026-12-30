// THE MACHINE // TIJDCAPSULE (feature 102): "1 year", "3 maanden", "25-12-2027", "nieuwjaar" -> wanneer hij opengaat.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  function when(raw, now) {
    const s = String(raw || "").toLowerCase().trim(), d = new Date(now); d.setHours(9, 0, 0, 0); let m;
    if ((m = /^(?:in |over )?(\d{1,3}|an?|een)\s*(days?|dag(?:en)?|weeks?|weken|week|months?|maand(?:en)?|years?|jaar|jaren)$/.exec(s))) { const n = +m[1] || 1, day = d.getDate(); if (/^d/.test(m[2])) d.setDate(day + n); else if (/^w/.test(m[2])) d.setDate(day + 7 * n); else { d.setDate(1); if (/^m/.test(m[2])) d.setMonth(d.getMonth() + n); else d.setFullYear(d.getFullYear() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); } }
    else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) { d.setFullYear(+m[3], m[2] - 1, +m[1]); if (d.getDate() !== +m[1] || d.getMonth() !== m[2] - 1) return null; }
    else if ((m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s))) { d.setFullYear(+m[1], m[2] - 1, +m[3]); if (d.getDate() !== +m[3]) return null; }
    else if (/^(new year|nieuwjaar)$/.test(s)) d.setFullYear(d.getFullYear() + 1, 0, 1); else if (/^(christmas|kerst)$/.test(s)) { d.setMonth(11, 25); if (d.getTime() <= now) d.setFullYear(d.getFullYear() + 1); } else return null;
    const t = d.getTime(); return t > now && t < now + 50 * 366 * 86400000 ? t : null;
  }
  const days = (a, b) => Math.round((C.util.startOfDay(b) - C.util.startOfDay(a)) / 86400000);
  const gap = n => n >= 365 && Math.abs(n / 365.25 - Math.round(n / 365.25)) < .02 ? `${Math.round(n / 365.25)} YEAR${Math.round(n / 365.25) === 1 ? "" : "S"}` : `${n} DAY${n === 1 ? "" : "S"}`;
  C.capsule = { when, days, gap };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
