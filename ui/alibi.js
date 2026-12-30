// THE MACHINE // ALIBI (feature 80): /alibi sam garage yesterday 17:30, of /alibi all garage 17:30 voor iedereen tegelijk. Rekenwerk: core/alibi.js.
(function () {
  "use strict";
  const UI = window.MachineUI, A = MachineCore.alibi, S = UI.S, N = UI.north;
  const seen = s => s ? `${N.cam(s.cam)} ${N.hm(s.e)}` : "", from = s => s ? `${N.cam(s.cam)} ${N.hm(s.s)}` : "";
  const mins = ms => ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} S` : ms < 5400000 ? `${Math.round(ms / 60000)} MIN` : `${(ms / 3600000).toFixed(1)} H`;
  function line(r, cam) {
    if (r.v === "THERE") return ["WAS THERE", `SEEN AT ${cam} AT THAT MOMENT`, "err"];
    if (r.v === "IMPOSSIBLE") return ["ALIBI", r.at ? `SEEN AT ${N.cam(r.at)} AT THAT MOMENT` : `COULD NOT HAVE MADE IT // ${[r.prev && `LEFT ${seen(r.prev)}`, r.next && `BACK AT ${from(r.next)}`].filter(Boolean).join(", ")}`, "ok"];
    if (r.v === "POSSIBLE") return ["NO ALIBI", `${r.prev ? `LAST SEEN ${seen(r.prev)}` : "NOT SEEN BEFORE THAT"}${r.next ? `, NEXT ${from(r.next)}` : ", NOT SEEN AFTER"}${r.free != null ? ` // UNSEEN LONG ENOUGH TO STAY ${mins(r.free)}` : ""}`, "warn"];
    if (r.v === "OFF") return ["UNKNOWN", "I WAS NOT WATCHING AT THAT TIME", "machine"];
    return ["NOT SEEN", "NOWHERE IN VIEW IN THE HOURS AROUND IT", "machine"];
  }
  const ORDER = { THERE: 0, POSSIBLE: 1, OFF: 2, UNSEEN: 3, IMPOSSIBLE: 4 };
  UI.commands["/alibi"] = async args => {
    const role = currentRole(), all = /^(all|everyone|iedereen|allemaal)$/i.test(args[0] || ""), r = all ? { p: null, rest: args.slice(1) } : resolvePerson(args), now = Date.now();
    const cams = [...new Set([...sightings.map(s => camKey(s.cam)), ...feeds.map(f => camKey(f.tag))])], rest = r.rest || [], t = A.when(rest, now), cam = cams.find(c => rest.some(w => w.length >= 3 && !/\d[:.]\d/.test(w) && N.cam(c).toLowerCase().split(" ").some(x => x.startsWith(w.toLowerCase()))));
    if (!all && !r.p || !t || !cam) { print(!all && !r.p && args.length ? "UNKNOWN SUBJECT" : args.length && !t ? "WHEN? // FOR EXAMPLE: yesterday 17:30" : args.length ? `WHICH CAMERA? // ${cams.map(N.cam).join(", ") || "NONE SEEN YET"}` : "USAGE: /alibi <name|all> <camera> [yesterday|mon] <17:30>", "warn"); return; }
    if (r.p && !mayViewFile(role, r.p)) { print(L().dossierDenied(role, r.p.type), "err"); return; }
    const travel = A.travel(sightings), res = (all ? people.filter(p => mayViewFile(role, p)) : [r.p]).map(p => ({ p, r: A.check({ sightings, up: S.up, pid: p.id, cam, t, travel }) })).sort((a, b) => ORDER[a.r.v] - ORDER[b.r.v] || (a.r.free || 1e12) - (b.r.free || 1e12));
    print(`${N.cam(cam)} // ${N.day(t)} ${N.hm(t)}`, "ok");
    for (const x of res) { const [v, why, c] = line(x.r, N.cam(cam)); print(`  ${pName(x.p).padEnd(14)} ${v.padEnd(10)} ${why}`, c); }
    if (all) { const n = res.filter(x => x.r.v === "THERE" || x.r.v === "POSSIBLE").length; print(`${n} WITHOUT AN ALIBI // ${res.filter(x => x.r.v === "IMPOSSIBLE").length} RULED OUT`, n ? "warn" : "ok"); }
  };
})();
