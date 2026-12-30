// THE MACHINE // LEKDETECTOR (feature 76): /canary. Typ een bericht en voor wie het is: iedereen krijgt een net andere versie.
// Duikt het later ergens op, plak het dan bij CHECK A LEAK en je ziet van wie het komt. Rekenwerk: core/canary.js.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.canary, N = UI.north, E = N.E, KEY = "machine.canary";
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.docs)) db = { seq: 0, docs: [] };
  const save = () => { db.docs = db.docs.slice(-12); store.set(KEY, db); };
  function make(text, names) {
    const t = K.template(text), k = K.slots(t), c = K.codes(names.length, k), d = { id: ++db.seq, ts: Date.now(), t, base: db.seq * 16 % 256, to: names.map((name, i) => ({ name, code: c[i] })) };
    db.docs.push(d); save(); return d;
  }
  const copyOf = (d, i) => K.write(d.t, d.to[i].code, (d.base + i) % 256), distinct = d => new Set(d.to.map(o => o.code.join(""))).size === d.to.length;
  function check(leak) { return db.docs.map(d => ({ d, r: K.check(d, leak) })).filter(x => x.r.match || x.r.hidden && K.unmark(leak) >= x.d.base && K.unmark(leak) < x.d.base + x.d.to.length).sort((a, b) => b.r.marks - a.r.marks)[0] || null; }
  N.spy("/canary", "give everyone a slightly different text, and find out who leaked it", async args => {
    const a = (args[0] || "").toLowerCase(); if (a === "clear") { db.docs = []; save(); print("ALL CANARY TEXTS ERASED", "ok"); return; }
    const m = N.modal("CANARY // WHO LEAKED IT?", `<div class="two"><div><div class="ax">1. WRITE A MESSAGE</div><textarea id="cnText" rows="6" placeholder="the message (longer is better)"></textarea><input id="cnTo" placeholder="for whom: kade, sam, nora" autocomplete="off"><button data-a="make">MAKE VERSIONS</button><div id="cnOut"></div></div>
      <div><div class="ax">2. CHECK A LEAK</div><textarea id="cnLeak" rows="6" placeholder="paste or retype what leaked, a part is enough"></textarea><button data-a="check">CHECK</button><div id="cnRes"></div><div class="ax" id="cnN"></div></div></div>`, { keep: N.nobodyElse, draft: { id: "canary", cmd: "/canary", f: ["#cnText", "#cnTo"] } });
    const $m = id => m.el.querySelector(id), cnt = () => { $m("#cnN").textContent = `${db.docs.length} MESSAGE${db.docs.length === 1 ? "" : "S"} REMEMBERED // /canary clear = ERASE`; }; cnt(); let cur = null;
    m.act = async (act, b) => {
      if (act === "make") {
        const text = $m("#cnText").value.trim(), names = [...new Set($m("#cnTo").value.split(/[,;\n]+/).map(s => s.trim().toUpperCase()).filter(Boolean))];
        if (text.split(/\s+/).length < 4 || names.length < 2 || names.length > 16) { $m("#cnOut").innerHTML = `<div class="msg err">${names.length < 2 ? "NAME AT LEAST TWO PEOPLE" : names.length > 16 ? "NO MORE THAN 16 PEOPLE" : "WRITE A LONGER MESSAGE"}</div>`; return; }
        cur = make(text, names); m.done(); const k = K.slots(cur.t); cnt();
        $m("#cnOut").innerHTML = `<div class="msg ${distinct(cur) ? "ok" : "err"}">${distinct(cur) ? `${k} WORDS DIFFER PER PERSON // WORKS EVEN IF IT IS RETYPED` : `TOO FEW WORDS TO VARY (${k}) // ONLY WORKS IF THE TEXT IS COPIED, NOT RETYPED. WRITE MORE.`}</div>` + cur.to.map((o, i) => `<div class="cp"><button data-a="copy" data-v="${i}">COPY FOR ${E(o.name)}</button><div>${cur.t.reduce((s, x) => typeof x === "string" ? { h: s.h + E(x), j: s.j } : { h: s.h + `<b>${E(o.code[s.j] ? x.b : x.a)}</b>`, j: s.j + 1 }, { h: "", j: 0 }).h}</div></div>`).join("");
      } else if (act === "copy") { const ok = await N.copy(copyOf(cur, +b.dataset.v)); b.textContent = ok ? "COPIED" : "COPY FAILED"; }
      else if (act === "check") {
        const x = check($m("#cnLeak").value), out = $m("#cnRes"); if (!x) { out.innerHTML = `<div class="msg err">THIS IS NOT ONE OF MY TEXTS</div>`; return; }
        const [f, g] = x.r.list, sure = f.p >= .9; out.innerHTML = `<div class="msg ${sure ? "ok" : "err"}">${sure ? `LEAKED BY ${E(f.name)}` : `NOT SURE // ${E(f.name)}${g ? ` OR ${E(g.name)}` : ""}`}</div>` + x.r.list.map(l => `<div class="bar2l"><span>${E(l.name)}</span><i><u style="width:${(l.p * 100).toFixed(1)}%"></u></i><span>${N.pc(l.p)}</span></div>`).join("") + `<div class="ax">MESSAGE OF ${N.day(x.d.ts)} ${N.hm(x.d.ts)} // ${x.r.marks} MARKED WORDS FOUND${x.r.hidden ? " + INVISIBLE MARK" : ""}, ${f.agree} FIT ${E(f.name)}</div>`;
      }
    };
  });
  UI.canary = { db: () => db, make, copyOf, check };
})();
