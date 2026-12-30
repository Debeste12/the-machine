// THE MACHINE // BOARD (feature 60): het bewijsbord. Rekenwerk en verklaringen: core/board.js.
// Kaartjes zijn te verslepen (blijft bewaard per persoon), klikken op een persoon zet die in het midden, en je kunt briefjes prikken.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, B = C.board, S = UI.S, N = UI.north, E = N.E, KEY = "machine.board";
  let db = store.get(KEY, null); if (!db || typeof db !== "object" || !db.pos) db = { pos: {}, notes: {}, seq: 0 };
  let pid = null, draft = "", drag = null, held = "";
  const save = () => { for (const k of ["pos", "notes"]) for (const id of Object.keys(db[k])) if (!personById(id)) delete db[k][id]; store.set(KEY, db); };
  function pick() {
    const ok = cPeople(), by = UI.assess().byId;
    if (pid && ok.some(p => p.id === pid)) return pid;
    const n = C.numbers.active(S.numbers).find(n => ok.some(p => p.id === n.pid));
    const top = ok.slice().sort((a, b) => Math.max(by[b.id].score, by[b.id].risk) - Math.max(by[a.id].score, by[a.id].risk))[0];
    return pid = n ? n.pid : top ? top.id : null;
  }
  function data() {
    const ok = cPeople(), ids = new Set(ok.map(p => p.id));
    return { pid, now: Date.now(), people: ok, links, cases: cases.filter(c => mayViewCase(cRole, c)), memory, sightings, events: S.events.filter(e => UI.visible(e, cRole)), byId: UI.assess().byId, tails: UI.tailsFor ? UI.tailsFor(cRole) : [],
             notes: db.notes[pid] || [] };
  }
  const KIND = { PERSON: "SUBJECT", CASE: "CASE", WEAPON: "WEAPON", CAMERA: "LOCATION", SIGNAL: "SIGNAL", NOTE: "NOTE" };
  function threads(b, pos, w, h) {
    const n = {};                                        // twee draden tussen dezelfde kaartjes: elk een eigen boog
    return b.edges.map(e => {
      const a = pos[e.a], z = pos[e.b], x1 = a.x * w, y1 = a.y * h, x2 = z.x * w, y2 = z.y * h, k = [e.a, e.b].sort().join(), side = (n[k] = (n[k] || 0) + 1) % 2 ? 1 : -1, sag = side * Math.min(26, Math.hypot(x2 - x1, y2 - y1) * .07), mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
      return `<path class="${e.hot ? "hot" : ""}" stroke-width="${(e.w * .9).toFixed(1)}" d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${(my + sag).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>${e.label ? `<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle">${E(e.label)}</text>` : ""}`;
    }).join("");
  }
  let cur = null;                                        // { b, pos, w, h } van wat er nu staat
  function html(W) {
    if (drag) return held;                               // tijdens het slepen niets opnieuw opbouwen
    if (!pick()) return `<div class="empty">NO REGISTERED SUBJECTS</div>`;
    const o = data(), b = B.build(o), w = Math.max(420, W - (W > 800 ? 302 : 0)), h = Math.max(560, Math.min(720, Math.round(w * .98))), pos = B.layout(b.nodes, db.pos[pid]), th = B.theories(o);
    cur = { b, pos, w, h };
    const cards = b.nodes.map(n => {
      const p = pos[n.id], m = n.pid && memory[n.pid], r = n.center ? 0 : (C.util.hash32(n.id) % 50) / 10 - 2.5;
      return `<div class="cd ${n.kind}${n.hot ? " hot" : ""}${n.center ? " center" : ""}" data-node="${E(n.id)}" style="left:${(p.x * 100).toFixed(2)}%;top:${(p.y * 100).toFixed(2)}%;--r:${r}deg"${n.pid ? ` title="CLICK = PUT IN THE MIDDLE"` : ""}>
        ${m && m.photo ? `<img src="${m.photo}" alt="" draggable="false">` : ""}<div class="k">${KIND[n.kind]}</div><div class="tt">${E(n.title)}</div>${n.sub ? `<div class="sb">${E(n.sub)}</div>` : ""}${n.ts ? `<div class="sb">${N.day(n.ts)} ${N.hm(n.ts)}</div>` : ""}${n.kind === "NOTE" ? `<button data-ui="bd-unpin" data-v="${E(n.id.slice(2))}">REMOVE</button>` : ""}</div>`; }).join("");
    const me = personById(pid);
    return held = `<div class="bar2">SUBJECT <select data-keep="1" id="bdWho">${cPeople().map(p => `<option value="${p.id}"${p.id === pid ? " selected" : ""}>${E(pName(p))}</option>`).join("")}</select>
        <button data-ui="bd-tidy">TIDY UP</button> <button data-ui="bd-file">FILE</button> <span class="ax">DRAG CARDS // CLICK A FACE TO FOLLOW THE THREAD</span></div>
      <div id="cBoard"><div class="cork" id="bdCork" style="height:${h}px"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${threads(b, pos, w, h)}</svg>${cards}</div>
      <div class="side"><div class="hd"><span>THEORIES</span><span>SUPPORT</span></div>${th.map(t => `<div class="th"><div style="display:flex;justify-content:space-between;gap:8px"><span>${E(t.text)}</span><span>${Math.round(t.v * 100)}%</span></div><div class="tbar"><i style="width:${Math.round(t.v * 100)}%;background:${/NOTHING/.test(t.text) ? "var(--green)" : t.v >= .5 ? "var(--red)" : "var(--yellow)"}"></i></div>
        <ul>${t.for.map(x => `<li>${E(x)}</li>`).join("")}${t.against.map(x => `<li class="no">BUT: ${E(x)}</li>`).join("")}</ul>${t.next ? `<div class="nx">NEXT: ${E(t.next)}</div>` : ""}</div>`).join("")}
        <div class="ax" style="margin:8px 0">A THEORY IS NOT A FACT. THE BAR SHOWS HOW MUCH SPEAKS FOR IT.</div><div class="hd"><span>PIN A NOTE</span></div><input id="bdNote" data-keep="1" maxlength="90" placeholder="type and press Enter" value="${E(draft)}" spellcheck="false"></div></div>`;
  }
  UI.pages.BOARD = { html, click(b) {
    const k = b.dataset.ui, v = b.dataset.v;
    if (k === "bd-tidy") { delete db.pos[pid]; save(); } else if (k === "bd-unpin") { db.notes[pid] = (db.notes[pid] || []).filter(n => String(n.id) !== v); save(); } else if (k === "bd-file") { openDossier(personById(pid)); }
  } };
  const con = $("console");
  con.addEventListener("change", e => { if (e.target.id === "bdWho") { pid = e.target.value; e.target.blur(); renderConsole(true); } });
  con.addEventListener("input", e => { if (e.target.id === "bdNote") draft = e.target.value; });
  con.addEventListener("keydown", e => {
    if (e.target.id !== "bdNote" || e.key !== "Enter" || !draft.trim()) return;
    (db.notes[pid] = db.notes[pid] || []).push({ id: ++db.seq, text: draft.trim() }); if (db.notes[pid].length > 6) db.notes[pid].shift();
    draft = ""; save(); renderConsole(false);
  });
  /* ---------- slepen ---------- */
  con.addEventListener("pointerdown", e => {
    const c = e.target.closest("#bdCork .cd"); if (!c || e.target.closest("button") || !cur) return;
    drag = { el: c, id: c.dataset.node, x: e.clientX, y: e.clientY, moved: false }; e.preventDefault();
  });
  addEventListener("pointermove", e => {
    if (!drag || !$("bdCork")) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    drag.moved = true;
    const r = $("bdCork").getBoundingClientRect(), p = { x: C.util.clamp((e.clientX - r.left) / r.width, .06, .94), y: C.util.clamp((e.clientY - r.top) / r.height, .08, .92) };
    cur.pos[drag.id] = p; drag.el.style.left = p.x * 100 + "%"; drag.el.style.top = p.y * 100 + "%";
    $("bdCork").querySelector("svg").innerHTML = threads(cur.b, cur.pos, cur.w, cur.h);
  });
  addEventListener("pointerup", () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) { (db.pos[pid] = db.pos[pid] || {})[d.id] = cur.pos[d.id]; save(); }
    else if (d.id.startsWith("p:") && d.id.slice(2) !== pid) { pid = d.id.slice(2); renderConsole(true); return; }
    renderConsole(false);
  });
  UI.commands["/board"] = async args => {
    if (args.length) { const { p } = resolvePerson(args); if (!p) { print(L().changeNone, "err"); return; } if (!mayViewFile(currentRole(), p)) { print(L().dossierDenied(currentRole(), p.type), "err"); return; } pid = p.id; }
    openConsole("BOARD", currentRole()); print(`EVIDENCE BOARD // ${pid && personById(pid) ? pName(personById(pid)) : "EMPTY"}`, "ok");
  };
  UI.board = { data: () => { pick(); return data(); }, db: () => db, pid: () => pid };
})();
