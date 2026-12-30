// THE MACHINE // SLEUTEL IN STUKKEN (feature 113, geheim): /split. Verdeel een wachtzin over vrienden of plekken; pas als er genoeg stukken bij elkaar zijn
// komt hij terug. Handig voor de wachtzin van /keys. Er wordt niets bewaard. Rekenwerk en herstelpagina: core/split.js.
(function () {
  "use strict";
  const UI = window.MachineUI, S = MachineCore.split, Q = MachineCore.qr, N = UI.north, E = N.E;
  function card(t, i, n, k) {
    const c = document.createElement("canvas"), g = c.getContext("2d"), m = Q.make(t), W = 640, q = m.length, s = Math.floor(520 / (q + 8)), off = Math.round((W - q * s) / 2), rows = t.match(/.{1,34}/g); c.width = W; c.height = 90 + q * s + 40 + rows.length * 28 + 60;
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, c.height); g.fillStyle = "#000"; g.textAlign = "center"; g.font = "24px Consolas, monospace"; g.fillText(`PIECE ${i + 1} OF ${n}`, W / 2, 50); m.forEach((r, y) => r.forEach((b, x) => { if (b) g.fillRect(off + x * s, 80 + y * s, s, s); })); g.font = "21px Consolas, monospace"; rows.forEach((r, j) => g.fillText(r, W / 2, 80 + q * s + 50 + j * 28)); g.font = "17px Consolas, monospace"; g.fillText(`${k} pieces are needed. One piece alone tells nothing.`, W / 2, c.height - 24); return c;
  }
  function open() {
    let cards = []; const m = N.modal("SPLIT A SECRET", `<div class="two"><div><div class="ax">SPLIT // LIKE THE PASSPHRASE OF /keys</div><textarea id="spT" rows="4" maxlength="${S.MAX}" placeholder="the secret"></textarea><div class="rowb spN"><label>PIECES <input id="spA" type="number" min="2" max="10" value="5"></label><label>NEEDED <input id="spK" type="number" min="2" max="10" value="3"></label></div><button data-a="split">SPLIT</button></div>
      <div><div class="ax">PUT TOGETHER // PASTE OR TYPE THE PIECES</div><textarea id="spJ" rows="6" spellcheck="false" placeholder="TM-..."></textarea><div id="spR"></div></div></div><div class="msg" id="spM"></div><div id="spC"></div>`, { keep: N.nobodyElse }), $$ = q => m.el.querySelector(q), say = (t, c) => { $$("#spM").textContent = t; $$("#spM").className = "msg " + (c || ""); };
    $$("#spJ").oninput = () => { const p = S.pieces($$("#spJ").value), b = p.findIndex(x => x.err), j = S.join(p.filter(x => !x.err)), r = $$("#spR"); r.className = j.text != null ? "big" : "msg" + (j.err ? " err" : ""); r.textContent = j.text != null ? j.text : j.err === "mixed" ? "THESE PIECES DO NOT BELONG TOGETHER" : j.err ? "THESE PIECES DO NOT FIT" : `${b >= 0 ? `PIECE ${b + 1} IS NOT COMPLETE OR HAS A TYPING MISTAKE // ` : ""}${j.have ? `${j.have} OF ${j.need} PIECES` : ""}`; };
    m.act = async (a, b) => {
      if (a === "split") {
        const t = $$("#spT").value.trim(), n = +$$("#spA").value, k = +$$("#spK").value; if (!t) return say("TYPE A SECRET FIRST", "err"); if (new TextEncoder().encode(t).length > S.MAX) return say(`TOO LONG // AT MOST ${S.MAX} CHARACTERS`, "err"); if (!(Number.isInteger(n) && Number.isInteger(k) && k >= 2 && n >= k && n <= 10)) return say("BETWEEN 2 AND 10 PIECES, AND NOT MORE NEEDED THAN THERE ARE", "err");
        const l = S.make(t, n, k); cards = l.map((x, i) => card(x, i, n, k)); $$("#spC").innerHTML = `<div class="rowb"><button data-a="page">SAVE RECOVERY PAGE</button></div><div class="spL">${l.map((_, i) => `<figure><button data-a="one" data-i="${i}">SAVE PIECE ${i + 1}</button></figure>`).join("")}</div>`; $$("#spC").querySelectorAll("figure").forEach((f, i) => f.prepend(cards[i])); $$("#spT").value = "";
        say(`GIVE EACH PIECE TO SOMEONE ELSE OR HIDE IT SOMEWHERE ELSE // YOU CAN LOSE ${n - k} // I KEEP NOTHING`, "ok");
      } else if (a === "one") { const i = +b.dataset.i; cards[i].toBlob(x => N.download(`piece-${i + 1}.png`, x)); b.textContent = "SAVED"; } else if (a === "page") { N.download("recovery.html", new Blob([S.page()], { type: "text/html" })); say("SAVED // PUTS THE PIECES TOGETHER ON ANY PC, ALSO IF THIS ONE IS GONE // CONTAINS NO SECRET", "ok"); }
    };
  }
  N.spy("/split", "cut a secret into pieces, for example 3 of 5 needed", async () => open());
})();
