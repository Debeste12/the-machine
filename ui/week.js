// THE MACHINE // WEEK (feature 123): /week. Wanneer zat je aan je bureau, hoe lang was je geconcentreerd en wie zag ze. Alleen wat ze zelf gemeten heeft.
(function () {
  "use strict";
  const UI = window.MachineUI, W = MachineCore.week, N = UI.north, E = N.E;
  const data = off => { const a = people.find(p => p.type === "ADMIN"), f = deskFeed(); return W.build({ now: Date.now(), off, admin: a && a.id, cam: f ? camKey(f.tag) : null, sightings, focus: UI.focus.db().log, up: UI.S.up }); };
  const day = s => new Date(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase().replace(",", "");
  function strip(d, last) {
    const len = 24 * 3600000, X = t => ((t - d.s) / len * 480).toFixed(1); return `<svg viewBox="0 0 480 ${last ? 40 : 22}" role="img" aria-label="${E(day(d.s))}: ${W.text(d.desk)} at the desk">${[6, 12, 18].map(h => `<line x1="${h * 20}" x2="${h * 20}" y1="0" y2="22" stroke="#2a2a2a"/>`).join("")}<line x1="0" x2="480" y1="21.5" y2="21.5" stroke="#2a2a2a"/>${d.segs.map(([a, b]) => `<rect x="${X(a)}" y="4" width="${Math.max(1.5, X(b) - X(a)).toFixed(1)}" height="14" rx="2" fill="var(--yellow)"><title>${N.hm(a)} - ${N.hm(b)} // ${W.text(b - a)}</title></rect>`).join("")}${last ? [6, 12, 18].map(h => `<text x="${h * 20}" y="38" text-anchor="middle">${h}:00</text>`).join("") : ""}</svg>`;
  }
  UI.week = { data };
  UI.commands["/week"] = async () => {
    let off = 0; const alone = () => N.adminAlone() && N.nobodyElse(); if (!alone()) { print("THIS SHOWS WHO WAS HERE. ONLY WHEN YOU ARE ALONE AT YOUR DESK.", "err"); return; }
    const m = N.modal("YOUR WEEK", "", { keep: alone }), bd = m.el.querySelector(".bd");
    function draw() {
      const w = data(off), p = data(off + 1), v = W.versus(w, p), n = w.seen.filter(x => personById(x.pid)).slice(0, 5), some = w.days.some(d => d.desk || d.focus), dash = "<td class=\"no\">-</td>";
      bd.innerHTML = `<div class="rowb"><button data-a="prev">WEEK BEFORE</button>${off ? `<button data-a="next">WEEK AFTER</button>` : ""}</div>${!some ? `<div class="msg">I HAVE NOT SEEN YOU AT YOUR DESK IN THESE SEVEN DAYS.</div>` : `<div class="wkT"><div><b>${W.text(w.total)}</b><span>AT YOUR DESK, ${w.used} ${w.used === 1 ? "DAY" : "DAYS"}</span></div><div><b>${W.text(w.focus * 60000)}</b><span>OF /focus WORK</span></div>${w.longest ? `<div><b>${W.text(w.longest[1] - w.longest[0])}</b><span>LONGEST WITHOUT A BREAK, ${day(w.longest[0])}</span></div>` : ""}</div>`}
      <table class="wk"><tr><th>DAY</th><th>WHEN YOU WERE AT YOUR DESK</th><th>DESK</th><th>FOCUS</th></tr>${w.days.map((d, i) => `<tr><td>${day(d.s)}</td><td>${strip(d, i === 6)}</td>${d.on ? `<td>${d.desk ? W.text(d.desk) : "0"}</td>` : `<td class="no">I WAS OFF</td>`}${d.focus ? `<td>${W.text(d.focus * 60000)}</td>` : dash}</tr>`).join("")}</table>
      <div class="ax">${v == null ? "FROM THREE DAYS IN TWO WEEKS IN A ROW I CAN COMPARE THEM." : Math.abs(v) < 10 * 60000 ? "PER DAY ABOUT AS LONG AS THE WEEK BEFORE." : `PER DAY ${W.text(Math.abs(v))} ${v > 0 ? "LONGER" : "SHORTER"} THAN THE WEEK BEFORE.`}</div>${n.length ? `<div class="ax">ALSO SEEN: ${n.map(x => `${E(pName(personById(x.pid)))} (${W.text(x.ms)}, ${x.days} ${x.days === 1 ? "DAY" : "DAYS"})`).join(" // ")}</div>` : ""}`;
    }
    m.act = a => { off = a === "prev" ? Math.min(8, off + 1) : Math.max(0, off - 1); draw(); const b = bd.querySelector(`[data-a="${a}"]`) || bd.querySelector("button"); if (b) b.focus(); }; draw();
  };
})();
