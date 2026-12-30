// THE MACHINE // REWIND (feature 59): elke dag terugspelen op kaart en tijdlijn (rekenwerk in core/rewind.js).
// - De kaart gebruikt de camera's die je op MAP hebt geplaatst; staat een camera daar niet op, dan krijgt hij een vaste plek op een schema.
// - Stippen lopen echt van camera naar camera. Gloed om een camera = daar was het laatste uur iemand.
// - Klik of sleep op de strook onderin om te springen. Spatie = afspelen, pijltjes = 5 minuten. Stille uren slaat ze over.
// - Er wordt geen video bewaard: dit is de tijdlijn, geen opname.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, RW = C.rewind, U = C.util, S = UI.S, N = UI.north, E = N.E;
  const SPEEDS = [1, 30, 120, 600], RANGES = { "24H": 1, "3D": 3, "7D": 7, "14D": 14 }, W = 700, H = 400, SW = 1000, SH = 84, TICK = 100;
  let t = null, playing = false, speed = 120, range = "24H", skip = true, ix = null, ixKey = "", from = 0, to = 0, frame = 0, drag = false;

  function load() {
    const ok = new Set(cPeople().map(p => p.id)), now = Date.now(), days = RANGES[range];
    const key = [range, cRole, sightings.length, S.unknowns.length, Math.floor(now / 60000)].join("|");
    if (key === ixKey) return;
    ixKey = key; to = now; from = now - days * U.DAY;
    ix = RW.index(sightings.filter(s => s.e >= from && ok.has(s.pid)), S.unknowns.filter(u => u.e >= from));
    if (t == null || t < from || t > to) t = to;
  }
  const evs = () => S.events.filter(e => e.sev >= 1 && e.kind !== "GRANTED" && UI.visible(e, cRole));
  let pos = {}, posKey = "";
  function places() {
    const cams = [...new Set(Object.values(ix.by).flat().map(b => b.cam))], key = cams.sort().join() + JSON.stringify(mapCfg.cams) + mapCfg.ar;
    if (key === posKey) return pos;
    posKey = key; const sc = RW.schema(cams), onMap = cams.filter(c => mapCfg.cams[c]);
    pos = {}; for (const c of cams) { const m = onMap.length >= 2 && mapCfg.cams[c] ? mapCfg.cams[c] : sc[c]; pos[c] = { x: 40 + m.x * (W - 80), y: 36 + m.y * (H - 72) }; }
    return pos;
  }
  function html() {
    load();
    return `<div id="cRw"><div class="ctl"><span class="clk2" id="rwClk">--</span>
      <button data-ui="rw-b1" title="1 hour back">&lt;&lt; 1H</button><button data-ui="rw-b" title="5 minutes back">&lt; 5M</button><button data-ui="rw-play" id="rwPlay">PLAY</button><button data-ui="rw-f">5M &gt;</button><button data-ui="rw-f1">1H &gt;&gt;</button>
      <span class="ax">SPEED</span>${SPEEDS.map(s => `<button data-ui="rw-speed" data-v="${s}" class="${s === speed ? "on" : ""}">${s}x</button>`).join("")}
      <span class="ax">LAST</span>${Object.keys(RANGES).map(r => `<button data-ui="rw-range" data-v="${r}" class="${r === range ? "on" : ""}">${r}</button>`).join("")}
      <button data-ui="rw-skip" class="${skip ? "on" : ""}">SKIP QUIET HOURS</button></div>
      <svg id="rwMap" viewBox="0 0 ${W} ${H}"></svg>
      <div class="pn"><div class="hd"><span>PRESENT</span><span id="rwN">0</span></div><div class="now" id="rwNow"></div><div class="hd" style="margin-top:8px"><span>EVENTS</span></div><div id="rwEv"></div></div>
      <svg id="rwStrip" class="strip" viewBox="0 0 ${SW} ${SH}" preserveAspectRatio="none" height="${SH}"></svg></div>`;
  }
  const colorOf = x => x.no ? "#9a9a9a" : (TYPES[x.type] || TYPES[(personById(x.id) || {}).type] || TYPES.IRRELEVANT).color;
  const nameOf = x => x.no ? `UNKNOWN #${x.no}` : pName(personById(x.id) || { name: "?", type: "" });
  const X = ts => (ts - from) / (to - from) * SW;

  function strip() {
    const el = $("rwStrip"); if (!el) return;
    const cols = 200, act = new Array(cols).fill(0), lev = new Array(cols).fill(0), ci = ts => Math.max(0, Math.min(cols - 1, Math.floor((ts - from) / (to - from) * cols)));
    for (const l of Object.values(ix.by)) for (const b of l) for (let i = ci(b.s); i <= ci(b.e); i++) act[i]++;
    for (const [ts, v] of S.hist) if (ts >= from) { const i = ci(ts); lev[i] = Math.max(lev[i], v); }
    const max = Math.max(1, ...act), cw = SW / cols; let g = "", days = "";
    for (let d = U.startOfDay(from + U.DAY); d < to; d = U.startOfDay(d + 36 * U.HOUR)) days += `<line x1="${X(d)}" x2="${X(d)}" y1="0" y2="${SH}" stroke="#333"/><text x="${X(d) + 4}" y="11" style="font-size:10px;fill:#8a8a8a">${N.day(d)}</text>`;
    if (range === "24H") for (let h = Math.ceil(from / (3 * U.HOUR)) * 3 * U.HOUR; h < to; h += 3 * U.HOUR) days += `<text x="${X(h) + 3}" y="${SH - 3}" style="font-size:9px;fill:#666">${N.hm(h)}</text><line x1="${X(h)}" x2="${X(h)}" y1="${SH - 12}" y2="${SH}" stroke="#333"/>`;
    for (let i = 0; i < cols; i++) { if (act[i]) g += `<rect x="${i * cw}" y="${70 - act[i] / max * 50}" width="${cw - .8}" height="${act[i] / max * 50}" fill="#dcdcdc" fill-opacity=".55"/>`; if (lev[i]) g += `<rect x="${i * cw}" y="70" width="${cw - .8}" height="4" fill="${lev[i] >= 70 ? "#ff2a2a" : lev[i] >= 30 ? "#f5d90a" : "#1c5c30"}"/>`; }
    const mk = evs().filter(e => e.ts >= from && e.sev >= 2).map(e => `<path d="M${X(e.ts)} 14l4 6h-8z" fill="${e.sev === 3 ? "#ff2a2a" : "#f5d90a"}"><title>${E(N.day(e.ts) + " " + N.hm(e.ts) + " // " + e.text)}</title></path>`).join("");
    el.innerHTML = days + g + mk + `<line id="rwHead" x1="0" x2="0" y1="0" y2="${SH}" stroke="var(--yellow)" stroke-width="2"/>`;
  }
  function paint() {
    if (!$("rwMap") || !ix) return;
    const P = places(), list = RW.at(ix, t), heat = RW.occupancy(ix, t - U.HOUR, t), hm = Math.max(U.MIN, ...Object.values(heat));
    let g = "";
    if (mapCfg.img && Object.keys(P).some(c => mapCfg.cams[c])) g += `<image href="${mapCfg.img}" x="40" y="36" width="${W - 80}" height="${H - 72}" preserveAspectRatio="none" opacity=".3" style="filter:grayscale(1) invert(1)"/>`;
    for (let x = 0; x < W; x += 40) g += `<line x1="${x}" x2="${x}" y1="0" y2="${H}" stroke="#0f0f0f"/>`; for (let y = 0; y < H; y += 40) g += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#0f0f0f"/>`;
    for (const c of Object.keys(P)) if (heat[c]) g += `<circle cx="${P[c].x}" cy="${P[c].y}" r="${26 + 44 * Math.sqrt(heat[c] / hm)}" fill="#f5d90a" fill-opacity="${(.05 + .13 * heat[c] / hm).toFixed(3)}"/>`;
    const n = {};
    let d = "";
    for (const x of list) {
      let px, py; const c = colorOf(x);
      if (x.cam) { const i = n[x.cam] = (n[x.cam] || 0) + 1, a = -Math.PI / 2 + (i - 1) * 1.05; px = P[x.cam].x + 34 * Math.cos(a); py = P[x.cam].y + 34 * Math.sin(a); }
      else { const A = P[x.from], B = P[x.to]; px = A.x + (B.x - A.x) * x.k; py = A.y + (B.y - A.y) * x.k; d += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${c}" stroke-dasharray="4 5" stroke-opacity=".6"/>`; }
      d += `<g><rect x="${px - 7}" y="${py - 7}" width="14" height="14" fill="#000" stroke="${c}" stroke-width="2.5"/><text x="${px}" y="${py - 12}" text-anchor="middle" style="font-size:11px;fill:${c};paint-order:stroke;stroke:#000;stroke-width:4px">${E(nameOf(x))}</text></g>`;
    }
    for (const c of Object.keys(P)) g += `<rect x="${P[c].x - 6}" y="${P[c].y - 6}" width="12" height="12" fill="#f2f2f2"/><text x="${P[c].x}" y="${P[c].y + 22}" text-anchor="middle" style="font-size:11px;fill:#cfcfcf">${E(N.cam(c))}</text>`;
    if (!Object.keys(P).length) g += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" style="font-size:14px;fill:#8a8a8a">NO HISTORY IN THIS PERIOD</text>`;
    $("rwMap").innerHTML = g + d;
    const dt = new Date(t), live = to - t < 1500;
    $("rwClk").textContent = `${N.day(t)} ${dt.toLocaleTimeString("en-GB")}`; $("rwClk").style.color = live ? "var(--green)" : "var(--yellow)";
    $("rwPlay").textContent = playing ? "PAUSE" : "PLAY"; $("rwPlay").classList.toggle("on", playing);
    const h = $("rwHead"); if (h) { h.setAttribute("x1", X(t)); h.setAttribute("x2", X(t)); }
    $("rwN").textContent = list.length;
    $("rwNow").innerHTML = list.map(x => `<div style="color:${colorOf(x)}">${E(nameOf(x))} <span class="ax">${x.cam ? `@ ${E(N.cam(x.cam))}` : `${E(N.cam(x.from))} &gt; ${E(N.cam(x.to))}`}</span></div>`).join("") || `<div class="ax">NOBODY IN VIEW</div>`;
    $("rwEv").innerHTML = evs().filter(e => e.ts <= t && e.ts > t - 12 * U.HOUR).slice(-7).reverse().map(e => `<div class="ev s${e.sev}"><span class="t">${N.hm(e.ts)}</span>${E(e.text)}</div>`).join("") || `<div class="ax">NO EVENTS IN THE LAST 12 HOURS</div>`;
  }
  function jump(ts) { t = Math.max(from, Math.min(to, ts)); paint(); }
  function step() {
    const on = cOpen && cTab === "REWIND";
    document.body.classList.toggle("rewinding", on && t != null && to - t > 1500);
    if (!on) { playing = false; return; }
    const el = $("rwStrip"); if (el && !el.firstChild) { strip(); paint(); }
    if (!playing || drag) return;
    t += speed * TICK;
    if (skip && !RW.isActive(ix, t)) { const nx = RW.nextActive(ix, t); if (nx == null) t = to; else if (nx - t > 2 * U.MIN) t = nx - 20 * 1000; }
    if (t >= to) { t = to; playing = false; }
    paint();
  }
  setInterval(step, TICK);
  const play = v => { if (v && to - t < 1500) { t = from; } playing = v; paint(); };
  UI.pages.REWIND = { html, click(b) {
    const k = b.dataset.ui, d = { "rw-b1": -U.HOUR, "rw-b": -5 * U.MIN, "rw-f": 5 * U.MIN, "rw-f1": U.HOUR }[k];
    if (d) jump(t + d); else if (k === "rw-play") play(!playing); else if (k === "rw-speed") speed = +b.dataset.v; else if (k === "rw-range") { range = b.dataset.v; ixKey = ""; t = null; playing = false; } else if (k === "rw-skip") skip = !skip;
  } };
  const at = e => { const r = $("rwStrip").getBoundingClientRect(); jump(from + (e.clientX - r.left) / r.width * (to - from)); };
  $("console").addEventListener("pointerdown", e => { if (e.target.closest("#rwStrip")) { drag = true; at(e); e.preventDefault(); } });
  addEventListener("pointermove", e => { if (drag && $("rwStrip")) at(e); });
  addEventListener("pointerup", () => { drag = false; });
  document.addEventListener("keydown", e => {
    if (!cOpen || cTab !== "REWIND" || pendingSecret || ["INPUT", "TEXTAREA", "SELECT"].includes((document.activeElement || {}).tagName)) return;
    if (e.key === " ") play(!playing); else if (e.key === "ArrowLeft") jump(t - 5 * U.MIN); else if (e.key === "ArrowRight") jump(t + 5 * U.MIN); else return;
    e.preventDefault();
  });
  // "/rewind", "/rewind 14:30", "/rewind yesterday 02:00", "/rewind 3" (dagen terug)
  function parse(args) {
    let day = 0, m = null;
    for (const a of args.map(x => x.toLowerCase())) { if (/^(yesterday|gisteren)$/.test(a)) day = 1; else if (/^\d{1,2}[:.]\d\d$/.test(a)) m = a.split(/[:.]/).map(Number); else if (/^\d{1,2}$/.test(a)) day = +a; else return null; }
    const d = U.startOfDay(U.startOfDay(Date.now()) - day * U.DAY + (day ? 12 * U.HOUR : 0));
    return { ts: m ? d + m[0] * U.HOUR + m[1] * U.MIN : d + 8 * U.HOUR, day };
  }
  UI.commands["/rewind"] = async args => {
    const p = args.length ? parse(args) : null;
    if (args.length && !p) { print("USAGE: /rewind [yesterday | days ago] [14:30]", "warn"); return; }
    if (p && p.day > 14) { print("I CAN GO BACK 14 DAYS", "warn"); return; }
    if (p) range = p.day === 0 ? "24H" : p.day <= 2 ? "3D" : p.day <= 6 ? "7D" : "14D";
    ixKey = ""; t = null; openConsole("REWIND", currentRole()); load();
    if (p) { t = Math.max(from, Math.min(to, p.ts)); playing = true; }
    strip(); paint(); print(`REWIND // ${p ? `${N.day(t)} ${N.hm(t)}` : "PRESS PLAY"}`, "ok");
  };
  UI.rewind = { state: () => ({ t, playing, speed, range, from, to }), jump, play };
})();
