// THE MACHINE // ONDERZOEK (feature 128): ze zoekt zelf uit wat er aan de hand is en geeft pas daarna een nummer. /inquiries (geheim), /number N right|wrong.
// Van iedereen behalve ADMIN, ASSET en ANALOG INTERFACE bewaart ze bij elke aankomst een foto van dat moment, en daarna één per vijf minuten. Die foto's zijn het bewijs:
// versleuteld in IndexedDB, 14 dagen, langer als ze in een zaak zitten. Ze verzint niets: zonder echte foto telt een waarneming niet. Rekenwerk: core/inquiry.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, U = C.util, I = C.inquiry, S = UI.S, N = UI.north, E = N.E, KEY = "machine.inquiry", EVERY = 5 * U.MIN, ROUND = 10 * U.MIN, MAX = 4000, H = 160;
  if (simActive) return;                                                     // de nep-Machine onderzoekt niets en komt niet aan de echte foto's
  const st = I.sanitize(store.get(KEY, null)), b64 = C.crypt.b64; if (!st.key) { st.key = b64(crypto.getRandomValues(new Uint8Array(32))); st.kid = Date.now().toString(36); }
  const save = () => store.set(KEY, st), ck = t => String(t || "").replace(/^CAM_\d+_/, ""), who = c => /^t\d+$/.test(c) && !personById(c) ? `UNKNOWN ${c.toUpperCase()}` : personById(c) ? pName(personById(c)) : "FORGOTTEN";
  const type = c => (personById(c.who) || {}).type, weigh = c => I.weigh(st, c, type(c)), num = c => S.numbers.list.find(n => n.seq === c.seqNr);

  /* ---------- foto's ---------- */
  const db = (how, f) => new Promise((ok, no) => { const q = indexedDB.open("machine-inquiry", 1); q.onupgradeneeded = () => { q.result.createObjectStore("m", { keyPath: "id" }); q.result.createObjectStore("p"); }; q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction(["m", "p"], how), r = f(t.objectStore("m"), t.objectStore("p")); t.oncomplete = () => { d.close(); ok(r && r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }; });
  let meta = [], loaded = false, key = null; const aes = () => key = key || crypto.subtle.importKey("raw", C.crypt.unb64(st.key), "AES-GCM", false, ["encrypt", "decrypt"]);
  async function put(id, pid, cam, ts, img) { const iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(), new TextEncoder().encode(img)), m = { id, who: pid, cam: ck(cam), ts, iv, kid: st.kid }; await db("readwrite", (a, b) => { a.put(m); b.put(data, id); }); meta.push(m); }
  async function get(id) { const m = meta.find(x => x.id === id), d = m && await db("readonly", (a, b) => b.get(id)).catch(() => null); if (!d) return null; try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: m.iv }, await aes(), d)); } catch { return null; } }
  const near = (pid, cam, ts) => { let b = null; for (const m of meta) if (m.who === pid && (!cam || m.cam === ck(cam)) && Math.abs(m.ts - ts) <= EVERY + U.MIN && (!b || Math.abs(m.ts - ts) < Math.abs(b.ts - ts))) b = m; return b && b.id; };
  // weg: van vergeten mensen, ouder dan 14 dagen en niet in een zaak, of met een sleutel die er niet meer is. Niet als er iets op slot zit: dan hoort het bij de echte gegevens
  async function sweep() {
    if (UI.locker && UI.locker.get().box) return; meta = await db("readonly", a => a.getAll()) || []; loaded = true; const now = Date.now(), keep = I.photos(st, now), T = new Set(traces().map(t => "t" + t.nr)), sorted = meta.slice().sort((a, b) => b.ts - a.ts);
    const gone = sorted.filter((m, i) => m.kid !== st.kid || !(personById(m.who) || T.has(m.who)) || !keep.has(m.id) && (now - m.ts > I.IDLE || i >= MAX)); if (!gone.length) return;
    await db("readwrite", (a, b) => { for (const m of gone) { a.delete(m.id); b.delete(m.id); } }); const g = new Set(gone); meta = meta.filter(m => !g.has(m));
  }
  const traces = () => UI.trace ? UI.trace.state().list : [], tidy = () => sweep().catch(e => console.warn("inquiry", e.name)), cv = document.createElement("canvas"), lastPic = new Map(); let otherAt = 0;
  function crop(f, b) { const v = f.vid, m = b.width * .8, x = Math.max(0, b.x - m), y = Math.max(0, b.y - m), w = Math.min(v.videoWidth - x, b.width + 2 * m), h = Math.min(v.videoHeight - y, b.height + 2 * m); if (!(w > 8 && h > 8)) return null; cv.height = H; cv.width = Math.round(H * w / h); cv.getContext("2d").drawImage(v, x, y, w, h, 0, 0, cv.width, cv.height); return cv.toDataURL("image/jpeg", .7); }
  function watch() {
    if (!terminalReady || !loaded) return; const now = Date.now(); if ((deskFaces() || []).some(f => f.type !== "ADMIN")) otherAt = now;
    for (const f of feeds) {
      if (!f.vid || !f.vid.videoWidth) continue; const l = f === mainFeed ? faces.filter(x => !x.ghost).map(x => ({ p: x.person, s: x.subj, b: x.detection.box })) : f.hitsAt && now - f.hitsAt < 1500 ? (f.hits || []).map(x => ({ p: x.person, s: x.subj, b: x.box })) : [];
      for (const x of l) { const id = x.p ? C.threat.TRUSTED.has(x.p.type) ? null : x.p.id : x.s && x.s.trace ? "t" + x.s.trace : null; if (!id || !x.b) continue; const k = id + "|" + f.tag, was = lastPic.get(k); if (was && now - was < EVERY) continue; let img = null; try { img = crop(f, x.b); } catch {} if (!img) continue; lastPic.set(k, now); put("p" + now.toString(36) + Math.random().toString(36).slice(2, 6), id, f.tag, now, img).catch(() => lastPic.delete(k)); }
    }
  }
  setInterval(watch, 1000);

  /* ---------- de ronde ---------- */
  const related = (a, b) => { const l = links[[a, b].sort().join("|")]; return !!(l && l.rel); }; let at = 0, due = 0, busyNow = false;
  const world = now => ({ now, people, sightings, events: S.events, witness: UI.witness ? UI.witness.list() : [], traces: traces(), up: S.up, related, photo: near });
  async function run() {
    if (busyNow || !loaded || !terminalReady) return; busyNow = true; at = Date.now(); due = 0;
    try {
      for (const r of UI.witness ? UI.witness.list() : []) { const w = r.who.find(w => w.pid), id = "w:" + r.id; if (w && r.shots.length && at - r.s < I.IDLE && !meta.some(m => m.id === id)) await put(id, w.pid, "DESK", r.s, r.shots[r.shots.length >> 1]); }     // foto's van de stille ooggetuige
      for (const c of I.open(st)) { const n = num(c); if (c.seqNr && (!n || n.status !== "ACTIVE")) I.end(c, at, "NUMBER CLOSED"); }
      const r = I.step(st, world(at)); for (const { c, w } of r.ready) conclude(c, w); for (const c of r.closed) { const n = num(c); if (n && n.status === "ACTIVE" && c.how !== "GONE") C.numbers.close(S.numbers, n.seq, "THE MACHINE", c.how, at); } save();
    } finally { busyNow = false; }
  }
  function conclude(c, w) {
    if (st.mode === "separate") { c.ready = c.ready || Date.now(); return; }
    // zit er een ander aan het bureau, dan wacht ze: die hoeft niet te zien dat er een nummer komt
    const l = deskFaces() || []; if (l.some(f => f.type !== "ADMIN") || !l.length && Date.now() - otherAt < U.MIN) { due = Date.now() + 10000; return; }
    // een vreemde heeft geen nummer: dan komt het nummer van wie er gevaar loopt
    const known = !!personById(c.who), ad = people.find(p => p.type === "ADMIN"), pid = known ? c.who : w.top.h === "STALK" ? w.target : ad && ad.id; if (!pid || !personById(pid)) return;
    const tgt = w.top.h === "STALK" && personById(w.target), n = C.numbers.issue(S.numbers, { pid, role: known ? "PERPETRATOR" : "VICTIM", list: w.top.h === "PC" || tgt && C.threat.TRUSTED.has(tgt.type) ? "RELEVANT" : "IRRELEVANT", sure: Math.round(w.sure * 100), inq: c.nr, now: Date.now() });
    c.seqNr = n.seq; UI.markDirty("numbers"); UI.persist(); UI.emit("NUMBER", 3, `NEW NUMBER // ${n.ssn}`, { pid, nr: n.seq, kind: "ISSUED" });
  }
  // zonder onderzoek alleen een nummer als er nu echt een wapen is; sabotage geeft zelf al alarm (ui/tamper.js)
  UI.mayIssue = pid => st.mode !== "after" || ((memory[pid] || {}).weapons || []).some(w => w.level === "THREAT" && Date.now() - w.ts < U.DAY);
  UI.listeners.push(e => { if ((e.cat === "ANOMALY" || e.cat === "ACCESS") && !due) due = Date.now() + 20000; });
  setTimeout(() => sweep().then(run).catch(e => { loaded = true; console.warn("inquiry", e.name); }), 4000); UI.hourly.push(tidy);
  setInterval(() => { if (due && Date.now() > due || Date.now() - at > ROUND) run(); }, 3000);

  /* ---------- één vraag per zaak ---------- */
  let askAt = 0;
  const ask = (c, w) => { const q = I.question(c, w), n = who(c.who), x = c.obs.filter(x => I.SIGNAL.has(x.kind)).pop(); return q && { TOGETHER: [`DO ${n} AND ${who(w.target)} BELONG TOGETHER?`, "THEY KEEP TURNING UP RIGHT AFTER EACH OTHER"], PC: [`MAY ${n} USE YOUR PC WHEN YOU ARE AWAY?`, "I SAW THEM THERE WITHOUT YOU"], EXPECTED: [personById(c.who) ? `IS ${n} EXPECTED HERE ON ${["SUNDAYS", "MONDAYS", "TUESDAYS", "WEDNESDAYS", "THURSDAYS", "FRIDAYS", "SATURDAYS"][new Date(x.ts).getDay()]} AROUND ${N.hm(x.ts)}?` : "DO YOU KNOW THIS PERSON?", `${I.WORD[x.kind]} // ${N.day(x.ts)} ${N.hm(x.ts)}`] }[q]; };
  const reply = (c, yes) => { if (c.closed || !I.question(c, weigh(c))) return; I.answer(c, yes, Date.now()); save(); run(); };
  setInterval(async () => {
    const now = Date.now(); if (now < askAt || !loaded || !terminalReady || busy || pendingSecret || N.open || cOpen || UI.card.state() || mode === "STANDBY" || UI.focus && UI.focus.busy() || !N.adminAlone()) return;
    const c = I.open(st).filter(c => !(now - c.asked < U.DAY)).map(c => [c, weigh(c)]).filter(([c, w]) => I.question(c, w)).sort((a, b) => b[1].sure - a[1].sure)[0]; if (!c) return;
    const [q, sub] = ask(...c), x = c[0].obs.filter(x => x.ph).pop(); askAt = now + U.HOUR; c[0].asked = now; save(); const photo = x && await get(x.ph); if (!N.adminAlone()) { askAt = 0; delete c[0].asked; return; }
    // liep je weg voor je antwoordde, dan vraagt ze het opnieuw als je terug bent
    UI.card.push({ title: "I HAVE A QUESTION", name: q, sub, photo, ms: 45000, yesText: "YES", noText: "NO", yes: () => reply(c[0], true), no: () => reply(c[0], false), gone: () => { askAt = 0; delete c[0].asked; save(); } });
  }, 5000);

  /* ---------- /inquiries ---------- */
  const HOW = { RIGHT: "I WAS RIGHT", WRONG: "I WAS WRONG", EXPLAINED: "NOTHING WRONG", QUIET: "NOTHING HAPPENED FOR 14 DAYS", GONE: "PERSON FORGOTTEN", STOPPED: "YOU STOPPED IT", "NUMBER CLOSED": "NUMBER CLOSED" }, MODE = { after: "ONLY AFTER AN INQUIRY", both: "DIRECT AND AFTER AN INQUIRY", separate: "DIRECT ONLY" };
  const worn = (pid, x) => { const a = UI.recall && UI.recall.at(pid, x.cam, x.ts), t = a && [a.wears, a.carries && "carries " + a.carries].filter(Boolean).join(", "); return t ? `<br>${E(t.toUpperCase())}` : ""; };      // wat Gemma op dat moment zag (feature 129)
  const times = l => { const n = {}; for (const x of l) n[x.kind] = (n[x.kind] || 0) + 1; return k => `${I.WORD[k]}${n[k] > 1 ? ` ${n[k]}x` : ""}`; };
  function next(c, w) {
    if (c.closed) return ""; const l = []; if (c.pred) l.push(`IF THIS IS A PATTERN, ${who(c.who)} COMES BACK ${N.day(c.pred.at)} AROUND ${N.hm(c.pred.at)} (${N.cam(c.pred.cam) || "ANY CAMERA"}). I WILL BE WATCHING.`);
    if (c.seqNr) l.push("YOU HAVE THE NUMBER. TELL ME IF I WAS RIGHT."); else if (w.days < I.MIN_DAYS) l.push("ALL MY EVIDENCE IS FROM ONE DAY. I NEED A SECOND DAY BEFORE I GIVE A NUMBER."); else if (w.sure < I.SURE) l.push(`I GIVE A NUMBER AT ${I.SURE * 100}%.`); else l.push("I AM SURE ENOUGH.");
    if (!c.pred && !c.seqNr) l.push(`WITHOUT NEW EVIDENCE I CLOSE THIS ${N.day(c.last + I.IDLE)}.`); return l.join(" ");
  }
  function show(nr) {
    let sel = +nr || 0, html = ""; const m = N.modal("INQUIRIES // WHAT I AM WORKING ON", `<div class="iq"><div class="iqL"></div><div class="iqR"></div></div>`, { keep: N.nobodyElse, leave: true }), L = m.el.querySelector(".iqL"), R = m.el.querySelector(".iqR");
    const sorted = () => st.list.slice().sort((a, b) => !!a.closed - !!b.closed || (a.closed ? b.closed - a.closed : b.sure - a.sure));
    function draw() {
      const l = sorted(), c = I.find(st, sel) || l[0], d = st.done || [0, 0], k = I.learned(st); if (c) sel = c.nr;
      const left = `${l.map(x => `<button data-a="sel" data-nr="${x.nr}" class="${x === c ? "on" : ""}${x.closed ? " old" : ""}"><b>${E(who(x.who))}</b><span>${x.closed ? HOW[x.how] || x.how : N.pc(x.sure) + " SURE"}</span></button>`).join("") || `<div class="ax">NO INQUIRIES.</div>`}
        <div class="ax iqS">${meta.length} PHOTOS KEPT AS POSSIBLE EVIDENCE<br>LAST LOOK ${at ? N.hm(at) : "--"}${d[0] + d[1] ? `<br>RIGHT ${d[0]} OF ${d[0] + d[1]} TIMES` : ""}${k.length ? `<br>LEARNED FROM YOU:${k.map(x => `<br>${I.WORD[x.kind]} COUNTS ${x.w > 1 ? "MORE" : "LESS"} (${Math.round(x.w * 100)}%)`).join("")}` : ""}<br>STRANGERS: ${store.get("machine.traceon", false) === true ? "ON" : "OFF (/trace on)"}</div><div class="ax">NUMBERS</div><button data-a="mode" class="md">${MODE[st.mode]}</button>`;
      let right = `<div class="big">NOTHING STANDS OUT.</div><div class="ax">WHEN SOMEONE COMES AT ODD HOURS, FOLLOWS SOMEONE, OR SITS AT YOUR PC WITHOUT YOU, I START LOOKING INTO IT. ONLY WHAT A CAMERA REALLY SAW COUNTS, WITH A PHOTO OF THAT MOMENT.</div>`;
      if (c) {
        const w = weigh(c), t = times(c.obs), T = w.target ? who(w.target) : "", n = num(c), q = !c.closed && ask(c, w), top = w.list.slice(0, 4); if (!top.some(x => !x.bad)) top[3] = w.list.find(x => !x.bad); const pics = c.obs.filter(x => x.ph).slice(-24).reverse(), rest = [...new Set(c.obs.filter(x => !x.ph).map(x => x.kind))].map(t);
        right = `<div class="iqH"><b>${N.pc(w.sure)}</b><span>${w.sure >= .8 ? "SURE THAT SOMETHING IS WRONG" : w.sure >= .4 ? "SUSPICION. NOT ENOUGH YET." : "PROBABLY NOTHING"}<br>${E(who(c.who))} // SINCE ${N.day(c.opened)} ${N.hm(c.opened)}${n ? ` // NUMBER ${E(n.ssn)}` : ""}${c.closed ? ` // CLOSED: ${HOW[c.how] || c.how}` : ""}</span></div>
          <div class="pnT">WHAT IT COULD BE</div>${top.map(x => `<div class="iqX${x.bad ? " bad" : ""}"><div><span>${E(I.say(x.h, who(c.who), T))}</span><em>${N.pc(x.p)}</em></div><i><u style="width:${Math.max(.5, x.p * 100)}%"></u></i>${x.pro.length ? `<p>FITS: ${x.pro.map(t).join(", ")}</p>` : ""}${x.con.length ? `<p>DOES NOT FIT: ${x.con.map(t).join(", ")}</p>` : ""}</div>`).join("")}
          <div class="pnT">WHAT I SAW // ${pics.length} ${pics.length === 1 ? "PHOTO" : "PHOTOS"}, ${w.days} ${w.days === 1 ? "DAY" : "DAYS"}</div><div class="iqP">${pics.map(x => `<figure><img data-ph="${E(x.ph)}" alt=""><figcaption>${N.day(x.ts)} ${N.hm(x.ts)} // ${E(N.cam(x.cam))}<br>${x.kind === "FOLLOW" ? `${x.lag} S BEHIND ${E(who(x.of))}` : I.WORD[x.kind]}${worn(c.who, x)}</figcaption></figure>`).join("")}</div>${rest.length ? `<div class="ax">ALSO: ${rest.join(", ")}</div>` : ""}${UI.recall ? UI.recall.repeats(c.who).slice(0, 3).map(r => `<div class="iqN">HAD A ${E(r.word)} WITH THEM ON ${r.days} DAYS. I DO NOT COUNT THAT AS PROOF.</div>`).join("") : ""}
          ${c.closed ? "" : `<div class="pnT">WHAT I DO NEXT</div><div class="iqN">${E(next(c, w))}</div>`}${q ? `<div class="iqN">${E(q[0])}</div><div class="rowb"><button data-a="yes">YES</button><button data-a="no">NO</button></div>` : ""}<div class="rowb">${c.seqNr && !/^(RIGHT|WRONG)$/.test(c.how) ? `<button data-a="right">YOU WERE RIGHT</button><button data-a="wrong">YOU WERE WRONG</button>` : ""}${c.closed ? "" : `<button data-a="stop">STOP THIS INQUIRY</button>`}</div>`;
      }
      if (html === left + right) return; html = left + right; const y = L.scrollTop; L.innerHTML = left; R.innerHTML = right; L.scrollTop = y;
      for (const i of R.querySelectorAll("img[data-ph]")) get(i.dataset.ph).then(s => { if (s) i.src = s; else i.replaceWith(Object.assign(document.createElement("div"), { className: "no", textContent: "PHOTO NOT ON THIS PC" })); });
    }
    m.act = (a, b) => {
      const c = I.find(st, sel); if (a === "sel") sel = +b.dataset.nr; else if (a === "mode") { st.mode = I.MODES[(I.MODES.indexOf(st.mode) + 1) % I.MODES.length]; save(); }
      else if (c && (a === "yes" || a === "no")) reply(c, a === "yes"); else if (c && (a === "right" || a === "wrong")) judge(c, a === "right"); else if (c && a === "stop") { const n = num(c); I.end(c, Date.now(), "STOPPED"); if (n) UI.closeNumber(n, "ADMIN", "INQUIRY STOPPED"); save(); } draw();
    };
    draw(); const iv = setInterval(() => m.open() ? draw() : clearInterval(iv), 2000);
  }
  function judge(c, right) { if (!I.verdict(st, c, right, Date.now())) return false; const n = num(c); if (n && n.status === "ACTIVE") UI.closeNumber(n, "ADMIN", right ? "CONFIRMED" : "FALSE ALARM"); save(); return true; }
  N.spy("/inquiries", "what I am looking into on my own, with the evidence", async args => { const a = (args[0] || "").toLowerCase(); if (a === "numbers" && I.MODES.includes((args[1] || "").toLowerCase())) { st.mode = args[1].toLowerCase(); save(); print(`NUMBERS // ${MODE[st.mode]}`, "ok"); return; } if (/^\d+$/.test(a) && !I.find(st, a)) { print(`NO INQUIRY ${a}`, "err"); return; } await run(); show(a); });
  UI.inquiry = { state: () => st, run, sweep, judge: (n, right) => { const c = I.find(st, n.inq); return c && judge(c, right); }, show: n => { if (N.trusted()) show(n.inq); return N.trusted(); }, photos: () => meta, get, put };
})();
