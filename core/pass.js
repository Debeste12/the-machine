// THE MACHINE // TIJDELIJKE PAS (feature 79): iemand krijgt een tijdje meer rechten, en verliest ze vanzelf weer.
// Een pas kan nooit iemand ADMIN maken, telt niet voor dreigingen, en geldt alleen zolang die persoon zelf achter het bureau zit.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const RANK = { IRRELEVANT: 0, FRIENDLY: 1, INDIGO: 1, ASSET: 2, "ANALOG INTERFACE": 3 }, MIN = 60000, MAX = 7 * 24 * 60 * MIN;
  const ROLE = { friendly: "FRIENDLY", indigo: "INDIGO", asset: "ASSET", analog: "ANALOG INTERFACE" };
  function duration(t) { const m = /^(\d+)(m|h|d|u)$/i.exec(String(t || "")); if (!m) return null; const ms = m[1] * { m: MIN, h: 60 * MIN, u: 60 * MIN, d: 1440 * MIN }[m[2].toLowerCase()]; return ms >= MIN && ms <= MAX ? ms : null; }
  const sanitize = l => (Array.isArray(l) ? l : []).filter(x => x && x.pid && x.role in RANK && Number.isFinite(x.from) && Number.isFinite(x.to) && x.to - x.from <= MAX);
  function grant(list, o) { return list.filter(x => x.pid !== o.pid || x.end).concat({ pid: o.pid, role: o.role, from: o.now, to: o.now + o.ms, used: [], end: 0 }).slice(-20); }
  // terugzetten van de klok helpt niet: vóór het begin geldt een pas ook niet
  const active = (list, pid, now) => list.find(x => x.pid === pid && !x.end && now >= x.from - 5000 && now < x.to) || null;
  const roleFor = (type, pass) => pass && type in RANK && RANK[pass.role] > RANK[type] ? pass.role : null;
  C.pass = { RANK, ROLE, duration, sanitize, grant, active, roleFor };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
