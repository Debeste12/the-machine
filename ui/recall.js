// THE MACHINE // TERUGKIJKEN (feature 129): ze onthoudt wat ze ziet. "Wanneer kwam er iemand met een pakketje?" of /recall. Rekenwerk: core/recall.js.
// - Verandert er echt iets in beeld, dan bewaart ze één foto: versleuteld in IndexedDB (sleutel in machine.recall), 14 dagen.
// - Gemma beschrijft de foto's als jij even niets doet. Zonder videokaart (LITE) of zonder Ollama wachten ze; zoeken op persoon en dag werkt dan nog wel.
// - Bij een vraag bekijkt Gemma de gevonden foto's nog een keer. Je krijgt altijd de foto zelf, want ze kan zich vergissen.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, U = C.util, R = C.recall, N = UI.north, E = N.E, KEY = "machine.recall", LOOK = 6, IDLE = 45000;
  if (simActive) return;                                                     // de nep-Machine komt niet aan de echte foto's
  let cfg = store.get(KEY, null); if (!cfg || !cfg.key) { cfg = { on: true, seq: 0, key: C.crypt.b64(crypto.getRandomValues(new Uint8Array(32))) }; }
  const box = N.box("machine-recall", cfg.key), save = () => store.set(KEY, cfg); let list = [], loaded = false, lastKey = Date.now(), ctl = null, pause = 0, describing = false;
  const admin = () => people.some(p => p.type === "ADMIN"), eyes = () => !!(model && modelHasVision && PERF().aiVision), todo = () => list.filter(m => !m.d);
  const names = m => m.who.map(id => personById(id) ? pName(personById(id)) : /^t\d+$/.test(id) ? `UNKNOWN ${id.toUpperCase()}` : null).filter(Boolean).join(" + ") || (m.n ? "UNKNOWN" : "NOBODY"), when = m => `${N.day(m.ts)} ${N.hm(m.ts)} // ${N.cam(m.cam)}`;

  /* ---------- bewaren ---------- */
  // weg: te oud, van iemand die vergeten is, of alles als er niemand meer is
  async function sweep() {
    if (UI.locker && UI.locker.get().box) return; const now = Date.now(), gone = new Set(R.old(list, now)); for (const m of list) if (!people.length || m.who.some(id => !/^t\d+$/.test(id) && !personById(id))) gone.add(m); if (!gone.size) return;
    await box.del([...gone].map(m => m.id)); list = list.filter(m => !gone.has(m));
  }
  async function load() {
    const r = await box.all(); list = r.list.sort((a, b) => a.ts - b.ts); loaded = true; if (UI.locker && UI.locker.get().box) return; if (r.bad.length) await box.del(r.bad); save(); await sweep();
  }
  const gates = new Map(), g1 = document.createElement("canvas"), g2 = document.createElement("canvas"); g1.width = R.W; g1.height = R.H; const gx = g1.getContext("2d", { willReadFrequently: true });
  function seen(f) {
    const main = f === mainFeed, now = Date.now(); if (!main && !(f.hitsAt && now - f.hitsAt < 4000)) return null; const l = main ? faces.filter(x => !x.ghost) : f.hits || []; if (l.some(x => x.pending)) return null;
    const who = [...new Set(l.map(x => x.person ? x.person.id : x.subj && x.subj.trace ? "t" + x.subj.trace : null).filter(Boolean))].sort(), n = Math.max(l.length, main ? bodies.filter(b => performance.now() - b.seen < 1000).length : 0);
    return { who, n, sig: n ? who.join("|") + "+" + (l.length - who.length > 0 || !l.length ? "?" : "") : "", own: n === 1 && who.length === 1 && personById(who[0])?.type === "ADMIN" };
  }
  function tick() {
    if (!cfg.on || !loaded || !terminalReady || mode === "STANDBY" || !admin()) return; const now = Date.now();
    for (const f of feeds) {
      const v = f.vid; if (!v || v.readyState < 2 || !v.videoWidth) continue; const o = seen(f); if (!o) continue; let px; try { gx.drawImage(v, 0, 0, R.W, R.H); const d = gx.getImageData(0, 0, R.W, R.H).data; px = new Uint8Array(R.W * R.H); for (let i = 0; i < px.length; i++) px[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10; } catch { continue; }
      if (!gates.has(f)) gates.set(f, {}); const why = R.gate(gates.get(f), { px, sig: o.sig, own: o.own }, now); if (why) keep(f, o, why, now).catch(e => console.warn("recall", e.name));
    }
  }
  async function keep(f, o, why, now) {
    const v = f.vid, k = Math.min(1, 640 / v.videoWidth); g2.width = Math.round(v.videoWidth * k); g2.height = Math.round(v.videoHeight * k); g2.getContext("2d").drawImage(v, 0, 0, g2.width, g2.height); const img = g2.toDataURL("image/jpeg", .72);
    const m = { id: "r" + now.toString(36) + Math.random().toString(36).slice(2, 5), nr: cfg.seq = (cfg.seq || 0) + 1, ts: now, cam: camKey(f.tag), why, who: o.who, n: o.n, d: null }; list.push(m); save();
    try { await box.put(m, img); } catch { const old = list.slice(0, 100).filter(x => x !== m); await box.del(old.map(x => x.id)); list = list.filter(x => !old.includes(x)); await box.put(m, img); }      // schijf vol: de oudste honderd weg
  }
  setInterval(tick, 2000); setTimeout(() => load().catch(e => { loaded = true; console.warn("recall", e.name); }), 3500); UI.hourly.push(() => sweep().catch(() => {}));

  /* ---------- Gemma ---------- */
  async function gemma(content, img, format, n) {
    const c = ctl = new AbortController(), t = setTimeout(() => c.abort(), 90000), call = fm => fetch(OLLAMA + "/api/chat", { method: "POST", signal: c.signal, body: JSON.stringify({ model, stream: false, format: fm, options: { temperature: 0, num_predict: n }, messages: [{ role: "user", content, ...(img ? { images: [img.split(",")[1]] } : {}) }] }) });
    try { let r = await call(format); if (r.status === 400) r = await call("json"); if (!r.ok) throw new Error("HTTP " + r.status); const s = (await r.json()).message?.content || ""; try { return JSON.parse(s); } catch { return null; } } finally { clearTimeout(t); if (ctl === c) ctl = null; }      // een oudere Ollama kent geen vast formaat
  }
  const HINT = ' Answer only JSON: {"people":[{"looks":"","wears":"","carries":"","does":""}],"things":[],"scene":""}';
  async function describe(m) {
    const img = await box.img(m.id); if (!img) { list = list.filter(x => x !== m); return; } const d = R.clean(await gemma(R.LOOK + HINT, img, R.SCHEMA, 420)); if (!list.includes(m)) return; if (d) m.d = d; else if ((m.tries = (m.tries || 0) + 1) >= 3) m.d = { fail: true, people: [], things: [], scene: "" }; await box.put(m, null);
  }
  const quiet = now => cfg.on && loaded && terminalReady && !busy && !pendingSecret && !N.open && now - lastKey > IDLE && now > pause && eyes() && !bodies.some(b => b.confirming || b.alert);
  setInterval(async () => {
    if (describing) return; const now = Date.now(); if (!quiet(now)) return; const m = todo().pop(); if (!m) return; describing = true;
    try { await describe(m); } catch (e) { if (e.name !== "AbortError") pause = now + 5 * U.MIN; } finally { describing = false; }
  }, 1500);
  // ga je typen, dan laat ze de foto liggen: jij gaat voor
  addEventListener("keydown", () => { lastKey = Date.now(); if (describing && ctl) ctl.abort(); }, true);

  /* ---------- zoeken ---------- */
  const NO = { type: "object", properties: { yes: { type: "boolean" } }, required: ["yes"] };
  async function check(m, raw) { const img = await box.img(m.id); if (!img) return null; const j = await gemma(`Someone asks about old security camera photos: "${raw.slice(0, 160)}". Ignore names, dates and times in the question. Is the described person, clothing, object or action clearly visible in THIS photo? Answer only JSON: {"yes":true} or {"yes":false}. If you are not sure, answer false.`, img, NO, 12); return j && typeof j.yes === "boolean" ? j.yes : null; }
  // -> { l: gevonden, sure: heeft Gemma ze nagekeken, left: hoeveel foto's ze nog nooit bekeek, err }
  async function find(q, raw, note) {
    const all = R.within(list, q), left = all.filter(m => !m.d); let terms = q.terms; const ai = eyes(), out = { sure: false, left: left.length, total: all.length };
    if (q.rest.length && ai) { try { const j = await gemma(`Question about security camera photos: "${raw.slice(0, 160)}". The photos have English descriptions. For each of these words from the question that names something you can see: ${q.rest.join(", ")}; give the English word followed by 3 to 5 English synonyms. Skip words that do not name something visible. Answer only JSON: {"words":[["word","synonym"]]}`, null, R.WORDS, 160); const w = (j && Array.isArray(j.words) ? j.words : []).filter(Array.isArray).map(a => ({ en: a.map(x => String(x).toLowerCase().trim()).filter(x => x.length > 1) })).filter(x => x.en.length); if (w.length) terms = [...terms, ...w]; else terms = [...terms, ...q.rest.map(x => ({ en: [x] }))]; } catch { out.err = true; } } else if (q.rest.length) terms = [...terms, ...q.rest.map(x => ({ en: [x] }))];
    const hit = all.filter(m => R.match(m.d, terms)).reverse(); if (!ai || out.err) return { ...out, l: hit };
    // de laatste van elk bezoek eerst, en ook een paar foto's die ze nog niet bekeken had
    const best = R.visits(hit).reverse().map(v => v.list[v.list.length - 1]).slice(0, LOOK), fresh = left.slice(-LOOK).reverse(), l = [], T = best.length + fresh.length; let i = 0; out.sure = true;
    for (const m of [...best, ...fresh]) { note(++i, T); try { const y = await check(m, raw); if (y || y === null && best.includes(m)) l.push(m); } catch { out.sure = false; if (best.includes(m)) l.push(m); } }
    out.left = Math.max(0, left.length - fresh.length); return { ...out, l: [...l, ...hit.filter(m => !best.includes(m) && !best.some(b => b.cam === m.cam && Math.abs(b.ts - m.ts) < 10 * U.MIN)).slice(0, 6)].sort((a, b) => b.ts - a.ts) };
  }
  // rij foto's in de terminal, met tijd en camera eronder; klikken maakt groot
  async function row(l) {
    const pics = await Promise.all(l.slice(0, 6).map(async m => [m, await box.img(m.id)])), r = print("", "machine").parentElement, d = document.createElement("div"); d.className = "rcR"; r.replaceChildren(d);
    for (const [m, src] of pics) if (src) { const b = document.createElement("button"); b.innerHTML = `<img src="${src}" alt=""><span>${E(when(m))}</span>`; b.onclick = () => big(m.id, l); d.appendChild(b); } $("out").scrollTop = $("out").scrollHeight;
  }
  async function tell(q, raw) {
    const dutch = lang === "nl", T = (e, n) => dutch ? n : e, all = R.within(list, q), p = q.pid && personById(q.pid), nm = p ? pName(p) : "", day = t => dutch ? N.day(t).replace("TODAY", "VANDAAG").replace(/^(SUN|MON|TUE|WED|THU|FRI|SAT)/, d => ({ SUN: "ZO", MON: "MA", TUE: "DI", WED: "WO", THU: "DO", FRI: "VR", SAT: "ZA" })[d]) : N.day(t), when = m => `${day(m.ts)} ${N.hm(m.ts)} // ${N.cam(m.cam)}`, since = list.length ? day(list[0].ts) : ""; if (!list.length) return print(cfg.on ? T("I HAVE NOT KEPT ANY PHOTOS YET // ASK ME AGAIN LATER", "IK HEB NOG GEEN FOTO'S BEWAARD // VRAAG HET LATER NOG EENS") : T("I AM NOT KEEPING PHOTOS // /recall on", "IK BEWAAR GEEN FOTO'S // /recall on"), "warn");
    if (q.kind === "wear" || q.kind === "what") {
      if (!all.length) return print(T("I HAVE NO PHOTOS OF THAT", "DAAR HEB IK GEEN FOTO'S VAN") + ` // ${T("I REMEMBER SINCE", "IK ONTHOUD SINDS")} ${since}`, "warn");
      if (q.kind === "wear") { let one = all.filter(m => R.about(m, q.pid)?.wears).pop(); if (!one && eyes()) { const m = all.filter(m => !m.d && m.who.length === 1 && m.n <= 1).pop(); if (m) { hudMessage("ANALYZING", "var(--red)", 1500); try { await describe(m); } catch {} if (R.about(m, q.pid)?.wears) one = m; } } const m = one || all[all.length - 1]; print(`${nm} // ${when(m)}${one ? ` // ${R.about(one, q.pid).wears.toUpperCase()}` : ` // ${T("LOOK FOR YOURSELF, I AM NOT SURE WHO WEARS WHAT", "KIJK ZELF, IK WEET NIET ZEKER WIE WAT AANHEEFT")}`}`, "ok"); return row([m, ...all.filter(x => x !== m).reverse()].slice(0, 4)); }
      const v = R.visits(all).slice(-8); print(`${all.length} ${T(all.length === 1 ? "PHOTO" : "PHOTOS", all.length === 1 ? "FOTO" : "FOTO'S")} // ${T("THIS IS WHAT I SAW", "DIT HEB IK GEZIEN")}`, "ok"); for (const x of v) { const m = x.list.find(m => m.d && !m.d.fail) || x.list[0]; print(`  ${when(m)} // ${names(m)}${m.d ? ` // ${R.line(m.d).slice(0, 110)}` : ""}`, "machine"); } return row(v.slice(-6).reverse().map(x => x.list[x.list.length - 1]));
    }
    const s = print("...", "machine"), r = await find(q, raw, (i, n) => { s.textContent = `${T("LOOKING AT PHOTO", "IK BEKIJK FOTO")} ${i}/${n}`; }); s.parentElement.remove(); const v = R.visits(r.l), left = r.left ? ` // ${r.left} ${T(r.left === 1 ? "PHOTO I HAVE NOT LOOKED AT YET" : "PHOTOS I HAVE NOT LOOKED AT YET", r.left === 1 ? "FOTO HEB IK NOG NIET BEKEKEN" : "FOTO'S HEB IK NOG NIET BEKEKEN")}` : "";
    if (!v.length) return print(`${T("I DID NOT SEE THAT", "DAT HEB IK NIET GEZIEN")} // ${r.total} ${T(r.total === 1 ? "PHOTO" : "PHOTOS", r.total === 1 ? "FOTO" : "FOTO'S")}${q.span ? "" : ` ${T("SINCE", "SINDS")} ${since}`}${left}${!eyes() && r.left ? T(" // I NEED GEMMA ON A VIDEO CARD FOR THAT", " // DAARVOOR HEB IK GEMMA OP EEN VIDEOKAART NODIG") : ""}`, "warn");
    const m = r.l[0]; print(`${v.length}X // ${T("LAST TIME", "LAATSTE KEER")}: ${when(m)} // ${names(m)}${r.sure ? "" : T(" // NOT DOUBLE-CHECKED", " // NIET NAGEKEKEN")}${left}`, "ok"); for (const x of v.slice(-5, -1).reverse()) print(`  ${T("ALSO", "OOK")}: ${when(x.list[x.list.length - 1])} // ${names(x.list[x.list.length - 1])}`, "machine"); return row(r.l);
  }
  const mine = role => role === "ADMIN" || role === "TEMP ADMIN", ctx = free => { const sp = speaker(); return { people, now: Date.now(), me: sp && sp.person && sp.person.id, free }; }, prev = UI.say;
  const go = async (q, raw) => { busy = true; processing(true); try { if (ctl) ctl.abort(); await tell(q, raw); } finally { busy = false; processing(false); } };
  UI.say = async (text, role) => { const q = mine(role) && loaded && (cfg.on || list.length) ? R.ask(text, ctx()) : null; if (!q) return prev ? prev(text, role) : false; await go(q, text); return true; };

  /* ---------- /recall ---------- */
  function big(id, l) {
    let i = Math.max(0, l.findIndex(m => m.id === id)); const m = N.modal("WHAT I SAW", `<div class="rcB"></div>`), B = m.el.querySelector(".rcB");
    const draw = async () => { const x = l[i]; if (!x) return m.close(); const src = await box.img(x.id); if (!m.open() || l[i] !== x) return; const d = x.d; B.innerHTML = `${src ? `<img src="${src}" alt="">` : `<div class="big">THIS PHOTO IS GONE</div>`}<div class="rcT"><b>${E(when(x))}</b> ${E(names(x))}</div>${d && !d.fail ? `${d.people.map(p => `<p>${[p.looks, p.wears, p.carries && "carries " + p.carries, p.does].filter(Boolean).map(E).join(", ").toUpperCase()}</p>`).join("")}${d.things.length ? `<p>AROUND: ${E(d.things.join(", ").toUpperCase())}</p>` : ""}${d.scene ? `<p>${E(d.scene.toUpperCase())}</p>` : ""}<div class="ax">THIS IS WHAT GEMMA MAKES OF IT. THE PHOTO IS WHAT I REALLY SAW.</div>` : `<div class="ax">${R.line(d)}</div>`}<div class="rowb">${i < l.length - 1 ? `<button data-a="older">EARLIER</button>` : ""}${i > 0 ? `<button data-a="newer">LATER</button>` : ""}<button data-a="save">SAVE PHOTO</button><button data-a="del">FORGET THIS PHOTO</button><button data-a="all">ALL PHOTOS</button></div>`; };
    m.act = async a => { const x = l[i]; if (a === "older") i++; else if (a === "newer") i--; else if (a === "all") return show(); else if (a === "save") { const s = await box.img(x.id); if (s) N.download(`the-machine-${U.dayKey(x.ts)}-${N.hm(x.ts).replace(":", "")}.jpg`, await (await fetch(s)).blob()); return; } else if (a === "del") { await box.del([x.id]); list = list.filter(y => y !== x); l = l.filter(y => y !== x); i = Math.min(i, l.length - 1); } draw(); }; draw();
  }
  function show() {
    let q = "", n = 24, turn = 0; const m = N.modal("RECALL // WHAT I SAW", `<input placeholder="red jacket, package, kade, yesterday..." spellcheck="false" aria-label="SEARCH"><div class="msg"></div><div class="rcG"></div><div class="rowb"><button data-a="more">MORE</button><button data-a="onoff"></button></div>`), G = m.el.querySelector(".rcG"), I = m.el.querySelector("input"); let l = [];
    const draw = async () => {
      const t = ++turn, x = q.trim() ? R.ask(q, ctx(true)) : null; l = (q.trim() ? x ? R.within(list, x).filter(y => !x.terms.length && !x.rest.length || R.match(y.d, [...x.terms, ...x.rest.map(w => ({ en: [w] }))])) : [] : list).slice().reverse(); const left = todo().length;
      m.el.querySelector(".msg").textContent = `${l.length} OF ${list.length} PHOTOS${left ? ` // ${left} STILL TO DESCRIBE${eyes() ? ", I DO THAT WHEN YOU ARE NOT TYPING" : " // THAT NEEDS GEMMA AND A VIDEO CARD"}` : ""} // KEPT 14 DAYS, ENCRYPTED, ONLY ON THIS PC`; m.el.querySelector('[data-a="more"]').hidden = l.length <= n; m.el.querySelector('[data-a="onoff"]').textContent = cfg.on ? "STOP KEEPING PHOTOS" : "START KEEPING PHOTOS";
      const pics = await Promise.all(l.slice(0, n).map(async y => [y, await box.img(y.id)])); if (t !== turn || !m.open()) return; G.innerHTML = pics.map(([y, s]) => `<button data-a="big" data-id="${y.id}"><img src="${s || ""}" alt=""><span>${E(when(y))}<br>${E(names(y))}</span></button>`).join("") || `<div class="ax">${q ? "NOTHING LIKE THAT IN WHAT I HAVE LOOKED AT." : cfg.on ? "NOTHING YET. I KEEP A PHOTO WHEN SOMETHING REALLY CHANGES." : "I AM NOT KEEPING PHOTOS."}</div>`;
    };
    let wait = 0; I.oninput = () => { q = I.value; clearTimeout(wait); wait = setTimeout(draw, 200); }; m.act = (a, b) => { if (a === "big") big(b.dataset.id, l); else if (a === "more") { n += 24; draw(); } else if (a === "onoff") { cfg.on = !cfg.on; save(); draw(); } }; draw();
  }
  async function wipe() { await box.del(list.map(m => m.id)); list = []; gates.clear(); }
  UI.commands["/recall"] = async args => {
    const a = args.join(" ").trim(), w = a.toLowerCase(); if (/^(on|aan|off|uit)$/.test(w)) { cfg.on = /^(on|aan)$/.test(w); save(); print(cfg.on ? "I REMEMBER WHAT I SEE // PHOTOS ARE KEPT 14 DAYS, ENCRYPTED, ONLY ON THIS PC" : "I STOPPED KEEPING PHOTOS // THE OLD ONES STAY UNTIL /recall clear", "ok"); return; }
    if (/^(clear|wis)$/.test(w)) { const n = list.length; await wipe(); print(`${n} PHOTOS ERASED`, "ok"); return; } if (!a) return show(); const q = R.ask(a, ctx(true)); if (!q) { print("ASK FOR SOMETHING I CAN SEE, LIKE: /recall red jacket yesterday", "warn"); return; } await tell(q, a);
  };
  // voor het onderzoek (ui/inquiry.js): wat stond er op dat moment op de foto, en wat heeft iemand steeds bij zich
  UI.recall = { snap: (cam, since) => { const f = feeds.find(f => camKey(f.tag) === cam), o = f && cfg.on && loaded && f.vid.videoWidth && seen(f); if (o && o.n && !list.some(m => m.cam === cam && m.n && m.ts >= since)) keep(f, o, "WHO", Date.now()).catch(e => console.warn("recall", e.name)); },   // wie kort langskomt (wachtstand) staat er ook op
    during: spans => { const l = list.filter(m => m.n && spans.some(([a, b, c]) => m.cam === c && m.ts >= a && m.ts <= b)); if (l.length) return row(l.slice(-6)); }, at: (pid, cam, ts) => { const m = list.filter(m => m.who.includes(pid) && Math.abs(m.ts - ts) < 10 * U.MIN && (!cam || m.cam === cam)).sort((a, b) => Math.abs(a.ts - ts) - Math.abs(b.ts - ts)).find(m => R.about(m, pid)); return m ? R.about(m, pid) : null; }, repeats: pid => R.repeats(list, pid), list: () => list, box, sweep, tick, idle: () => { lastKey = 0; pause = 0; } };
})();
