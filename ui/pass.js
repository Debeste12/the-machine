// THE MACHINE // TIJDELIJKE PAS (feature 79): /pass kade asset 2h. KADE mag twee uur meer dan normaal, daarna gaat het vanzelf weer dicht.
// Alles wat KADE in die tijd typt, wordt bijgehouden (alleen het commando). Rekenwerk: core/pass.js.
(function () {
  "use strict";
  const UI = window.MachineUI, P = MachineCore.pass, N = UI.north, KEY = "machine.pass";
  let list = P.sanitize(store.get(KEY, [])); const save = () => store.set(KEY, list);
  const mine = () => { const f = speaker(); return f && f.person ? { f, x: P.active(list, f.person.id, Date.now()) } : null; };
  const prev = UI.roleCap;
  UI.roleCap = role => {
    const cap = prev && prev(role); if (cap) return cap;
    if (role === "ADMIN" || role === "TEMP ADMIN" || UI.contingency && UI.contingency.state().at) return cap;      // noodplan gaat voor
    const m = mine(); return m && m.x ? P.roleFor(role, m.x) || undefined : cap;
  };
  const typed = UI.typed;
  UI.typed = t => { const m = mine(); if (m && m.x) { m.x.used.push([Date.now(), String(t).split(/\s+/)[0].slice(0, 24)]); if (m.x.used.length > 60) m.x.used.shift(); save(); } if (typed) typed(t); };
  const name = x => { const p = personById(x.pid); return p ? pName(p) : "?"; };
  function end(x, why) { x.end = Date.now(); save(); const t = `PASS OF ${name(x)} ${why} // ${x.used.length} COMMAND${x.used.length === 1 ? "" : "S"} USED`; UI.emit("ACCESS", 1, t, { pid: x.pid, kind: "PASS" }); return t; }
  setInterval(() => { if (!terminalReady) return; const now = Date.now(); for (const x of list) if (!x.end && now >= x.to) { const t = end(x, "EXPIRED"); if (!busy && N.adminAlone()) N.mine(t, "warn"); } }, 1000);
  UI.commands["/pass"] = async args => {
    const now = Date.now(), open = list.filter(x => P.active(list, x.pid, now) === x);
    if (!args.length) { print(`PASSES // ${open.length} ACTIVE   (/pass <name> <friendly|indigo|asset|analog> <30m|2h|3d> | <name> off | log)`, "ok"); for (const x of open) print(`  ${name(x).padEnd(16)} ${x.role} UNTIL ${N.day(x.to)} ${N.hm(x.to)} // ${x.used.length} COMMANDS`, "machine"); return; }
    if (/^log$/i.test(args[0]) && args.length === 1) { if (!list.length) print("NO PASSES GIVEN YET", "ok"); for (const x of list.slice(-6)) { print(`${name(x)} // ${x.role} // ${N.day(x.from)} ${N.hm(x.from)} - ${N.hm(x.end || Math.min(now, x.to))}`, "warn"); for (const u of x.used.slice(-8)) print(`    ${N.hm(u[0])}  ${u[1]}`, "machine"); } return; }
    const { p, rest } = resolvePerson(args), role = P.ROLE[(rest && rest[0] || "").toLowerCase()], ms = P.duration(rest && rest[1]);
    if (!p) { print("UNKNOWN SUBJECT", "err"); return; }
    if (/^(off|uit)$/i.test(rest[0] || "")) { const x = P.active(list, p.id, now); print(x ? end(x, "REVOKED") : `${pName(p)} HAS NO PASS`, x ? "ok" : "err"); return; }
    if (!role || !ms) { print("USAGE: /pass <name> <friendly|indigo|asset|analog> <30m|2h|3d>   (MAX 7 DAYS)", "warn"); return; }
    if (!P.roleFor(p.type, { role })) { print(/THREAT/.test(p.type) ? `${p.type} NEVER GETS A PASS` : `${pName(p)} ALREADY HAS THESE RIGHTS (${p.type})`, "err"); return; }
    list = P.grant(list, { pid: p.id, role, ms, now }); save(); const x = list[list.length - 1];
    print(`PASS FOR ${pName(p)} // ${role} UNTIL ${N.day(x.to)} ${N.hm(x.to)}   (/pass ${p.name} off)`, "ok"); UI.emit("ACCESS", 1, `PASS FOR ${pName(p)} // ${role} UNTIL ${N.hm(x.to)}`, { pid: p.id, kind: "PASS" });
  };
  UI.pass = { list: () => list };
})();
