// THE MACHINE // ONGEDAAN MAKEN (145): een stapel met wat je net deed. Het laatste gaat eerst terug, en ieder draait alleen terug wat die zelf deed. Geen DOM.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const MAX = 20, FRESH = 15 * 60000, KEEP = 24 * 3600000;             // na een kwartier eerst vragen of je dat bedoelt
  // x: { label: [en, nl], by: wie het deed, run: () => terugdraaien }
  function stack() {
    let l = []; const last = (by, now) => { for (let i = l.length - 1; i >= 0; i--) if (l[i].by === by && now - l[i].at < KEEP) return i; return -1; };
    return {
      push(x, now) { l.push({ ...x, at: now }); l = l.slice(-MAX); return l[l.length - 1]; },
      peek(by, now) { const i = last(by, now); return i < 0 ? null : { ...l[i], old: now - l[i].at > FRESH }; },
      take(by, now) { const i = last(by, now); return i < 0 ? null : l.splice(i, 1)[0]; },
      list: () => l, clear() { l = []; },
    };
  }
  // commando's die voorgoed iets wissen: daar vraagt ze eerst iets
  const RISKY = [/^\/(?:watch|witness|trace|typist|canary|noise|wire|where|recall|guard|bait|cover|knock|nearby|duress|train|review|voiceprint) (?:clear|wis)$/, /^\/(?:secret|voiceprint) .+ (?:clear|wis)$/, /^\/forget backups$/, /^\/(?:vault|capsule|pad|sign) delete \S/];
  // commando's die iets veranderen wat zij niet zelf terug kan draaien. Dat zegt ze dan, in plaats van stiekem iets ouders terug te draaien
  const FIXED = [/^\/case \S+ (?:close|open|note|sluit|dicht|heropen|reopen|notitie)\b/, /^\/number \S+ (?:right|wrong|close)\b/, /^\/(?:phrase|protocol|vault|bait|wire|screen|guard|sign|pad|tilt|contingency|burner|remote|video) (?!log$|status$|\S+$|open\b|read\b|test\b)\S/, /^\/pass (?!log$)\S+ \S/, /^\/(?:screen|contingency|tilt) off$/, /^\/capsule (?!open\b)\S/, /^\/(?:rescan|declassify|import|restore|tune) \S/, /^\/(?:password|train|voiceprint)\b/, /^\/knock learn$/, /^\/nearby (?:key|at|add)\b/];
  const norm = c => String(c).trim().toLowerCase().replace(/\s+/g, " "), risky = c => RISKY.some(r => r.test(norm(c))), fixed = c => risky(c) || FIXED.some(r => r.test(norm(c)));
  C.undo = { stack, risky, fixed, FRESH };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
