// THE MACHINE // OPENBARE CAMERA'S IN DE BUURT (feature 131): /nearby on. Bij het starten kijkt ze waar de laptop is en zoekt ze openbare camera's. Rekenwerk: core/nearby.js.
// - Ze tellen mee als camera: eigen nummer, in /cams en op de FEEDS-pagina, en klik is het grote beeld. Je eigen camera kijkt daaronder gewoon door. Ze telt mensen, fietsen en voertuigen. Bewust géén gezichten: deze beelden komen nooit in `feeds`,
//   dus herkennen, dossiers, terugkijken en onderzoeken krijgen ze niet te zien. Er wordt geen beeld bewaard.
// - Bronnen: Windy (gratis sleutel van api.windy.com) en OpenStreetMap. Je plek gaat er afgerond op ongeveer een kilometer heen, en alleen als dit aan staat.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, U = C.util, B = C.nearby, N = UI.north, E = N.E, KEY = "machine.nearby", STEPS = [5, 10, 25, 50, 100], EVERY = 5 * U.MIN;
  if (simActive || decoyActive) return;
  // De speler van Windy mag alleen in een afgesloten vak zonder cookies (Chrome, Edge). Firefox kent dat niet: daar moet de server zijn strenge stand uitzetten (server.ps1),
  // en dat vraagt ze met een cookie. Daarna is een keer herladen nodig; bij het starten doet ze dat zelf, voordat er iets loopt.
  const BOXED = "credentialless" in HTMLIFrameElement.prototype, FRAMES = BOXED || !self.crossOriginIsolated;
  const frames = on => { if (!BOXED) document.cookie = `machine_frames=1; path=/; SameSite=Strict; max-age=${on ? 31536000 : 0}`; };
  let cfg = store.get(KEY, null); if (!cfg || typeof cfg !== "object") cfg = { on: false, key: "", at: null, fixed: false, list: [], load: {} }; if (!Array.isArray(cfg.list)) cfg.list = []; if (!cfg.load) cfg.load = {}; const far = () => B.range(cfg.km) || B.KM;
  frames(cfg.on && cfg.key); if (cfg.on && cfg.key && !FRAMES && !sessionStorage.getItem("machine.frames")) { sessionStorage.setItem("machine.frames", "1"); location.reload(); return; }
  const save = () => { store.set(KEY, cfg); frames(cfg.on && cfg.key); }; const pics = new Map(); let found = [], err = "", searching = null, open = null, main = null;
  const hdr = extra => ({ headers: { "X-Machine": "1", ...extra }, cache: "no-store" }), strip = document.createElement("div"); strip.id = "pubs"; $("feed").appendChild(strip);

  /* ---------- waar zijn we ---------- */
  // ask: mag de browser om toestemming vragen? Bij het starten niet, dan alleen als je het al eens goedvond
  async function where(ask) {
    if (cfg.fixed && B.place(cfg.at)) return cfg.at; if (!navigator.geolocation) return null;
    if (!ask) try { if ((await navigator.permissions.query({ name: "geolocation" })).state !== "granted") return null; } catch { return null; }
    return new Promise(ok => navigator.geolocation.getCurrentPosition(p => ok(B.rough({ lat: p.coords.latitude, lon: p.coords.longitude })), () => ok(null), { timeout: 15000, maximumAge: 10 * U.MIN }));
  }
  async function town(name) {
    try { const j = await (await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(name))).json(), p = j[0] && { lat: +j[0].lat, lon: +j[0].lon }; return B.place(p) ? { ...B.rough(p), name: B.txt(String(j[0].display_name).split(",")[0], 40) } : null; } catch { return null; }
  }

  /* ---------- zoeken ---------- */
  const windy = q => fetch("public/windy?" + q, hdr({ "X-Windy-Key": cfg.key }));
  // De zoekservers van OpenStreetMap zijn gratis en vaak druk: lukt de ene niet, dan de andere. Allebei druk? Ze vragen zelf om tien seconden te wachten, dan nog een ronde
  // (met Windy erbij niet, daar komt het meeste vandaan). Duurt zoeken te lang, dan geeft de server "gelukt" met een lege of halve lijst en een opmerking: dan opnieuw, dichterbij.
  async function osm(me, bad) {
    let km = far();
    for (let i = 0; i < (cfg.key ? 2 : 4); i++) try {
      if (i === 2) await sleep(UI.nearby.pause); const r = await fetch(`https://${i % 2 ? "overpass.kumi.systems" : "overpass-api.de"}/api/interpreter`, { method: "POST", body: new URLSearchParams({ data: B.query(me, km) }), signal: AbortSignal.timeout(25000) }); if (!r.ok) continue;
      const j = await r.json(); if (/error/i.test(j.remark || "")) { km = Math.min(km, B.KM); continue; } if (km < far()) bad.push(`OPENSTREETMAP ONLY WITHIN ${km} KM`); return B.osm(j, me);
    } catch {}
    throw 0;
  }
  async function search() {
    if (searching) return searching; const me = cfg.at; if (!B.place(me)) return []; const bad = [];
    searching = Promise.all([
      // Windy geeft er hooguit 50 per keer, niet per se de dichtstbijzijnde: bij een grote afstand vraagt ze ook apart wat dichtbij is
      cfg.key ? Promise.all([...new Set([Math.min(B.KM, far()), far()])].map(k => windy(`at=${me.lat},${me.lon},${k}`).then(async r => { if (!r.ok) throw r.status; return B.windy(await r.json(), me); }))).then(l => l.flat()).catch(s => { bad.push(s === 401 || s === 403 ? "WINDY DOES NOT ACCEPT YOUR KEY" : "WINDY DID NOT ANSWER"); return []; }) : [],
      osm(me, bad).catch(() => { bad.push("OPENSTREETMAP DID NOT ANSWER"); return []; }),
    ]).then(l => { found = B.merge(...l); err = bad.join(" // "); return found; }).finally(() => { searching = null; }); return searching;
  }
  // zoeken, en op een nieuwe plek zelf de dichtstbijzijnde nemen
  async function settle(me, fresh) { const was = cfg.at; cfg.at = me; await search(); if (fresh || B.moved(was, me)) cfg.list = B.choose(cfg.list, found, me, Math.max(100, far())); for (const c of cfg.list) { const f = found.find(x => x.id === c.id); if (f) Object.assign(c, f); } save(); tiles(); refresh(true); return found; }

  /* ---------- beelden ---------- */
  let loading = false;
  async function refresh(all) {
    if (loading || !cfg.on || !cfg.list.length || document.hidden || mode === "STANDBY") return; loading = true;
    try {
      const now = Date.now(), due = cfg.list.filter(c => all || !pics.get(c.id) || now - pics.get(c.id).got > EVERY); if (!due.length) return;
      // een Windy-adres is tien minuten geldig: eerst nieuwe adressen halen
      const w = due.filter(c => c.src === "windy"); if (w.length && cfg.key) try { const r = await windy("ids=" + w.map(c => c.id.slice(1)).join(",")); if (r.ok) for (const x of B.windy(await r.json(), cfg.at)) { const c = w.find(c => c.id === x.id); if (c) Object.assign(c, { img: x.img, at: x.at, play: x.play }); } } catch {}
      for (const c of due) { await one(c); await sleep(200); }
    } finally { loading = false; }
  }
  async function one(c) {
    const p = pics.get(c.id) || { l: null, c: null, cv: null, fail: 0, at: 0 }; pics.set(c.id, p); p.got = Date.now(); let bmp = null;
    try { if (!c.img) throw 0; const r = await fetch("public/image?u=" + encodeURIComponent(c.img), hdr()); if (!r.ok) throw r.status; const b = await r.blob(), h = b.size + ":" + c.at; if (h === p.h && c.src === "windy") { p.fail = 0; return; } p.h = h; bmp = await createImageBitmap(b); } catch { p.fail++; paint(c); return; }
    const k = Math.min(1, 1280 / bmp.width), cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close(); Object.assign(p, { cv, fail: 0, at: c.at || p.got, l: null, c: null }); paint(c);
    await look(c, p).catch(e => console.warn("nearby", e.message)); paint(c);
  }
  // hetzelfde model dat ook personen zoekt, maar los van de rest: hier worden alleen aantallen van gemaakt
  let eye = null;
  async function look(c, p) {
    if (!bodyNet || !bodyGrid) return; for (let i = 0; i < 40 && bodyBusy; i++) await sleep(100); if (bodyBusy) return; bodyBusy = true;
    try {
      const S = BODY_SIZE, W = p.cv.width, H = p.cv.height, r = Math.min(S / W, S / H); if (!eye) { eye = document.createElement("canvas"); eye.width = eye.height = S; } const g = eye.getContext("2d", { willReadFrequently: true }); g.fillStyle = "rgb(114,114,114)"; g.fillRect(0, 0, S, S); g.drawImage(p.cv, 0, 0, W * r, H * r);
      const px = g.getImageData(0, 0, S, S).data, n = S * S, x = new Float32Array(3 * n); for (let i = 0; i < n; i++) { x[i] = px[i * 4 + 2]; x[n + i] = px[i * 4 + 1]; x[2 * n + i] = px[i * 4]; }
      const out = (await bodyNet.run({ images: new ort.Tensor("float32", x, [1, 3, S, S]) })).output.data; p.l = B.boxes(out, bodyGrid, r, W, H); p.c = B.count(p.l);
    } finally { bodyBusy = false; }
    const hit = B.busy(cfg.load[c.id] = cfg.load[c.id] || {}, p.c, Date.now()); save(); if (hit && !(p.told > Date.now() - U.HOUR)) { p.told = Date.now(); UI.emit("ANOMALY", 0, `PUBLIC CAMERA // ${c.name} // ${p.c.p} PEOPLE, NORMALLY ${Math.round(hit.avg)}`); }
  }
  function frame(cv, p, line) {
    const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height); if (!p.cv) return; const W = p.cv.width, H = p.cv.height, k = Math.max(cv.width / W, cv.height / H), ox = (cv.width - W * k) / 2, oy = (cv.height - H * k) / 2; g.filter = "grayscale(1) contrast(1.15) brightness(.9)"; g.drawImage(p.cv, ox, oy, W * k, H * k); g.filter = "none"; g.lineWidth = line;
    for (const d of p.l || []) { g.strokeStyle = d.k === "p" ? "#f2f2f2" : "#8a8a8a"; const x = ox + d.x * k, y = oy + d.y * k, w = d.w * k, h = d.h * k, s = Math.min(w, h) * .3; g.beginPath(); for (const [a, b, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { g.moveTo(a + sx * s, b); g.lineTo(a, b); g.lineTo(a, b + sy * s); } g.stroke(); }
  }

  /* ---------- kleine feeds ---------- */
  const nums = new Map(), num = c => nums.get(c.id) || (nums.set(c.id, ++camSeq), camSeq), nr = c => B.tag(num(c), c.name), info = c => { const p = pics.get(c.id); return !p || !p.cv ? p && p.fail ? "NO IMAGE" : "CONNECTING" : [p.c ? B.says(p.c) : "", B.ago(p.at, Date.now())].filter(Boolean).join(" // "); };
  function tiles() {
    const big = main && cfg.on && cfg.list.find(c => c.id === main.id); if (main && !big) leave();
    strip.innerHTML = cfg.on ? (big && mainFeed ? `<button data-own="1" title="MY CAMERA"><video autoplay muted playsinline${mainFeed.mirror ? ' class="mir"' : ""}></video><b>${E(mainFeed.tag)}</b></button>` : "") + cfg.list.filter(c => c !== big).slice(0, big ? 2 : 3).map(c => `<button data-id="${E(c.id)}" title="${E(c.name)}"><canvas width="340" height="190"></canvas><b>${nr(c)}</b><span></span></button>`).join("") : ""; const v = strip.querySelector("video"); if (v) { v.srcObject = mainFeed.stream; v.play().catch(() => {}); } for (const c of cfg.list) paint(c);
  }
  function paint(c) { const b = [...strip.children].find(x => x.dataset.id === c.id), p = pics.get(c.id); if (b) { if (p) frame(b.querySelector("canvas"), p, 2); b.querySelector("span").textContent = `${c.name} // ${info(c)}`.toUpperCase(); } if (open && open.id === c.id) open.draw(); if (main && main.id === c.id) main.draw(); }
  strip.onclick = e => { const b = e.target.closest("button"); if (b && b.dataset.own) leave(); else if (b) wide(b.dataset.id); };

  /* ---------- het grote beeld ---------- */
  // Ligt over je eigen beeld heen: herkennen, rechten en alarm lopen daaronder door. Bij DEFENSE of STANDBY gaat het vanzelf weg.
  const still = v => { const p = pics.get(v.id); if (!v.cv || !p || !p.cv) return; if (v.cv.width !== p.cv.width || v.cv.height !== p.cv.height) { v.cv.width = p.cv.width; v.cv.height = p.cv.height; } frame(v.cv, p, 2); };   // op ware grootte: oprekken maakt het alleen wazig
  const film = c => `<iframe ${BOXED ? "credentialless " : ""}sandbox="allow-scripts allow-same-origin allow-popups" allow="fullscreen" title="${E(c.name)}" src="${E(c.play)}"></iframe>`;
  function leave() { if (!main) return; main.el.remove(); main = null; $("camTag").querySelector(".id").textContent = mainFeed ? mainFeed.tag : "NO CAMERA"; tiles(); }
  function wide(id, photo) {
    const c = cfg.on && cfg.list.find(c => c.id === id); if (!c) return null; if (main) main.el.remove(); const run = !!c.play && FRAMES && !photo, el = document.createElement("div"); el.id = "pubMain";
    el.innerHTML = `${run ? film(c) : "<canvas></canvas>"}<div class="pbar"><span></span><button data-a="own">MY CAMERA</button>${cfg.list.length > 1 ? `<button data-a="next">NEXT</button>` : ""}${c.play && FRAMES ? `<button data-a="${run ? "photo" : "film"}">${run ? "WHAT I COUNT" : "BIG PLAYER"}</button>` : c.play ? `<a href="${E(c.play)}" target="_blank" rel="noopener noreferrer">BIG PLAYER</a>` : ""}<button data-a="more">MORE</button></div>`;
    const v = { id: c.id, el, mode, cv: el.querySelector("canvas") }; v.draw = () => { still(v); el.querySelector("span").textContent = `${info(c)}${c.src === "windy" ? " // WINDY.COM" : ""}`.toUpperCase(); }; main = v;
    el.onclick = e => { const a = (e.target.closest("[data-a]") || { dataset: {} }).dataset.a; if (a === "own") leave(); else if (a === "next") wide(cfg.list[(cfg.list.indexOf(c) + 1) % cfg.list.length].id, photo); else if (a === "photo") wide(c.id, true); else if (a === "film") wide(c.id); else if (a === "more") { if (currentRole() === "ADMIN") big(c.id, true); else hudMessage("ADMIN ONLY", "var(--yellow)", 1500); } };
    $("feed").appendChild(el); $("camTag").querySelector(".id").textContent = nr(c); tiles(); return nr(c);
  }
  setInterval(() => { if (!main) return; const was = main.mode; main.mode = mode; if (mode !== was && (mode === "DEFENSE" || mode === "STANDBY")) leave(); }, 500);
  UI.ownMain = leave;
  UI.pubMain = n => { const c = cfg.on && cfg.list.find(c => nums.get(c.id) === n); return c ? wide(c.id) : null; };
  UI.pubCams = () => cfg.on ? cfg.list.filter(c => pics.get(c.id)?.cv).map(c => ({ num: num(c), tag: nr(c), main: !!main && main.id === c.id, who: info(c).toUpperCase(), draw: cv => frame(cv, pics.get(c.id), 2) })) : [];

  /* ---------- het venster met alles over een camera ---------- */
  // groot: met een gratis sleutel geeft Windy alleen kleine foto's, maar hun eigen speler mag zo groot als je wilt. Die komt dus eerst; de foto met wat ze telt zit achter een knop.
  function big(id, photo) {
    const c = cfg.list.find(c => c.id === id) || cfg.list[0]; if (!c) return show(); const i = cfg.list.indexOf(c), run = !!c.play && FRAMES && !photo;
    const m = N.modal(`PUBLIC CAMERA // ${nr(c)}`, `${run ? film(c) : `<canvas class="pbB" width="400" height="224"></canvas>`}<div class="msg"></div><div class="ax"></div><div class="rowb">${c.play && FRAMES ? `<button data-a="${run ? "photo" : "film"}">${run ? "WHAT I COUNT" : "BIG PLAYER"}</button>` : c.play ? `<a href="${E(c.play)}" target="_blank" rel="noopener noreferrer">BIG PLAYER</a>` : ""}<button data-a="main">MAIN VIEW</button><button data-a="next">NEXT CAMERA</button><button data-a="all">ALL CAMERAS</button><button data-a="drop">STOP USING THIS ONE</button>${c.page ? `<a href="${E(c.page)}" target="_blank" rel="noopener noreferrer">OPEN THE WEBSITE</a>` : ""}</div>`);
    const draw = () => {
      if (!m.open()) { open = null; return; } still({ id: c.id, cv: m.el.querySelector("canvas") });
      m.el.querySelector(".msg").textContent = `${c.name}${c.place ? " // " + c.place : ""}${c.km != null ? ` // ${c.km < 10 ? c.km.toFixed(1) : Math.round(c.km)} KM FROM HERE` : ""} // ${info(c)}`.toUpperCase();
      m.el.querySelector(".ax").textContent = `${c.src === "windy" ? "WEBCAMS PROVIDED BY WINDY.COM // " : c.src === "osm" ? "FOUND ON OPENSTREETMAP // " : ""}${run ? "THIS PLAYER COMES STRAIGHT FROM WINDY" : "A PHOTO NOW AND THEN, NOT VIDEO"} // I COUNT, I DO NOT RECOGNIZE FACES HERE`;
    };
    open = { id: c.id, draw }; m.act = a => { if (a === "main") { m.close(); wide(c.id); } else if (a === "next") big(cfg.list[(i + 1) % cfg.list.length].id, photo); else if (a === "photo") big(c.id, true); else if (a === "film") big(c.id); else if (a === "all") show(); else if (a === "drop") { cfg.list = cfg.list.filter(x => x !== c); pics.delete(c.id); delete cfg.load[c.id]; save(); tiles(); show(); } }; draw();
  }
  function show() {
    open = null; const m = N.modal("PUBLIC CAMERAS NEARBY", `<div class="msg"></div><div class="pbL"></div><div class="rowb"><button data-a="again">SEARCH AGAIN</button>${STEPS.map(k => `<button data-a="far" data-km="${k}">${k} KM</button>`).join("")}</div>`), L = m.el.querySelector(".pbL"), M = m.el.querySelector(".msg");
    const draw = () => {
      if (!m.open()) return; const l = B.merge(cfg.list, found); M.textContent = searching ? "SEARCHING..." : `${l.filter(c => c.img).length} CAMERAS I CAN SHOW // ${l.filter(c => !c.img).length} ONLY ON THEIR OWN WEBSITE // WITHIN ${far()} KM${l.length > 60 ? " // FIRST 60 SHOWN" : ""}${err ? " // " + err : ""}${cfg.key ? "" : " // WITHOUT A FREE WINDY KEY I FIND VERY FEW: /nearby key"}`;
      for (const b of m.el.querySelectorAll("[data-km]")) b.style.background = +b.dataset.km === far() ? "var(--yellow)" : "", b.style.color = +b.dataset.km === far() ? "#000" : "";
      L.innerHTML = l.slice(0, 60).map(c => { const on = cfg.list.some(x => x.id === c.id); return `<div><span><b>${E(c.name)}</b> <em>${E([c.place, c.km != null ? c.km.toFixed(1) + " KM" : "", c.at ? B.ago(c.at, Date.now()) : ""].filter(Boolean).join(" // "))}</em></span>${c.img ? `<button data-a="pick" data-id="${E(c.id)}">${on ? "STOP" : "USE"}</button>` : ""}${c.page ? `<a href="${E(c.page)}" target="_blank" rel="noopener noreferrer">WEBSITE</a>` : ""}</div>`; }).join("") || (searching ? "" : `<div class="ax">NOTHING FOUND WITHIN ${far()} KM.</div>`);
    };
    m.act = async (a, b) => { if (a === "again" || a === "far") { const p = a === "far" ? setFar(+b.dataset.km) : search(); draw(); await p; draw(); } else if (a === "pick") { const id = b.dataset.id; if (cfg.list.some(c => c.id === id)) { cfg.list = cfg.list.filter(c => c.id !== id); pics.delete(id); delete cfg.load[id]; } else if (cfg.list.length >= B.MAX) { M.textContent = `${B.MAX} IS THE MAXIMUM // STOP ONE FIRST`; return; } else cfg.list.push(found.find(c => c.id === id)); save(); tiles(); draw(); refresh(); } };
    draw(); if (searching) searching.then(draw); else if (!found.length && B.place(cfg.at)) { const p = search(); draw(); p.then(draw); }
  }

  /* ---------- aan, uit en starten ---------- */
  const report = () => { const n = found.filter(c => c.img).length; print(`${n} PUBLIC CAMERA${n === 1 ? "" : "S"} WITHIN ${far()} KM // USING ${cfg.list.length}${err ? " // " + err : ""}`, n || !err ? "ok" : "warn"); if (!cfg.key) print("  WITHOUT A FREE WINDY KEY I FIND VERY FEW // MAKE ONE ON api.windy.com/keys, THEN TYPE /nearby key", "warn"); };
  async function start(ask) { const me = await where(ask); if (!me) { if (ask) print("I DO NOT KNOW WHERE WE ARE // ALLOW LOCATION IN THE BROWSER, OR TYPE /nearby at <town>", "warn"); return false; } await settle(me); return true; }
  // andere zoekafstand: loopt er nog een zoektocht met de oude afstand, dan wacht ze die eerst af
  let turn = 0;
  async function setFar(km) {
    const my = ++turn; cfg.km = km; save(); if (searching) await searching; if (my !== turn || !cfg.on || !B.place(cfg.at)) return; const me = cfg.at; await search(); if (my !== turn || cfg.at !== me) return;
    cfg.list = B.reach(cfg.list, found, me, km); for (const id of [...pics.keys()]) if (!cfg.list.some(c => c.id === id)) { pics.delete(id); delete cfg.load[id]; } save(); tiles(); refresh();
  }
  UI.commands["/nearby"] = async args => {
    const a = (args[0] || "").toLowerCase(), rest = args.slice(1).join(" ").trim();
    if (/^(off|uit)$/.test(a)) { cfg.on = false; save(); tiles(); pics.clear(); print("PUBLIC CAMERAS OFF // I NO LONGER SEND YOUR LOCATION ANYWHERE", "ok"); return; }
    if (a === "clear" || a === "wis") { cfg = { on: false, key: "", at: null, fixed: false, list: [], load: {} }; found = []; pics.clear(); save(); tiles(); print("PUBLIC CAMERAS, LOCATION AND KEY ERASED", "ok"); return; }
    if (a === "key" || a === "sleutel") { return keyBox(); }
    if (a === "add") { const [u, ...w] = rest.split(/\s+/), s = B.image(u); if (!s) { print("I NEED A PUBLIC https LINK THAT ENDS IN .jpg, .png OR .webp // NO IP ADDRESSES OR PASSWORDS: THAT IS USUALLY SOMEONE'S UNPROTECTED CAMERA", "warn"); return; } if (cfg.list.length >= B.MAX) { print(`${B.MAX} IS THE MAXIMUM // STOP ONE FIRST: /nearby`, "warn"); return; } cfg.list.push({ id: "u" + Date.now().toString(36), src: "own", name: B.txt(w.join(" ")) || new URL(s).hostname, place: "", lat: null, lon: null, km: null, img: s, page: null, at: null }); cfg.on = true; save(); tiles(); refresh(); print("PUBLIC CAMERA ADDED", "ok"); return; }
    if (a === "at" || a === "bij") { if (!rest) { cfg.fixed = false; save(); print("I USE THE LOCATION OF THE LAPTOP AGAIN", "ok"); return; } const p = await town(rest); if (!p) { print(`I CANNOT FIND "${rest.toUpperCase()}"`, "warn"); return; } cfg.on = cfg.fixed = true; print(`SEARCHING AROUND ${p.name.toUpperCase()}...`, "sys"); await settle(p, true); report(); return; }
    if (/^(on|aan)$/.test(a)) { cfg.on = true; save(); print("I SEND YOUR LOCATION, ROUNDED TO ABOUT 1 KM, TO OPENSTREETMAP" + (cfg.key ? " AND WINDY" : "") + " // /nearby off STOPS THAT", "sys"); if (await start(true)) report(); return; }
    const word = /^(range|within|afstand|binnen)$/.test(a), near = B.range(word ? rest : args.join(" ")); if (near) { if (!cfg.on) { cfg.km = near; save(); print(`I WILL SEARCH WITHIN ${near} KM // /nearby on STARTS IT`, "ok"); return; } print(`SEARCHING WITHIN ${near} KM...`, "sys"); await setFar(near); if (far() === near) report(); return; }
    if (word || /^\d/.test(a)) { print(`CHOOSE 1 TO ${B.FAR} KM // NOW ${far()} KM // EXAMPLE: /nearby 50`, "warn"); return; }
    if (a) { print("Usage: /nearby on|off|<km>|key|at <town>|add <link>|clear", "warn"); return; } if (!cfg.on) { print("PUBLIC CAMERAS OFF // /nearby on = SEARCH AROUND THE LAPTOP EACH TIME I START", "sys"); return; } show();
  };
  // de sleutel via een venster, zodat hij niet in de terminal of de geschiedenis komt te staan
  function keyBox() {
    const m = N.modal("WINDY KEY", `<div class="msg">FREE: LOG IN ON API.WINDY.COM/KEYS AND MAKE A KEY FOR "WEBCAMS". PASTE IT HERE. IT STAYS ON THIS PC.</div><input ${N.hush} aria-label="KEY"><div class="rowb"><button data-a="ok">SAVE</button><a href="https://api.windy.com/keys" target="_blank" rel="noopener noreferrer">OPEN WINDY</a></div>`), I = m.el.querySelector("input");
    m.act = async a => { if (a !== "ok") return; const k = I.value.trim(), M = m.el.querySelector(".msg"); if (!/^[A-Za-z0-9_-]{8,128}$/.test(k)) { M.textContent = "THAT DOES NOT LOOK LIKE A KEY"; return; } const old = cfg.key; cfg.key = k; M.textContent = "CHECKING..."; const at = B.place(cfg.at) ? cfg.at : { lat: 52.1, lon: 5.1 }; let s = 0; try { s = (await windy(`at=${at.lat},${at.lon},${B.KM}`)).status; } catch {} if (s === 401 || s === 403) { cfg.key = old; M.textContent = "WINDY DOES NOT ACCEPT THIS KEY"; return; } cfg.on = true; save(); m.close(); if (!FRAMES) print("PRESS F5 ONCE, THEN I CAN SHOW THE BIG PLAYER HERE", "warn"); print(s === 200 ? "KEY SAVED // WINDY ACCEPTS IT" : "KEY SAVED // WINDY DID NOT ANSWER, I TRY AGAIN LATER", s === 200 ? "ok" : "warn"); const me = B.place(cfg.at) ? cfg.at : await where(true); if (me) { await settle(me, true); report(); } };
    I.onkeydown = e => { if (e.key === "Enter") m.act("ok"); };
  }
  // "hoe druk is het buiten?"
  const prev = UI.say; UI.say = async (text, role) => {
    const q = /\bhoe druk is het\b.*\b(buiten|straat|stad|centrum|buurt|strand)\b|\bhow (busy|crowded) is it\b.*\b(outside|street|town|city|beach|around)\b/i.test(text), l = cfg.list.filter(c => pics.get(c.id)?.c); if (!q || role !== "ADMIN" || !cfg.on || !l.length) return prev ? prev(text, role) : false;
    print(lang === "nl" ? "OP DE OPENBARE CAMERA'S ZIE IK" : "ON THE PUBLIC CAMERAS I SEE", "ok"); for (const c of l) print(`  ${c.name.toUpperCase()} // ${info(c)}`, "machine"); return true;
  };
  (async () => { for (let i = 0; i < 240 && !terminalReady; i++) await sleep(500); await sleep(6000); tiles(); if (!cfg.on) return; const was = cfg.at, ok = await start(false); if (!ok) { if (B.place(cfg.at)) await search(); refresh(true); } if (ok && B.moved(was, cfg.at)) UI.emit("SYSTEM", 0, `NEW PLACE // ${found.filter(c => c.img).length} PUBLIC CAMERAS NEARBY`); })();
  setInterval(() => { for (const c of cfg.list) paint(c); refresh(); }, 30000);
  UI.nearby = { FRAMES, pause: 10000, cfg: () => cfg, pics, refresh, found: () => found, search, err: () => err };
})();
