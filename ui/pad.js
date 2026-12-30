// THE MACHINE // CODEBOEK (feature 77): /pad new kade maakt een boek met 20 bladen cijfers. Eén keer printen, aan KADE geven, bestand weggooien.
// /pad send 1 <bericht> geeft cijfers die je gerust kunt appen; KADE leest ze met pen en papier. Rekenwerk: core/pad.js.
(function () {
  "use strict";
  const UI = window.MachineUI, P = MachineCore.pad, N = UI.north, E = N.E, KEY = "machine.pad";
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.books)) db = { seq: 0, books: [] };
  const save = () => store.set(KEY, db), book = nr => db.books.find(b => b.nr === +String(nr || "").replace("#", ""));
  const g5 = s => s.replace(/(.{5})(?=.)/g, "$1 "), rows = d => d.match(/.{1,30}/g).map(g5).join("\n");
  const paper = b => `<!DOCTYPE html><meta charset="utf-8"><title>${b.nr}</title><style>body{font:13px "Courier New",monospace;margin:14mm;color:#000}h1{font-size:15px}pre{font:14px "Courier New",monospace;line-height:2.4;margin:4px 0}.s{border-top:1px dashed #000;padding:8px 0;break-inside:avoid}.t{columns:6;font-size:12px}ol{line-height:1.5}</style>
<h1>BOOK ${b.nr}</h1><ol><li>A message looks like this: SHEET 3: 12345 67890. Take sheet 3.</li><li>Write the message under the numbers on the sheet, digit under digit.</li><li>Subtract each digit: message minus sheet. Below zero? Add 10. So 2 minus 5 becomes 7. Never carry.</li><li>Read the result per two digits with the table.</li><li>Writing back: use the first free EVEN sheet. Turn letters into digits with the table and ADD the sheet, drop the tens (7 plus 5 becomes 2). Fill up with 27 to a multiple of 5 letters.</li><li>Destroy every sheet after one use. Never use a sheet twice.</li></ol>
<div class="t">${Object.entries(P.TO).sort((x, y) => x[1] - y[1]).map(([k, v]) => `${v} = ${k === " " ? "space" : E(k)}`).join("<br>")}</div>${b.sheets.map(s => `<div class="s">SHEET ${s.n} // ${s.n % 2 ? "FOR READING" : "FOR WRITING BACK"}<pre>${rows(s.d)}</pre></div>`).join("")}`;
  const prev = UI.echo;                                            // het bericht zelf niet in de terminal of geschiedenis
  UI.echo = t => { const w = String(t || "").trim().split(/\s+/), c = (w[0] || "").toLowerCase(); return (ALIAS[c] || c) === "/pad" && /^send$/i.test(w[1] || "") && w.length > 3 && currentRole() === "ADMIN" ? `${w.slice(0, 3).join(" ")} ${"\u2022".repeat(8)}` : prev ? prev(t) : undefined; };
  N.spy("/pad", "code book on paper: messages in numbers that nobody can ever break", async args => {
    const a = (args[0] || "").toLowerCase(), b = book(args[1]);
    if (a === "new") {
      const name = args.slice(1).join(" ").trim().toUpperCase().slice(0, 30); if (!name) { print("USAGE: /pad new <name>", "warn"); return; } if (db.books.length >= 10) { print("10 BOOKS IS ENOUGH // /pad delete <nr>", "err"); return; }
      const n = P.book(++db.seq, name); db.books.push(n); save(); N.download(`book-${n.nr}.html`, new Blob([paper(n)], { type: "text/html" }));
      print(`BOOK ${n.nr} FOR ${name} // ${P.SHEETS} SHEETS // PRINT THE FILE, HAND IT OVER IN PERSON, THEN DELETE IT`, "ok"); return;
    }
    if (a === "send" || a === "read" || a === "delete") {
      if (!b) { print(`NO SUCH BOOK // /pad ${a} <nr>`, "err"); return; }
      if (a === "delete") { db.books = db.books.filter(x => x !== b); save(); print(`BOOK ${b.nr} DESTROYED`, "ok"); return; }
      if (a === "send") {
        const r = P.encode(b, args.slice(2).join(" ")); if (r.err) { print(r.err, "err"); return; } save();
        for (const x of r) print(`SHEET ${x.sheet}: ${x.groups}`, "machine"); print(`SEND THIS TO ${b.name} // ${P.left(b, true)} SHEETS LEFT // MY COPY OF THE SHEET IS GONE`, "ok"); return;
      }
      const m = /(?:sheet\s*)?(\d{1,2})\s*:?\s+([\d\s]+)$/i.exec(args.slice(2).join(" ")); if (!m) { print("USAGE: /pad read <book> <sheet> <numbers>", "warn"); return; }
      const r = P.decode(b, m[1], m[2]); if (r.err) { print(r.err, "err"); return; } save();
      N.modal(`FROM ${b.name}`, `<div class="big">${E(r.text)}</div><div class="ax">${r.bad ? `${r.bad} CHARACTER${r.bad === 1 ? "" : "S"} UNREADABLE // ` : ""}THIS IS THE ONLY TIME YOU SEE THIS</div>`, { keep: N.nobodyElse, leave: true }); return;
    }
    print(`CODE BOOKS // ${db.books.length}   (/pad new <name> | send <nr> <message> | read <nr> <sheet> <numbers> | delete <nr>)`, "ok");
    for (const x of db.books) print(`  ${x.nr}  ${x.name.padEnd(16)} ${P.left(x, true)} TO SEND, ${P.left(x, false)} TO RECEIVE`, "machine");
  });
  UI.pad = { db: () => db };
})();
