// THE MACHINE // TIJDCAPSULE (feature 102): /capsule 1 year. Schrijf iets aan jezelf; ze doet er een foto van nu en wat feiten van vandaag bij.
// Tot de datum laat ze niets los. Daarna krijg je hem te zien zodra je alleen aan je bureau zit, met je gezicht van toen naast dat van nu.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.capsule, A = MachineCore.answer, U = MachineCore.util, N = UI.north, E = N.E, KEY = "machine.capsule"; let list = store.get(KEY, []); if (!Array.isArray(list)) list = [];
  const save = () => store.set(KEY, list), date = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  function facts() {                                               // alleen wat ze vandaag echt gezien heeft
    const now = Date.now(), d0 = U.startOfDay(now), me = people.find(p => p.type === "ADMIN"), l = []; if (me) { const t = A.inView(sightings, me.id, d0, now); if (t > 60000) l.push(`YOU SAT HERE FOR ${Math.round(t / 60000)} MIN THAT DAY`); const e = mem(me).emotion; if (typeof e === "string" && e) l.push(`YOU LOOKED ${e.toUpperCase()}`); }
    const w = [...new Set(sightings.filter(s => s.e >= d0 && (!me || s.pid !== me.id)).map(s => s.pid))].map(personById).filter(Boolean).map(pName); if (w.length) l.push(`ALSO HERE: ${w.slice(0, 5).join(", ")}`); l.push(`I KNEW ${people.length} ${people.length === 1 ? "PERSON" : "PEOPLE"}`); return l;
  }
  function open(x) {
    const now = Date.now(), n = K.days(x.made, now), pic = N.shot(200); x.opened = x.opened || now; save();
    N.modal("TIME CAPSULE", `<div class="ax">FROM YOU, ${K.gap(n)} AGO // ${date(x.made).toUpperCase()}</div><div class="big">${E(x.text)}</div><div class="cap">${x.photo ? `<figure><img src="${E(x.photo)}" alt="you then"><figcaption>THEN</figcaption></figure>` : ""}${pic ? `<figure><img src="${E(pic)}" alt="you now"><figcaption>NOW</figcaption></figure>` : ""}<div>${(x.facts || []).map(f => `<div class="ax">${E(f)}</div>`).join("")}</div></div>`, { keep: N.nobodyElse });
  }
  setInterval(() => { if (!terminalReady || busy || pendingSecret || N.open || cOpen || decoyActive || !N.adminAlone() || mode === "STANDBY") return; const x = list.find(x => !x.opened && x.open <= Date.now()); if (x) { print(`A TIME CAPSULE FROM ${date(x.made).toUpperCase()} JUST OPENED`, "warn"); open(x); } }, 2000);
  UI.commands["/capsule"] = async args => {
    const a = args.join(" ").trim(), m = /^(open|delete)\s+(\d+)$/i.exec(a), x = m && list[+m[2] - 1];
    if (m) { if (!x) { print("NO SUCH CAPSULE", "err"); return; } if (/open/i.test(m[1])) { if (!x.opened) print(`CLOSED UNTIL ${date(x.open).toUpperCase()} // NO, NOT EVEN FOR YOU`, "err"); else if (N.adminAlone()) open(x); else print("ONLY WHEN YOU ARE ALONE", "err"); } else { list.splice(list.indexOf(x), 1); save(); print("CAPSULE DESTROYED UNREAD", "ok"); } return; }
    if (!a) { print(`TIME CAPSULES // ${list.length}   (/capsule <1 year | 3 months | 25-12-2027 | new year> | open <nr> | delete <nr>)`, "ok"); list.forEach((x, i) => print(`  ${i + 1}  MADE ${date(x.made)}  ${x.opened ? "OPENED" : `OPENS ${date(x.open)}, IN ${K.gap(K.days(Date.now(), x.open))}`}`, "machine")); return; }
    const t = K.when(a, Date.now()); if (!t) { print("WHEN? // FOR EXAMPLE: /capsule 1 year, /capsule 25-12-2027, /capsule new year", "warn"); return; } if (list.length >= 50) { print("50 CAPSULES IS ENOUGH", "err"); return; } if (!N.adminAlone()) { print("ONLY WHEN YOU ARE ALONE AT THE DESK", "err"); return; }
    const photo = N.shot(200), w = N.modal(`TIME CAPSULE // OPENS ${date(t).toUpperCase()}`, `<div class="cap"><div style="flex:1"><textarea rows="8" maxlength="4000" placeholder="what do you want to tell yourself?"></textarea><button data-a="shut">CLOSE IT</button><div class="msg">NOBODY CAN ASK ME FOR IT BEFORE THAT DATE. IT IS NOT ENCRYPTED: IT IS IN MY MEMORY ON THIS PC.</div></div>${photo ? `<figure><img src="${E(photo)}" alt="you now"><figcaption>THIS PHOTO GOES IN</figcaption></figure>` : ""}</div>`, { keep: N.nobodyElse, draft: { id: "capsule", cmd: `/capsule ${a}`, f: ["textarea"] } });
    w.act = b => { const text = w.el.querySelector("textarea").value.trim(); if (b !== "shut" || !text) return; list.push({ made: Date.now(), open: t, text, photo, facts: facts() }); save(); w.done(); w.close(); print(`CAPSULE CLOSED // OPENS ${date(t).toUpperCase()}`, "ok"); };
  };
  UI.capsule = { list: () => list };
})();
