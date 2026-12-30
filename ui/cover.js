// THE MACHINE // DEKMANTEL (feature 70): in één tel een saai spreadsheet over het hele scherm.
// - /cover, een protocol met COVER, of stil met een hoofdgebaar: /cover signal left right left (alleen ADMIN aan het bureau).
// - The Machine kijkt gewoon door en maakt af en toe een foto van wie er aan het bureau zit.
// - Terug: alleen achter je bureau en twee keer Esc, of typ je sudo-wachtwoord in een cel en druk op Enter. F5 helpt een meekijker niet.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, G = C.signal, U = C.util, N = UI.north, E = N.E, KEY = "machine.cover", UPKEY = "machine.coverup", K_LOG = "machine.coverlog";
  let cfg = store.get(KEY, null); if (!cfg || typeof cfg !== "object") cfg = { pattern: null, on: false };
  const save = () => store.set(KEY, cfg);
  let el = null, title = document.title, icon = null, esc = 0, sel = "B2", rec = null, shotAt = 0, fresh = true;      // fresh: de volgende letter vervangt wat er in de cel staat, net als in een echt spreadsheet
  const cells = {}, cols = "ABCDEFGHIJ".split("");

  /* ---------- het scherm ---------- */
  function sheet() {
    const r = U.mulberry32(20241), d = { A1: "Item", B1: "Supplier", C1: "Qty", D1: "Unit price", E1: "Total", F1: "Ordered", G1: "Status" };
    const it = ["Printer paper A4", "Toner black", "Whiteboard markers", "Desk lamp", "USB cable 2 m", "Envelopes C5", "Stapler", "Notebooks", "Coffee filters", "Label rolls", "Extension cord", "Hand soap", "Paper towels", "Ring binders", "Pens blue", "Pens black", "Mouse mat", "Batteries AA", "Trash bags", "Tape"], su = ["OfficeWorld", "Staples", "Bruna", "Makro"];
    let sum = 0;
    it.forEach((n, i) => { const k = i + 2, q = 1 + Math.floor(r() * 24), p = Math.round((1 + r() * 28) * 100) / 100, t = Math.round(q * p * 100) / 100; sum += t; Object.assign(d, { ["A" + k]: n, ["B" + k]: su[Math.floor(r() * 4)], ["C" + k]: q, ["D" + k]: p.toFixed(2), ["E" + k]: t.toFixed(2), ["F" + k]: `${1 + Math.floor(r() * 28)}-${1 + Math.floor(r() * 11)}`, ["G" + k]: r() < .7 ? "Delivered" : "Open" }); });
    d.D23 = "Total"; d.E23 = sum.toFixed(2); return d;
  }
  const base = sheet(), val = id => cells[id] !== undefined ? cells[id] : base[id] !== undefined ? base[id] : "";
  function draw() {
    fresh = true; el.innerHTML = `<style>#coverBox{position:fixed;inset:0;z-index:9500;background:#fff;color:#222;font:13px Calibri,"Segoe UI",Arial,sans-serif;display:flex;flex-direction:column;cursor:default;letter-spacing:0;text-transform:none}#coverBox .t{background:#1e6f42;color:#fff;padding:7px 14px;font-size:13px}#coverBox .m{background:#f3f3f3;border-bottom:1px solid #d5d5d5;padding:6px 14px;color:#444;word-spacing:14px}#coverBox .f{display:flex;border-bottom:1px solid #d5d5d5}#coverBox .f b{width:60px;padding:4px 8px;border-right:1px solid #d5d5d5;font-weight:400}#coverBox .f input{flex:1;border:0;outline:0;padding:4px 8px;font:inherit;background:#fff;color:#222}#coverBox .g{flex:1;overflow:auto}#coverBox table{border-collapse:collapse;table-layout:fixed;width:auto}#coverBox td,#coverBox th{border:1px solid #e0e0e0;height:21px;padding:0 5px;width:112px;max-width:112px;overflow:hidden;white-space:nowrap;font-weight:400;text-align:left}#coverBox td.n{text-align:right}#coverBox th{background:#f3f3f3;color:#555;text-align:center}#coverBox th:first-child{width:36px}#coverBox td.s{outline:2px solid #1e6f42;outline-offset:-2px}#coverBox tr:nth-child(2) td{font-weight:600}#coverBox .b{background:#f3f3f3;border-top:1px solid #d5d5d5;padding:4px 14px;color:#555}</style>
      <div class="t">Office supplies 2026.xlsx - Saved</div><div class="m">File Home Insert Layout Formulas Data Review View</div><div class="f"><b id="cvCell">${sel}</b><input id="cvIn" autocomplete="off" spellcheck="false" value="${E(val(sel))}"></div>
      <div class="g"><table><tr><th></th>${cols.map(c => `<th>${c}</th>`).join("")}</tr>${Array.from({ length: 40 }, (_, i) => `<tr><th>${i + 1}</th>${cols.map(c => { const id = c + (i + 1), v = val(id); return `<td data-c="${id}" class="${/^[\d.]+$/.test(v) ? "n" : ""}${id === sel ? " s" : ""}">${E(v)}</td>`; }).join("")}</tr>`).join("")}</table></div><div class="b">Sheet1 &nbsp; | &nbsp; Ready</div>`;
  }
  const up = () => !!el;
  function snap(now) { shotAt = now; for (const w of N.atDesk()) if (!rec.who.includes(w)) rec.who.push(w); if (rec.shots.length < 6) { const s = N.shot(84); if (s) rec.shots.push(s); } }
  function show(why) {
    if (el) return;
    rec = { s: Date.now(), why: why || "", who: [], shots: [] };
    closeConsole(); closeDossier(); if (UI.pov && UI.pov.stop) UI.pov.stop();
    title = document.title === "Office supplies 2026.xlsx" ? title : document.title; document.title = "Office supplies 2026.xlsx";
    icon = document.querySelector('link[rel~="icon"]'); if (icon) icon.dataset.was = icon.href, icon.href = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><rect width='16' height='16' fill='%231e6f42'/></svg>";
    el = document.createElement("div"); el.id = "coverBox"; document.body.appendChild(el); draw();
    if (document.activeElement) document.activeElement.blur();
    try { sessionStorage.setItem(UPKEY, "1"); } catch {}
    snap(Date.now());
  }
  function hide() {
    if (!el) return;
    el.remove(); el = null; document.title = title; if (icon && icon.dataset.was) icon.href = icon.dataset.was;
    try { sessionStorage.removeItem(UPKEY); } catch {}
    const log = store.get(K_LOG, []); rec.e = Date.now(); log.push(rec); store.set(K_LOG, log.slice(-5));
    const other = rec.who.filter(w => !people.some(p => p.type === "ADMIN" && pName(p) === w));
    if (terminalReady) print(`COVER LIFTED // ${durTxt(rec.e - rec.s)}${other.length ? ` // AT YOUR DESK: ${other.join(", ")} // /cover log` : " // NOBODY ELSE AT YOUR DESK"}`, other.length ? "warn" : "ok");
    $("in").focus();
  }
  async function commit(v) {
    const s = await sudoHash(); if (el && v && await hashPw(v, s.salt) === s.hash) { delete cells[sel]; return hide(); }
    if (!el) return; cells[sel] = v; const n = +sel.slice(1); sel = sel[0] + Math.min(40, n + 1); draw(); $("cvIn").focus();
  }
  // het spreadsheet vangt alle toetsen, zodat de app eronder niets verraadt
  document.addEventListener("keydown", e => {
    if (!el) return;
    e.stopImmediatePropagation();
    if (e.key === "Escape") { e.preventDefault(); const now = Date.now(); if (now - esc < 800 && N.adminAlone()) hide(); else { esc = now; fresh = true; const i = $("cvIn"); if (i) i.value = val(sel); } return; }
    const i = $("cvIn");
    if (e.key === "Enter") { e.preventDefault(); commit(i.value); return; }
    if (/^F\d/.test(e.key) && e.key !== "F5") e.preventDefault();
    // de app start eronder gewoon door en zet dan soms de cursor ergens anders neer: wat je al typte blijft staan
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { if (fresh) i.value = ""; fresh = false; if (document.activeElement !== i) i.focus(); }
    else if (document.activeElement !== i && /^Arrow/.test(e.key)) { e.preventDefault(); const c = cols.indexOf(sel[0]), n = +sel.slice(1); sel = cols[Math.max(0, Math.min(9, c + (e.key === "ArrowRight") - (e.key === "ArrowLeft")))] + Math.max(1, Math.min(40, n + (e.key === "ArrowDown") - (e.key === "ArrowUp"))); draw(); }
  }, true);
  document.addEventListener("mousedown", e => { if (!el) return; if (e.target.id === "cvIn") fresh = false; const c = e.target.closest("#coverBox td[data-c]"); if (c) { e.preventDefault(); sel = c.dataset.c; draw(); } }, true);
  try { if (sessionStorage.getItem(UPKEY)) show("RELOAD"); } catch {}

  /* ---------- het hoofdgebaar ---------- */
  let learn = null, st = G.start(), lastYaw = null;
  UI.needTurn = () => !el && (cfg.on && !!cfg.pattern || !!learn);
  function yaw() {
    const f = deskFeed(); if (!f) return null;
    const list = f === mainFeed ? faces.filter(x => !x.ghost) : f.hits || [], x = list.find(x => x.person && x.person.type === "ADMIN") || (list.length === 1 && lastYaw && Date.now() - lastYaw < 2500 ? list[0] : null);
    if (!x) return null;
    if (x.person && x.person.type === "ADMIN") lastYaw = Date.now();
    return x.turn == null ? null : x.turn;
  }
  setInterval(() => {
    const now = Date.now();
    if (el) { if (now - shotAt > 15000) snap(now); return; }
    if (!terminalReady || !UI.needTurn()) return;
    const y = yaw();
    if (learn) { G.step(learn.st, y, now, "?"); return; }
    if (G.step(st, y, now, cfg.pattern)) { st = G.start(); show("SIGNAL"); }
  }, 60);
  async function teach() {
    print("MAKE YOUR SIGNAL NOW: TURN YOUR HEAD LEFT OR RIGHT, 3 TO 5 TIMES, BACK TO THE CAMERA EACH TIME", "warn");
    learn = { st: G.start() }; const t0 = Date.now(), line = print("...", "machine"); let n = 0, quiet = 0;
    while (Date.now() - t0 < 12000) { await sleep(100); const q = learn.st.seq; line.textContent = q.length ? G.words(q.map(x => x.c).join("")) : "..."; if (q.length !== n) { n = q.length; quiet = Date.now(); } if (n >= 3 && Date.now() - quiet > 2000 || n >= 5) break; }
    const p = learn.st.seq.map(x => x.c).join(""); learn = null;
    return p.length >= 3 ? p : null;
  }
  UI.commands["/cover"] = async args => {
    if (currentRole() !== "ADMIN") { N.unknownCommand(); return; }
    const a = (args[0] || "").toLowerCase(), b = args.slice(1).join(" ").toLowerCase();
    if (!a) { show("COMMAND"); return; }
    if (a === "on" || a === "aan" || a === "off" || a === "uit") { if (!cfg.pattern) { print("FIRST CHOOSE A SIGNAL: /cover signal left right left   OR   /cover signal learn", "warn"); return; } cfg.on = a === "on" || a === "aan"; save(); print(`HEAD SIGNAL ${cfg.on ? "ON" : "OFF"}`, "ok"); return; }
    if (a === "signal") {
      const p = b === "learn" ? await teach() : G.parse(b);
      if (!p) { print("NO SIGNAL // USE 3 TO 5 TURNS: /cover signal left right left   OR   /cover signal learn", "err"); return; }
      cfg = { pattern: p, on: true }; save(); st = G.start(); print(`SIGNAL SET // ${G.words(p)} (WITHIN 6 SECONDS) // /cover off`, "ok"); return;
    }
    if (a === "log") { const l = store.get(K_LOG, []); if (!l.length) print("NO COVER SESSIONS", "ok"); for (const r of l) { print(`${N.day(r.s)} ${N.hm(r.s)} // ${durTxt(r.e - r.s)} // ${r.who.join(", ") || "NOBODY IN VIEW"}`, "warn"); N.photos(r.shots); } return; }
    if (a === "clear") { store.del(K_LOG); print("COVER LOG ERASED", "ok"); return; }
    print(`COVER // SIGNAL ${cfg.pattern ? G.words(cfg.pattern) + (cfg.on ? " (ON)" : " (OFF)") : "NOT SET"}   (/cover | signal <left right left> | signal learn | on | off | log | clear)`, "ok");
  };
  UI.cover = { show, hide, up, state: () => cfg };
})();
