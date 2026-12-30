// THE MACHINE // VOORSPELLEN MET EEN RAPPORTCIJFER (155): wie ze vandaag verwacht, of het klopte, en hoe goed ze daarin is. Rekenwerk en teksten: core/expect.js.
// - De eerste keer dat ze op een dag (vanaf 04:00) aanstaat kijkt ze de vorige lijst na en zet ze een nieuwe vast. Daarna verandert die niet meer, ook niet als de dagstart uit staat.
// - Van elke regel komt een vingerafdruk in het verzegelde logboek, zonder namen. Is een regel later veranderd, dan zegt ze dat en telt hij niet mee.
// - Alleen te zien als jij alleen aan je bureau zit: in de dagstart, op OVERVIEW en met /expect. Komt er iemand bij, dan is de tekst weg. Een ander krijgt wat /expect altijd al liet zien: wie er dit uur meestal is.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, X = C.expect, N = UI.north, E = N.E, KEY = "machine.expect", nlNow = () => lang === "nl";
  if (simActive || decoyActive) return;
  let st = store.get(KEY, null), minute = Date.now(), bad = 0; if (!st || typeof st !== "object" || Array.isArray(st)) st = null; const save = () => store.set(KEY, st);
  const TX = { today: ["TODAY I EXPECT", "VANDAAG VERWACHT IK"], alone: ["WHO I EXPECT TODAY ONLY SHOWS WHEN YOU ARE ALONE AT YOUR DESK.", "WIE IK VANDAAG VERWACHT ZIE JE ALLEEN ALS JE ALLEEN AAN JE BUREAU ZIT."] }, t = (k, nl) => TX[k][nl ? 1 : 0];

  /* ---------- vastzetten en nakijken ---------- */
  const sealed = () => st && st.seal && UI.S.events.find(e => e.ts === st.seal && e.kind === "EXPECT" && /SEALED/.test(e.text)), ok = x => { const e = sealed(); return !e || e.text.includes(X.mark(st.day, x)); };      // is de regel uit het logboek al opgeruimd, dan valt er niets meer te vergelijken
  const since = p => { const f = (memory[p.id] || {}).firstSeen; return f ? C.today.day(f) : undefined; }, world = () => ({ now: Date.now(), sightings, hist: UI.S.hist, up: UI.S.up, ok });
  const date = day => new Date(X.time(day, 16)).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toUpperCase(), log = text => UI.emit("SYSTEM", 0, text, { kind: "EXPECT" });
  // is de lijst van vandaag er? Zo niet, dan maakt ze hem nu
  function ensure() {
    if (!terminalReady || UI.storeFrozen) return false; if (st && st.day === C.today.day(Date.now())) return true;
    try {
      const was = st && st.day, next = X.roll(st, { ...world(), people: people.map(p => ({ id: p.id, admin: p.type === "ADMIN", since: since(p) })) }), s = X.score(next.past); st = next;
      if (s && s.day === was && s.n) log(`PREDICTIONS OF ${date(s.day)} CHECKED // ${s.ok} OF ${s.n} RIGHT`);
      if (st.list.length) { const e = log(`PREDICTIONS SEALED // ${st.list.length} FOR ${date(st.day)} // ${st.list.map(x => X.mark(st.day, x)).join(" ")}`); if (e) st.seal = e.ts; } save(); UI.persist(); return true;
    } catch (e) { console.error("EXPECT", e); return false; }
  }
  setInterval(() => {
    if (!ensure()) return; const now = Date.now(); if (now - minute < 60000) return; minute = now;
    if (!feeds.length) { const s = Math.floor(X.slot(st.day, now)); st.blind = { ...st.blind, [s]: (st.blind && st.blind[s] || 0) + 1 }; save(); }                       // geen eigen camera: dan kijkt ze niet
  }, 2000);

  /* ---------- laten zien ---------- */
  const name = pid => { const p = personById(pid); return !p ? undefined : p.type === "ADMIN" ? null : pName(p); }, view = nl => X.tell(st, { ...world(), nl, name });
  const mine = () => { if (!N.trusted() || !N.adminAlone() || !ensure()) return false; bad = 0; document.body.classList.remove("xpOff"); return true; };
  const safe = (f, or) => (...a) => { try { return f(...a); } catch (e) { console.error("EXPECT", e); return or ? or(...a) : ""; } };      // gaat hier iets mis, dan openen de dagstart en OVERVIEW gewoon zonder
  const color = pid => { const p = personById(pid); return p ? (TYPES[p.type] || TYPES.IRRELEVANT).color : ""; }, done = r => r.cls !== "sys";
  // in de dagstart: alleen wat al vaststaat krijgt een uitslag
  const html = safe(() => {
    if (!ensure()) return ""; const nl = nlNow(), v = view(nl); return `<h3>${t("today", nl)}</h3>${v.list.length ? `<div class="xpG">${v.list.map(r => `<b>${E(r.who)}</b><span>${E(r.what)}</span><i>${r.p}</i>${done(r) ? `<em class="${r.cls}">${E(r.note)}</em>` : ""}`).join("")}</div>` : `<div class="ax">${E(v.none)}</div>`}<div class="ax xpS">${[v.score, ...v.grade].filter(Boolean).map(E).join("<br>")}</div>`;
  });
  // op OVERVIEW: met achter elke regel hoe het ervoor staat
  const hours = UI.expectedHtml || (() => ""); UI.expectedHtml = safe(role => {
    if (role !== "ADMIN" || !mine()) return hours(role); const nl = nlNow(), v = view(nl), C2 = { ok: "var(--green)", warn: "var(--yellow)", err: "var(--red)" };
    return `<div class="xp"><div class="sub" style="margin-top:8px">${t("today", nl)}</div>${v.list.map(r => `<div class="row p" data-pid="${r.pid}" data-file="1" title="OPEN FILE"><span class="m" style="color:${color(r.pid)}">${E(r.who)} <span style="color:var(--grey)">${E(r.what)} // ${r.p}</span></span><span class="v"${C2[r.cls] ? ` style="color:${C2[r.cls]}"` : ""}>${E(r.note)}</span></div>`).join("") || `<div class="sub">${E(v.none)}</div>`}<div class="sub" style="margin-top:6px">${[v.score, v.grade.join(" ")].filter(Boolean).map(E).join("<br>")}</div></div>`;
  }, hours);
  const put = (text, cls) => { print(text, cls).parentElement.classList.add("xp"); };
  // l = alle regels die eronder of erboven staan: kolommen niet breder dan nodig, dan past de uitslag er meestal nog achter
  const lines = (rows, l) => { const w = k => Math.max(...l.map(r => r[k].length)) + 2; for (const r of rows) put(`  ${r.who.padEnd(w("who"))}${r.what.padEnd(w("what"))}${r.p.padStart(4)}   ${r.note}`, { ok: "ok", warn: "warn", err: "err" }[r.cls] || "machine"); };
  const old = UI.commands["/expect"]; UI.commands["/expect"] = async args => {
    const nl = nlNow(), q = args.join(" ").trim(), p = q ? resolvePerson(args).p : null; if (!N.trusted()) return old(args);
    if (!mine()) { if (!q) await old(args); print(t("alone", nl), "warn"); return; }
    if (q && !p) { print(nl ? `DIE KEN IK NIET: ${q.toUpperCase()}` : `I DO NOT KNOW ${q.toUpperCase()}`, "err"); return; }
    const v = view(nl); if (p && p.type !== "ADMIN") { const l = v.list.filter(r => r.pid === p.id); if (l.length) lines(l, l); else put(X.why(st.days, { id: p.id, since: since(p) }, pName(p), nl), "machine"); return; }
    const all = [...v.list, ...v.past]; put(t("today", nl), "ok"); if (v.list.length) lines(v.list, all); else put(`  ${v.none}`, "machine"); if (v.score) { put(v.score, "ok"); lines(v.past, all); } put(v.grade.join("   "), "ok"); if (v.list.length) put(v.fixed, "sys");
  };
  // komt er iemand bij, dan is alles hiervan weg uit de terminal en van OVERVIEW; ben je weer alleen, dan staat het er weer
  setInterval(() => { if (!document.querySelector(".xp")) return; bad = N.adminAlone() ? 0 : bad + 1; if (!bad || bad > 1) document.body.classList.toggle("xpOff", bad > 1); }, 300);
  // dezelfde lijst in losse regels, voor de telefoon van de ADMIN (ui/reply.js). id: alleen over deze persoon
  const ask = (nl, id) => {
    if (!ensure()) return []; const v = view(nl), p = personById(id), one = p && p.type !== "ADMIN" ? p : null, l = one ? v.list.filter(r => r.pid === one.id) : v.list;
    return l.length ? [...(one ? [] : [t("today", nl)]), ...l.map(r => `${r.who} ${r.what} (${r.p})`)] : [one ? X.why(st.days, { id: one.id, since: since(one) }, pName(one), nl) : v.none];
  };
  UI.expect = { ensure, html, view, ask, st: () => st };
})();
