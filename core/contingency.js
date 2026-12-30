// THE MACHINE // NOODPLAN (feature 73): wat er gebeurt als de ADMIN te lang niet gezien is.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const H = 3600000, MIN_H = 1, MAX_H = 24 * 30, GRACE = 2 * 60000;
  // "12", "12h", "3d" -> uren, of null
  function hours(s) { const m = /^(\d+)([hud]?)$/i.exec(String(s || "")); if (!m) return null; const h = +m[1] * (m[2].toLowerCase() === "d" ? 24 : 1); return h >= MIN_H && h <= MAX_H ? h : null; }
  const empty = () => ({ on: false, h: 48, to: null, text: "", seen: 0, at: 0, drop: 0 });
  function sanitize(r) { const e = empty(); return r && typeof r === "object" ? { on: r.on === true, h: hours(r.h) || e.h, to: r.to ? String(r.to) : null, text: String(r.text || "").slice(0, 500), seen: +r.seen || 0, at: +r.at || 0, drop: +r.drop || 0 } : e; }
  // o: { now, admin: ADMIN nu in beeld, boot: tijd van opstarten } -> null | "start" | "end"
  // Na het opstarten eerst 2 minuten de kans om in beeld te komen: de pc kan dagen uit hebben gestaan.
  function step(p, o) {
    if (o.admin) { p.seen = o.now; if (p.at) { p.at = 0; return "end"; } return null; }
    if (!p.on || p.at || !p.seen || o.now - o.boot < GRACE) return null;
    if (o.now - p.seen < p.h * H) return null;
    p.at = o.now; return "start";
  }
  // tijdens het noodplan heeft alleen de ADMIN nog rechten; dreigingen blijven dreigingen.
  // Wie het sudo-wachtwoord kent (TEMP ADMIN) mag erin: anders sluit de ADMIN zichzelf buiten als de herkenning een keer faalt
  const cap = (p, role) => p.at && role !== "ADMIN" && role !== "TEMP ADMIN" && !/THREAT/.test(role) ? "IRRELEVANT" : null;
  C.contingency = { GRACE, hours, empty, sanitize, step, cap };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
