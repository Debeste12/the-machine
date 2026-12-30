// THE MACHINE // NORTHERN LIGHTS: gedeelde hulpjes voor de functies 57 en verder (wie zit er aan het bureau, foto's, tekst).
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, U = C.util;
  const sc = document.createElement("canvas");
  const N = UI.north = {
    E: s => escapeHtml(String(s)), hush: HUSH_ATTR,
    hm: t => { const d = new Date(t); return `${U.pad2(d.getHours())}:${U.pad2(d.getMinutes())}`; },
    day: t => { const d = new Date(t), today = U.dayKey(Date.now()); return U.dayKey(t) === today ? "TODAY" : ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][d.getDay()] + " " + U.pad2(d.getDate()); },
    pc: p => p > 0 && p < .01 ? "<1%" : p > .99 && p < 1 ? ">99%" : Math.round(p * 100) + "%",
    cam: t => camKey(t).replace(/^CAM_/, "").replace(/^S?\d+_/, "").replace(/_/g, " "),
    // de ADMIN zit als enige achter het bureau (getypt, niet ingesproken)
    adminAlone: () => people.some(p => p.type === "ADMIN" && aloneAtDesk(p)),
    // foto van het grootste gezicht aan het bureau dat niet de ADMIN is; anders het hele beeld, klein
    shot(h) {
      try {
        const desk = deskFeed(), v = desk && desk.vid;
        if (!v || !v.videoWidth) return null;
        const f = (deskFaces() || []).filter(x => x.box).sort((a, b) => (a.type === "ADMIN") - (b.type === "ADMIN") || b.box.width - a.box.width)[0];
        let x = 0, y = 0, w = v.videoWidth, hh = v.videoHeight;
        if (f) { const m = f.box.width * .45; x = Math.max(0, f.box.x - m); y = Math.max(0, f.box.y - m); w = Math.min(v.videoWidth - x, f.box.width + 2 * m); hh = Math.min(v.videoHeight - y, f.box.height + 2 * m); }
        if (w < 8 || hh < 8) return null;
        sc.height = h || 96; sc.width = Math.max(1, Math.round(sc.height * w / hh));
        sc.getContext("2d").drawImage(v, x, y, w, hh, 0, 0, sc.width, sc.height);
        return sc.toDataURL("image/jpeg", .6);
      } catch { return null; }
    },
    // namen van wie er nu aan het bureau zit
    atDesk: () => (deskFaces() || []).map(f => f.person ? pName(f.person) : "UNKNOWN"),
    // rij foto's in de terminal
    photos(list) {
      if (!list.length) return;
      const row = print("  ", "machine").parentElement;
      for (const src of list) { const im = document.createElement("img"); im.src = src; im.alt = "PHOTO"; im.style.cssText = "height:84px;margin:2px 6px 4px 0;border:1px solid var(--yellow);vertical-align:top"; row.appendChild(im); }
      $("out").scrollTop = $("out").scrollHeight;
    },
    // bestaat niet voor wie er niets mee te maken heeft: zelfde antwoord als bij een tikfout
    unknownCommand() { print(L().unknown, "err"); },
    trusted: () => { const r = currentRole(); return r === "ADMIN"; },
    // regel in de terminal die alleen voor de ADMIN is (wie er stil gezien is). Gaat er een ander zitten, dan is hij onzichtbaar tot de ADMIN er weer alleen zit
    mine(text, cls) { const b = print(text, cls); b.parentElement.classList.add("own"); return b; },
    // de ADMIN is in beeld en er zit niemand anders bij
    nobodyElse: () => adminOnDesk() && !(deskFaces() || []).some(f => f.type !== "ADMIN"),
    // geheim commando: bestaat alleen voor de ADMIN zelf
    secrets: { "/bait": "fake file that photographs whoever opens it", "/cover": "boring spreadsheet over the whole screen", "/guard": "watch an object on your desk", "/typist": "recognize who is typing by rhythm", "/contingency": "lock down and leave a message if I do not see you", "/vault": "secret that only opens with two people" },
    spy(cmd, what, run) { if (decoyActive) return; N.secrets[cmd] = what; UI.commands[cmd] = async args => { if (!N.trusted()) return N.unknownCommand(); return run(args); }; },
    download(name, blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
    pick: (accept, many) => new Promise(r => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = !!many; i.onchange = () => r(many ? [...i.files] : i.files[0] || null); i.oncancel = () => r(many ? [] : null); i.click(); }),
    async copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {} t.remove(); return ok; } },
    // melding van de browser zelf, alleen als dit tabblad niet voor staat en de ADMIN alleen is
    notify(title, body) { try { if (document.hidden && window.Notification && Notification.permission === "granted" && N.nobodyElse()) { const n = new Notification(title, { body, tag: "machine" }); n.onclick = () => { window.focus(); n.close(); }; } } catch {} },
    askNotify() { try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch {} },
    // plek op het scherm <-> plek in het camerabeeld (0-1). Het beeld vult het vlak (object-fit: cover) en staat meestal in spiegelbeeld
    view(f, W, H) {
      const v = f.vid, k = Math.max(W / v.videoWidth, H / v.videoHeight), ox = (W - v.videoWidth * k) / 2, oy = (H - v.videoHeight * k) / 2, c = x => Math.max(0, Math.min(1, x));
      return { to: ([x, y]) => [c(((f.mirror ? W - x : x) - ox) / k / v.videoWidth), c((y - oy) / k / v.videoHeight)], from: ([u, w]) => { const x = u * v.videoWidth * k + ox; return [f.mirror ? W - x : x, w * v.videoHeight * k + oy]; } };
    },
    // een kader ("box") of lijn ("line") slepen op het grote camerabeeld -> { cam, a, b, w, h } of null
    drag(kind, text) {
      return new Promise(done => {
        closeConsole(); closeDossier(); const f = mainFeed, host = $("feed"); if (!f || !f.vid.videoWidth) return done(null);
        const layer = document.createElement("div"); layer.id = "guardSel"; layer.innerHTML = `${kind === "line" ? "<svg><line/></svg>" : "<i></i>"}<span>${escapeHtml(text)}</span>`; host.appendChild(layer); host.classList.add("guarding");
        const el = layer.querySelector(kind === "line" ? "line" : "i"); let a = null;
        const end = r => { removeEventListener("keydown", esc, true); layer.remove(); host.classList.remove("guarding"); done(r); }, esc = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); end(null); } }; addEventListener("keydown", esc, true);
        const at = e => { const r = layer.getBoundingClientRect(); return [Math.max(0, Math.min(r.width, e.clientX - r.left)), Math.max(0, Math.min(r.height, e.clientY - r.top))]; };
        layer.onpointerdown = e => { a = at(e); layer.setPointerCapture(e.pointerId); };
        layer.onpointermove = e => { if (!a) return; const b = at(e); if (kind === "line") ["x1", "y1", "x2", "y2"].forEach((k, i) => el.setAttribute(k, [...a, ...b][i])); else el.style.cssText = `left:${Math.min(a[0], b[0])}px;top:${Math.min(a[1], b[1])}px;width:${Math.abs(a[0] - b[0])}px;height:${Math.abs(a[1] - b[1])}px`; };
        layer.onpointerup = e => { if (!a) return; const v = N.view(f, layer.clientWidth, layer.clientHeight); end({ cam: camKey(f.tag), a: v.to(a), b: v.to(at(e)), w: f.vid.videoWidth, h: f.vid.videoHeight }); };
      });
    },
    // versleutelde opslag voor foto's in IndexedDB: per stuk een beschrijving en een beeld, allebei onleesbaar zonder de sleutel uit localStorage
    box(name, key) {
      const S = crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder(); let k = null; const aes = () => k = k || S.importKey("raw", C.crypt.unb64(key), "AES-GCM", false, ["encrypt", "decrypt"]);
      const db = (how, f) => new Promise((ok, no) => { const q = indexedDB.open(name, 1); q.onupgradeneeded = () => { q.result.createObjectStore("m"); q.result.createObjectStore("p"); }; q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction(["m", "p"], how), r = f(t.objectStore("m"), t.objectStore("p")); t.oncomplete = () => { d.close(); ok(r && r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }; });
      const lock = async s => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, b: await S.encrypt({ name: "AES-GCM", iv }, await aes(), enc.encode(s)) }; }, open = async x => { try { return dec.decode(await S.decrypt({ name: "AES-GCM", iv: x.iv }, await aes(), x.b)); } catch { return null; } };
      return {
        // -> { list: [beschrijving], bad: [sleutels die niet te openen zijn] }
        async all() { const ids = [], raw = []; await db("readonly", a => { a.openCursor().onsuccess = e => { const c = e.target.result; if (c) { ids.push(c.key); raw.push(c.value); c.continue(); } }; }); const list = [], bad = []; for (let i = 0; i < ids.length; i++) { const s = await open(raw[i]); if (s) list.push(JSON.parse(s)); else bad.push(ids[i]); } return { list, bad }; },
        async put(m, img) { const a = await lock(JSON.stringify(m)), b = img && await lock(img); await db("readwrite", (x, y) => { x.put(a, m.id); if (b) y.put(b, m.id); }); },
        async img(id) { const x = await db("readonly", (a, b) => b.get(id)).catch(() => null); return x ? open(x) : null; },
        del: ids => db("readwrite", (a, b) => { for (const i of ids) { a.delete(i); b.delete(i); } }),
      };
    },
    // venster over het scherm; Esc sluit. keep() onwaar = inhoud meteen onzichtbaar; met leave: na 1,5 s helemaal dicht. Zolang het verborgen is, houdt het venster de toetsen vast:
    // anders kwam wat je doortypte in de gewone typregel, waar een ander bij zit. Komt de inhoud terug, dan sta je weer in hetzelfde vak.
    // Knoppen: <button data-a="naam"> roept m.act("naam", knop) aan. draft: half geschreven tekst bewaren, zie drafted() hieronder.
    modal(title, html, { keep, leave, draft } = {}) {
      if (N.open) N.open.close();
      const el = document.createElement("div"); el.id = "spyBox"; el.tabIndex = -1; el.innerHTML = `<div class="in"><div class="hd"><span>${escapeHtml(title)}</span><button data-a="close">ESC</button></div><div class="bd">${html}</div></div>`;
      linkify(el.querySelector(".bd")); let bad = 0, timer = null, field = null; const m = { el, act: null, open: () => el.isConnected, close() { clearInterval(timer); el.remove(); if (N.open === m) { N.open = null; $("in").focus(); } } };
      const hide = on => { if (on === el.classList.contains("hid")) return; if (on) field = el.contains(document.activeElement) ? document.activeElement : null; el.classList.toggle("hid", on); if (on) el.focus(); else if (field && field.isConnected) field.focus(); };
      if (keep) timer = setInterval(() => { bad = keep() ? 0 : bad + 1; hide(bad >= 2); if (leave && bad >= 5) m.close(); }, 300);
      el.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); m.close(); } else if (!e.ctrlKey && !e.altKey && e.key !== "F11") e.stopPropagation(); });
      el.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b) return; if (b.dataset.a === "close") m.close(); else if (m.act) m.act(b.dataset.a, b); });
      const t0 = performance.now(); el.addEventListener("beforeinput", e => { if (e.inputType === "insertLineBreak" && performance.now() - t0 < 300) e.preventDefault(); });      // de Enter van het commando zelf hoort niet in het tekstvak
      document.body.appendChild(el); if (draft) drafted(m, draft); N.open = m; el.focus(); setTimeout(() => { const i = m.open() && el.querySelector("textarea,input"); if (i && !el.contains(document.activeElement.closest("textarea,input"))) i.focus(); }, 0); return m;   // even later: anders komt de Enter van het commando in het tekstvak terecht
    },
  };
  let seen = Date.now(), shut = false;
  setInterval(() => { const now = Date.now(); if (N.nobodyElse() || !people.some(p => p.type === "ADMIN")) { seen = now; shut = false; } else if ((deskFaces() || []).some(f => f.type !== "ADMIN") || now - seen > 20000) shut = true; $("out").classList.toggle("shut", shut); }, 300);
  // de console, een dossier en /review werken met de rechten van wie ze opende. Zit er 4 tellen een ander en die niet, dan gaan ze dicht. Is die binnen 10 minuten terug, dan staan ze er weer.
  // Een gezicht van opzij telt niet: dat kun jij zelf zijn. Met het wachtwoord geopend (TEMP ADMIN) blijft alles staan, want dan herkent ze je niet; tot ze je weer wel ziet
  let other = 0, left = null;
  setInterval(() => {
    const now = Date.now(), l = deskFaces() || [], any = cOpen || dossierOf || reviewOpen, role = currentRole(); if (left && now - left.at > 600000) left = null;
    if (left && role === left.by && !busy && !pendingSecret) {
      const k = left, p = k.file && personById(k.file); left = null; if (any || N.open) return;
      if (k.tab) { openConsole(k.tab, k.by); $("cBody").scrollTop = k.top; } if (k.review) openReview(); if (p) openDossier(p); return;
    }
    if (openBy === "TEMP ADMIN" && role === "ADMIN") openBy = role;
    if (!any || openBy === "TEMP ADMIN" || l.some(f => f.type === "ADMIN" || f.type === openBy) || UI.panel && UI.panel.held()) { other = 0; return; }
    if (l.some(f => f.type && !f.poor)) other += 400; if (other < 4000) return; other = 0;
    left = { at: now, by: openBy, tab: cOpen ? cTab : null, top: $("cBody").scrollTop, file: dossierOf && dossierOf.id, review: reviewOpen }; closeReview(); closeDossier(); closeConsole();
  }, 400);
  // half geschreven tekst (150): Esc per ongeluk, en je opent het venster gewoon weer. Alleen in het geheugen, alleen voor jou, een half uur (core/draft.js).
  // d: { id, cmd: zo open je het venster weer, f: [velden, nooit een wachtwoord], get, set: iets anders dat mee moet, zoals een gekozen foto }. Klaar? Dan roept het venster m.done() aan.
  const D = C.draft.store(), pid = () => { const s = speaker(); return s && s.person ? s.person.id : ""; };
  function drafted(m, d) {
    const q = s => m.el.querySelector(s), by = pid(), old = D.get(d.id, by, Date.now()), shut = m.close; let done = false;
    if (old) {
      for (const s of d.f) if (old.v[s]) q(s).value = old.v[s]; if (old.x && d.set) setTimeout(() => m.open() && d.set(old.x), 0); const min = Math.round((Date.now() - old.at) / 60000), bar = document.createElement("div");
      bar.className = "dr"; bar.innerHTML = `<span>YOUR TEXT IS BACK // ${min < 1 ? "JUST NOW" : min + " MIN AGO"}</span><button data-a="fresh">START EMPTY</button>`; q(".bd").prepend(bar);
      bar.onclick = e => { if (!e.target.closest("button")) return; e.stopPropagation(); for (const s of d.f) q(s).value = ""; if (d.set) d.set(null); D.drop(d.id); bar.remove(); q(d.f[0]).focus(); };
    }
    m.done = () => { done = true; D.drop(d.id); }; m.el.addEventListener("input", () => { done = false; });
    m.close = () => {
      if (m.open() && !done && D.put(d.id, by, Object.fromEntries(d.f.map(s => [s, q(s).value])), Date.now(), d.get && d.get()) && N.nobodyElse()) print(`TEXT KEPT FOR 30 MIN, NOT ON DISK // ${d.cmd} BRINGS IT BACK`, "sys"); shut();
    };
  }
  // commando's die in een venster genoemd worden zijn aan te klikken: het venster gaat dicht en het commando staat klaar
  function linkify(root) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) if (w.currentNode.data.includes("/") && !w.currentNode.parentElement.closest("button,a,textarea,input,select")) l.push(w.currentNode); for (const n of l) { const s = document.createElement("span"); if (cmdLinks(s, n.data)) n.replaceWith(s); } }
  UI.modalOpen = () => !!N.open; UI.closeModal = () => { if (N.open) N.open.close(); };
})();
