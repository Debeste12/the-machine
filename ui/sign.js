// THE MACHINE // HERKENNINGSWOORD (feature 91): /sign new mama. Jullie krijgen allebei een lijst: elke dag een andere vraag en een ander antwoord.
// Belt er iemand met de stem van mama om geld? Vraag het woord van vandaag. Een nagemaakte stem weet het niet. Rekenwerk: core/sign.js.
(function () {
  "use strict";
  const UI = window.MachineUI, G = MachineCore.sign, U = MachineCore.util, N = UI.north, E = N.E, KEY = "machine.sign"; let list = store.get(KEY, []); if (!Array.isArray(list)) list = [];
  const save = () => store.set(KEY, list), get = n => list.find(x => x.name.toLowerCase() === n.toLowerCase());
  async function paper(s) {
    const l = await G.sheet(s), d = t => new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
    return `<!DOCTYPE html><meta charset="utf-8"><title>List</title><style>body{font:12px Arial,sans-serif;margin:12mm;color:#000}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #bbb;padding:3px 6px;text-align:left}tr{break-inside:avoid}b{font-size:13px}p{line-height:1.5}</style><p>This list belongs to two people. Is a call or message strange, or about money? Ask for the word of the day. A copied voice does not know it.<br><b>If I ask you the first word, you answer with the next two. If you doubt whether it is really me, ask me yours.</b> Never say an answer without being asked, and never send a photo of this list.</p><table><tr><th>Day</th><th>I ask</th><th>You answer</th><th>You ask</th><th>I answer</th></tr>${l.map(x => `<tr><td>${d(x.ts)}</td><td>${x.ask}</td><td><b>${x.answer}</b></td><td>${x.back.ask}</td><td><b>${x.back.answer}</b></td></tr>`).join("")}</table>`;
  }
  N.spy("/sign", "word of the day against fake voices on the phone", async args => {
    const a = (args[0] || "").toLowerCase(), n = args.slice(1).join(" ").trim().slice(0, 30), now = Date.now();
    if (a === "new") { if (!n) { print("USAGE: /sign new <name>", "warn"); return; } list = list.filter(x => x.name.toLowerCase() !== n.toLowerCase()); const s = { name: n, key: G.fresh(), from: now }; list.push(s); save(); N.download(`list-${list.length}.html`, new Blob([await paper(s)], { type: "text/html" })); print(`LIST FOR ${n.toUpperCase()} // ${G.DAYS} DAYS // PRINT IT, HAND IT OVER IN PERSON, THEN DELETE THE FILE`, "ok"); return; }
    if (a === "delete") { const x = get(n); list = list.filter(y => y !== x); save(); print(x ? "LIST DESTROYED" : "NO SUCH LIST", x ? "ok" : "err"); return; }
    const l = a ? [get(args.join(" "))].filter(Boolean) : list; if (!l.length) { print(a ? `NO LIST FOR ${args.join(" ").toUpperCase()} // /sign new <name>` : "NO LISTS YET // /sign new <name>", "warn"); return; }
    const w = []; for (const s of l) { const left = G.left(s, now), d = left > 0 && await G.day(s, U.dayKey(now)); w.push(`<div class="sg"><div class="nm">${E(s.name.toUpperCase())}</div>${d ? `<div class="big">YOU ASK <b>${d.ask}</b> // THEY MUST ANSWER <b>${d.answer}</b></div><div class="ax">THEY ASK ${d.back.ask.toUpperCase()} // YOU ANSWER ${d.back.answer.toUpperCase()} // ${left} DAY${left === 1 ? "" : "S"} LEFT ON THE LIST</div>` : `<div class="msg err">THE LIST IS USED UP // /sign new ${E(s.name)}</div>`}</div>`); }
    N.modal("WORD OF THE DAY", w.join(""), { keep: N.nobodyElse });
  });
  UI.sign = { list: () => list };
})();
