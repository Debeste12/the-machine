// THE MACHINE // ALLEEN VOOR JOUW OGEN (feature 116, geheim): /eyes. Plak een tekst: hij is alleen leesbaar zolang jij alleen bent en naar het scherm kijkt.
// Kijk je weg of komt er iemand bij, dan staan er andere letters. Wie erbij kwam zie je daarna op foto. Er wordt niets bewaard.
(function () {
  "use strict";
  const UI = window.MachineUI, Y = MachineCore.eyes, N = UI.north, MAX = 200000;
  function read(text) {
    const m = N.modal("EYES ONLY", `<div class="ax" id="eyS">LOOK STRAIGHT AT THE SCREEN...</div><pre class="eyT"></pre>`), box = m.el.querySelector(".eyT"), S = m.el.querySelector("#eyS"), w = Y.watcher(), guests = []; let open = null, other = false; box.textContent = Y.mask(text);
    const paint = o => { if (o === open) return; open = o; const y = m.el.querySelector(".in").scrollTop; box.textContent = o ? text : Y.mask(text); box.classList.toggle("on", o); m.el.querySelector(".in").scrollTop = y; };
    // iemand erbij: vijf keer per seconde kijken, los van de (tragere) stand van het hoofd
    const fast = setInterval(() => { if (!m.open()) { clearInterval(fast); return; } const l = deskFaces() || [], x = l.some(f => f.type !== "ADMIN"); if (x) { paint(false); w.see(null, false, Date.now()); if (!other && guests.length < 6) { const s = N.shot(); if (s) guests.push([s, Date.now()]); } S.textContent = "SOMEONE IS WITH YOU"; } other = x; }, 200);
    (async () => {
      while (m.open()) { const alone = N.nobodyElse(); let p = null; if (alone) try { p = await withTimeout(UI.head.look(), 1500, "EYES"); } catch { p = null; } if (!m.open()) break; const o = w.see(p, N.nobodyElse(), Date.now()); paint(o); if (!other) S.textContent = !w.ready() ? "LOOK STRAIGHT AT THE SCREEN..." : o ? "ONLY YOU CAN READ THIS // ESC DESTROYS IT" : "LOOK AT THE SCREEN TO READ"; await sleep(90); }
      box.textContent = ""; text = ""; if (guests.length) { print(`WHILE YOU WERE READING, SOMEONE CAME TO LOOK ${guests.length === 1 ? "ONCE" : guests.length + " TIMES"} // ${guests.map(g => N.hm(g[1])).join(", ")} // THEY SAW NOTHING`, "warn"); N.photos(guests.map(g => g[0])); }
    })();
  }
  N.spy("/eyes", "text only you can read, while you look at it", async () => {
    if (!N.nobodyElse()) { print("ONLY WHEN YOU ARE ALONE AT YOUR DESK", "err"); return; }
    const m = N.modal("EYES ONLY", `<textarea id="eyI" rows="10" placeholder="paste the text"></textarea><div class="rowb"><button data-a="go">READ</button><button data-a="file">OPEN A TEXT FILE</button></div><div class="msg err" id="eyM"></div>`, { keep: N.nobodyElse }), say = t => { m.el.querySelector("#eyM").textContent = t; };
    m.act = async a => { if (a === "go") { const t = m.el.querySelector("#eyI").value; if (!t.trim()) return say("PASTE SOMETHING FIRST"); read(t.slice(0, MAX)); } else if (a === "file") { const f = await N.pick(".txt,.md,.csv,text/*"); if (!f || !m.open()) return; if (f.size > MAX) return say("THAT FILE IS TOO LARGE"); const t = await f.text(); if (/\0/.test(t)) return say("THIS IS NOT A TEXT FILE"); read(t); } };
  });
})();
