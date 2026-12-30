// THE MACHINE // NOODPLAN (feature 73): /contingency 48h kade De sleutel ligt bij de buren.
// Is de ADMIN 48 uur op geen enkele camera gezien, dan gaat alles op slot en ligt er een geheim bericht klaar voor KADE (dead drop, feature 34).
// Komt de ADMIN terug, dan gaat alles weer open en wordt een bericht dat nog niet gelezen is ingetrokken. Rekenwerk: core/contingency.js.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.contingency, D = MachineCore.drops, N = UI.north, KEY = "machine.contingency", boot = Date.now();
  let p = K.sanitize(store.get(KEY, null)), savedAt = 0;
  const save = () => { savedAt = Date.now(); store.set(KEY, p); }, saveDrops = () => { const s = UI.drops.state(); store.set("machine.drops", { seq: s.seq, list: s.list }); };
  UI.roleCap = role => K.cap(p, role);
  const adminSeen = now => people.some(q => q.type === "ADMIN" && [...openSight.values()].some(e => e.pid === q.id && now - e.e < 5000));
  setInterval(() => {
    if (!terminalReady) return;
    const now = Date.now(), r = K.step(p, { now, admin: adminSeen(now), boot });
    if (r === "start") {
      const to = personById(p.to);
      closeConsole(); closeDossier(); tempUntil = 0;
      if (to) try { p.drop = D.create(UI.drops.state(), { to: to.id, toName: pName(to), from: "THE MACHINE", fromType: "ADMIN", text: p.text, now, forMs: 30 * 86400000 }).nr; saveDrops(); } catch (e) { console.warn("CONTINGENCY", e.message); }
      save(); UI.emit("SYSTEM", 3, `CONTINGENCY ACTIVE // ADMIN NOT SEEN FOR ${p.h} HOURS`, { kind: "CONTINGENCY" });
    } else if (r === "end") {
      const s = UI.drops.state(), d = s.list.find(x => x.nr === p.drop), read = d && d.state === "delivered";
      if (d && d.state === "waiting") { D.revoke(s, d.nr, "ADMIN", "ADMIN"); saveDrops(); }
      p.drop = 0; save(); print(`CONTINGENCY ENDED // WELCOME BACK // ${read ? `${d.toName} READ YOUR MESSAGE ${N.day(d.closedAt)} ${N.hm(d.closedAt)}` : "YOUR MESSAGE WAS NOT READ AND IS WITHDRAWN"}`, "warn");
      UI.emit("SYSTEM", 1, "CONTINGENCY ENDED // ADMIN IS BACK", { kind: "CONTINGENCY" });
    } else if (now - savedAt > 30000 && now - p.seen < 6000) save();
  }, 1000);
  const prev = UI.echo;                                            // het bericht zelf niet in de terminal laten staan
  UI.echo = t => { const w = String(t || "").trim().split(/\s+/), c = (w[0] || "").toLowerCase(); return (ALIAS[c] || c) === "/contingency" && w.length > 3 && currentRole() === "ADMIN" ? `${w.slice(0, 3).join(" ")} ${"\u2022".repeat(8)}` : prev ? prev(t) : undefined; };
  UI.commands["/contingency"] = async args => {
    if (!["ADMIN", "TEMP ADMIN"].includes(currentRole())) { N.unknownCommand(); return; }
    const a = (args[0] || "").toLowerCase(), to = personById(p.to);
    if (!a) { print(p.on ? `CONTINGENCY ARMED // AFTER ${p.h} HOURS WITHOUT ADMIN: LOCK EVERYTHING${to ? `, MESSAGE FOR ${pName(to)}` : ""}   (/contingency off)` : "CONTINGENCY OFF   (/contingency 48h <name> <message>)", "ok"); return; }
    if (a === "off" || a === "uit") { p = K.empty(); save(); print("CONTINGENCY OFF // MESSAGE ERASED", "ok"); return; }
    const h = K.hours(a); if (!h) { print("USAGE: /contingency 48h <name> <message>   (1h TO 30d)", "warn"); return; }
    const r = resolvePerson(args.slice(1)), text = r.rest ? r.rest.join(" ").trim() : "";
    if (!r.p || r.p.type === "ADMIN" || !text) { print(!r.p ? "UNKNOWN SUBJECT" : r.p.type === "ADMIN" ? "CHOOSE SOMEONE ELSE" : "NO MESSAGE // /contingency 48h <name> <message>", "err"); return; }
    if (D.blocked(r.p.type) || text.length > 500) { print(text.length > 500 ? "MESSAGE TOO LONG // MAX 500 CHARACTERS" : `${r.p.type} WILL NOT RECEIVE MESSAGES`, "err"); return; }
    p = { ...K.empty(), on: true, h, to: r.p.id, text, seen: Date.now() }; save();
    print(`CONTINGENCY ARMED // AFTER ${h} HOURS WITHOUT YOU: LOCK EVERYTHING, MESSAGE FOR ${pName(r.p)}`, "ok");
  };
  UI.contingency = { state: () => p };
})();
