// THE MACHINE // DEAD DROP (feature 34): een geheim bericht voor één persoon.
// - /drop jan De sleutel ligt onder de mat.   (ADMIN, TEMP ADMIN en ANALOG INTERFACE; --for 30m|12h|3d, standaard 7 dagen)
// - Zit Jan 2 s als enige achter het bureau (aloneAtDesk() in index.html), dan vult een zwart kader het scherm en typt
//   het bericht letter voor letter uit. Na 20 s of Enter is het weg en is de tekst echt gewist; het LOG zegt alleen DROP DELIVERED.
// - Komt er iemand anders bij, dan klapt het kader meteen dicht. Was het nog niet gelezen, dan blijft de drop staan.
// - /drop = je eigen openstaande drops (zonder tekst), /drop <nr> off = intrekken.
// - Haakjes voor feature 50: HOOK("dropShown", drop, feed) en HOOK("dropClosed", drop, how), how = enter|timeout|gone|intruder.
// Rekenwerk: core/drops.js.
(function () {
  "use strict";
  const UI = window.MachineUI, D = MachineCore.drops;
  const KEY = "machine.drops", TICK_MS = 250, INTRUDER_MS = 500, GONE_MS = 3000, TYPE_MS = 35;
  let st = D.prune(D.sanitize(store.get(KEY, null)), Date.now());
  const save = () => { st = D.prune(st, Date.now()); store.set(KEY, { seq: st.seq, list: st.list }); };

  /* ---------- het kader ---------- */
  const css = document.createElement("style");
  css.textContent = `
  #dropBox { position: fixed; inset: 0; z-index: 9000; background: #000; display: none; align-items: center; justify-content: center; font-family: var(--hud); }
  #dropBox.on { display: flex; }
  #dropBox .frame { width: min(900px, 86vw); border: 2px solid var(--white); padding: 34px 40px 26px; box-shadow: 0 0 30px rgba(242,242,242,.15); }
  #dropBox .hd { color: var(--yellow); letter-spacing: .12em; font-size: 15px; min-height: 1.3em; text-shadow: 0 0 6px rgba(245,217,10,.4); }
  #dropBox .msg { color: var(--white); font-size: 28px; line-height: 1.45; margin: 26px 0 30px; white-space: pre-wrap; word-wrap: break-word; min-height: 1.45em; }
  #dropBox .cur { display: inline-block; width: .55em; height: 1em; background: var(--white); vertical-align: -3px; animation: blink 1s steps(2) infinite; }
  #dropBox .bar { height: 3px; background: #222; }
  #dropBox .bar i { display: block; height: 100%; width: 100%; background: var(--white); }
  #dropBox .ft { margin-top: 10px; color: #777; font-size: 12px; letter-spacing: .1em; }`;
  document.head.appendChild(css);
  const box = document.createElement("div");
  box.id = "dropBox";
  box.innerHTML = `<div class="frame"><div class="hd"></div><div class="msg"></div><div class="bar"><i></i></div><div class="ft">[ENTER] CLOSE // THIS MESSAGE WILL BE ERASED</div></div>`;
  document.body.appendChild(box);
  const hd = box.querySelector(".hd"), msg = box.querySelector(".msg"), bar = box.querySelector(".bar i");

  let show = null;   // { drop, feed, pid, typing, end, badSince, goneSince }
  // letter voor letter, maar op de klok: een drukke pc (herkenning) maakt het typen niet trager
  async function typeInto(el, text, token) {
    const cur = document.createElement("span"); cur.className = "cur";
    const t0 = performance.now();
    for (;;) {
      if (show !== token) return false;               // intussen dicht
      const i = Math.min(text.length, Math.floor((performance.now() - t0) / TYPE_MS) + 1);
      el.textContent = text.slice(0, i); el.appendChild(cur);
      if (i >= text.length) break;                    // meteen verder (geen wachttijd meer: anders telt Enter als "niet uitgetypt")
      await sleep(TYPE_MS);
    }
    cur.remove();
    return true;
  }
  async function open(drop, feed) {
    const tok = show = { drop, pid: drop.to, feed, end: 0, badSince: 0, goneSince: 0 };
    hd.textContent = ""; msg.textContent = ""; bar.style.transition = "none"; bar.style.width = "100%";
    box.classList.add("on");
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    HOOK("dropShown", drop, feed);
    if (!(await typeInto(hd, D.header(drop), tok))) return;
    await sleep(400);
    if (!(await typeInto(msg, drop.text, tok))) return;
    D.typed(st, Date.now());                          // zelfde taak als de laatste letter: Enter kan hier niet tussen komen
    tok.end = Date.now() + D.OPT.showMs;
    void bar.offsetWidth;
    bar.style.transition = `width ${D.OPT.showMs}ms linear`; bar.style.width = "0%";
  }
  function shut(how) {
    if (!show) return;
    const s = show; show = null;
    hd.textContent = ""; msg.textContent = "";                       // tekst meteen van het scherm
    box.classList.remove("on");
    const r = D.close(st, how, Date.now());
    save();
    if (!r) return;
    const extra = HOOK("dropClosed", r.drop, how);                   // feature 50 kan iets achter de logregel plakken
    if (r.delivered && UI.emit) UI.emit("ACCESS", 1, D.logText(r.drop) + (typeof extra === "string" ? extra : ""), { kind: "DROP", pid: r.drop.to });
    if (!r.delivered) debugLog(`DROP #${r.drop.nr} INTERRUPTED (${how})`);
    $("in").focus();
  }
  // Enter sluit het kader (en gaat niet naar de terminal)
  document.addEventListener("keydown", e => {
    if (!show || (e.key !== "Enter" && e.key !== "Escape")) return;
    e.preventDefault(); e.stopImmediatePropagation();
    shut("enter");
  }, true);

  /* ---------- wie zit er aan het bureau ---------- */
  function aloneNow() {
    if (typeof aloneAtDesk !== "function") return null;
    const l = deskFaces();
    if (!l || l.length !== 1 || !l[0].person) return null;
    const p = l[0].person;
    return aloneAtDesk(p) ? { pid: p.id, type: p.type } : null;
  }
  function tick() {
    if (!terminalReady) return;
    const now = Date.now();
    if (show) {
      // ontvanger nog alleen? iemand erbij = meteen dicht, ontvanger even niet herkend = pas na 3 s dicht
      // ontvanger erbij maar niet meer alleen, of iemand anders zit er = indringer; niemand te zien = weg
      const l = deskFaces() || [], p = personById(show.pid), here = !!p && l.some(x => x.person === p);
      const intruder = here ? !aloneAtDesk(p) : l.length > 0;
      show.badSince = intruder ? show.badSince || now : 0;
      show.goneSince = !intruder && !here ? show.goneSince || now : 0;
      if (show.badSince && now - show.badSince >= INTRUDER_MS) return shut("intruder");
      if (show.goneSince && now - show.goneSince >= GONE_MS) return shut("gone");
      if (show.end && now >= show.end) return shut("timeout");
      return;
    }
    if (st.list.some(d => d.state === "waiting" && d.exp <= now)) { D.expire(st, now); save(); }
    if (mode === "STANDBY" || (typeof pendingSecret !== "undefined" && pendingSecret)) { st.cand = null; return; }
    const r = D.step(st, { alone: aloneNow() }, now);
    if (r.show) { save(); open(r.show, deskFeed()); }
  }
  setInterval(tick, TICK_MS);
  if (UI.hourly) UI.hourly.push(now => { D.expire(st, now); save(); });

  /* ---------- de tekst van /drop komt niet in de terminal ---------- */
  UI.echo = text => {
    const w = String(text || "").trim().split(/\s+/), c = (ALIAS[(w[0] || "").toLowerCase()] || (w[0] || "").toLowerCase());
    if (c !== "/drop" || w.length < 3) return undefined;
    if (/^\d+$/.test(w[1]) && w.length === 3) return undefined;     // /drop 2 off
    const r = resolvePerson(D.parse(w.slice(1)).words);
    return `${w[0]} ${r.p ? pName(r.p) + " " : ""}${"\u2022".repeat(8)}`;   // alleen ontvanger, nooit de tekst
  };

  /* ---------- /drop ---------- */
  function sender() {
    const role = currentRole(), sp = speaker(), p = sp && sp.person;
    return { role, name: role === "TEMP ADMIN" || !p ? (role === "TEMP ADMIN" ? "ADMIN" : role) : pName(p) };   // sudo = namens de ADMIN
  }
  UI.commands["/drop"] = async args => {
    const { role, name } = sender();
    if (!D.maySend(role)) { print(denied(role), "err"); return; }
    const a0 = (args[0] || "").toLowerCase();
    // /drop = lijst
    if (!args.length) {
      const l = D.openList(st, name, role);
      if (!l.length) { print("NO OPEN DROPS.   (/drop <name> <message> [--for 3d])", "ok"); return; }
      print(`OPEN DROPS // ${l.length}   (/drop <nr> off = revoke)`, "ok");
      D.listLines(l).forEach(x => print(x, "machine"));
      return;
    }
    // /drop 2 off
    if (/^#?\d+$/.test(a0) && ["off", "uit", "weg", "cancel"].includes((args[1] || "").toLowerCase())) {
      const old = st.list.find(x => x.nr === +a0.replace("#", "")), text = old && old.text, d = D.revoke(st, a0.replace("#", ""), name, role);
      if (!d) { print(`NO OPEN DROP #${a0.replace("#", "")} OF YOURS`, "err"); return; }
      save(); print(`DROP #${d.nr} FOR ${d.toName} REVOKED // ERASED`, "ok");
      UI.undoable([`MESSAGE FOR ${d.toName} WITHDRAWN`, `BERICHT VOOR ${d.toName} INGETROKKEN`], () => { if (!st.list.includes(d) || d.exp <= Date.now()) return false; d.state = "waiting"; d.text = text; delete d.closedAt; save(); });      // de tekst staat tot dan alleen in het werkgeheugen
      debugLog(`DROP #${d.nr} REVOKED`);
      return;
    }
    const p = D.parse(args);
    if (p.err) { print(p.err, "err"); return; }
    const r = resolvePerson(p.words);
    if (!r.p) { print(`UNKNOWN SUBJECT: ${(p.words[0] || "").toUpperCase()} // /drop <name> <message>`, "err"); return; }
    const text = r.rest.join(" ");
    if (!text) { print("NO MESSAGE // /drop <name> <message>", "err"); return; }
    let d;
    try { d = D.create(st, { to: r.p.id, toName: pName(r.p), from: name, fromType: role, text, now: Date.now(), forMs: p.forMs }); }
    catch (e) { print(e.message, "err"); return; }
    save();
    UI.undoable([`MESSAGE FOR ${d.toName}`, `BERICHT VOOR ${d.toName}`], () => { if (d.state !== "waiting" || UI.drops.showing() === d) return false; D.revoke(st, d.nr, name, role); save(); });      // al gelezen: dan kan het niet meer
    print(`${D.storedLine(d)}${D.blocked(r.p.type) ? ` // NOTE: ${r.p.type} WILL NOT RECEIVE IT` : ""}`, "ok");   // meteen, niet uittypen: kort in beeld
    debugLog(`DROP #${d.nr} STORED`);   // niet in het LOG of de ANALYSIS FEED: de ontvanger mag niet zien dat er iets klaarligt
  };

  UI.drops = { state: () => st, showing: () => show && show.drop, close: shut };   // voor tests en feature 50
})();
