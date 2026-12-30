// THE MACHINE // TERUGTYPEN VANAF JE TELEFOON (feature 153): wat je daar typt komt hier binnen, en het antwoord gaat over dezelfde versleutelde lijn terug (ui/contact.js).
// - Op de laptop is er niets van te zien, ook niet in het logboek: daar kan nu iemand anders zitten. Alleen "zeg ..." zet jouw tekst groot op het scherm.
// - Weet ze het zelf (wie is er, wat heb ik gemist, waar ligt mijn tas), dan antwoordt ze meteen. Anders denkt Gemma na, met het beeld van de camera die je op je telefoon bekijkt.
// - Commando's doet ze niet vanaf de telefoon. Wat een zin betekent en wat ze dan zegt: core/reply.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, R = C.reply, K = C.contact, N = UI.north, E = N.E, W = R.words, MIN = 60000; if (decoyActive || !UI.contact) return;
  const admin = () => people.find(p => p.type === "ADMIN"), name = id => { const p = personById(id); return p ? pName(p) : null; }, desk = () => { const f = deskFeed(); return UI.contact.cams().find(c => f && c.t === f.tag); };
  const names = () => people.filter(p => p.type !== "ADMIN").sort((a, b) => ((memory[b.id] || {}).lastSeen || 0) - ((memory[a.id] || {}).lastSeen || 0)).map(pName);      // wie je het laatst zag eerst
  const ctx = () => ({ lang, now: Date.now(), people: people.map(p => ({ id: p.id, name: p.name || pName(p), admin: p.type === "ADMIN" })), cams: feeds.map(f => ({ num: f.num, name: C.talk.norm(camKey(f.tag).replace(/_/g, " ")), desk: f === deskFeed(), main: f === mainFeed })) });

  /* ---------- jouw tekst op het scherm van de laptop ---------- */
  let box = null, typing = 0, left = 0, end = 0, mine = false;
  const close = () => { clearInterval(typing); if (box) box.remove(); box = null; removeEventListener("keydown", key, true); };
  function key(e) { close(); if (!document.body.classList.contains("vigil")) { e.preventDefault(); e.stopPropagation(); } }      // die toets hoeft niet ook nog in de terminal. De wake wil hem wel zien (ui/vigil.js)
  function show(text, to, nl) {
    const a = admin(); close(); box = document.createElement("div"); box.id = "sayBox"; box.innerHTML = `<div><i>${E(to || "")}</i><p style="font-size:${text.length < 40 ? 8 : text.length < 110 ? 5 : 3.2}vw"></p></div><span>${E(a ? pName(a) : "")} // ${N.hm(Date.now())} // ${nl ? "DRUK OP EEN TOETS" : "PRESS A KEY"}</span>`;
    const p = box.querySelector("p"); let i = 0; typing = setInterval(() => { p.textContent = text.slice(0, i += 1); if (i >= text.length) clearInterval(typing); }, 40); box.onclick = close; document.body.append(box); addEventListener("keydown", key, true); left = 60; end = Date.now() + 30 * MIN; mine = !!adminOnDesk();
  }
  // een minuut te lezen, geteld vanaf dat er iemand zit; na een half uur gaat het hoe dan ook weg, en ook als je er zelf weer bent
  setInterval(() => { if (!box) return; const c = desk(); if (!document.hidden && c && (c.who.length || c.un)) left--; if (left <= 0 || Date.now() > end || !mine && adminOnDesk()) close(); }, 1000);

  /* ---------- antwoorden ---------- */
  const kinds = k => k === "ALL" ? ["STRANGER", "NUMBER", "WATCH"] : k ? [k] : [];
  let last = null;      // haar laatste antwoord, voor "zeg dat nog eens"
  const ACT = {
    say(p) {
      if (UI.cover && UI.cover.up()) return W("covered", {}, p.nl); const c = desk(), n = p.p && name(p.p.id); show(p.t, p.to, p.nl);
      return W("said", { who: c ? [...c.who, ...(c.un ? [R.crowd({ who: [], un: c.un }, p.nl)] : [])] : [], miss: n && !(c && c.who.includes(n)) ? n : "", hid: document.hidden }, p.nl);
    },
    // vraag je er zelf om, dan telt wat je eerder IRRELEVANT vond niet meer
    watch: p => p.who.map(q => { UI.watch(q.id, p.on, "PHONE"); if (p.on) K.ask(UI.contact.db(), "WATCH|" + q.id); UI.contact.save(); const at = p.on && UI.camOf(q.id); return W(p.on ? "watch" : "unwatch", { name: name(q.id), at: at ? N.cam(at) : "" }, p.nl); }).join(" "),
    who: p => W("who", { name: p.name, names: names() }, p.nl), help: p => W("help", { tips: R.tips(names(), p.nl) }, p.nl), cannot: p => W("cannot", { tip: p.nl ? `waarschuw me als ${(names()[0] || "Kade").toLowerCase()} er is` : `warn me when ${(names()[0] || "Kade").toLowerCase()} is here` }, p.nl),
    // over een hele soort zwijgen en dat terugdraaien. Wapens, sabotage en bewaakte spullen meldt ze altijd, en na een herstart één keer haar nieuwe adres
    mute(p) { const d = UI.contact.db(); for (const k of kinds(p.k)) K.hush(d, k); UI.contact.save(); return W("mute", { k: p.k, what: p.k && p.k !== "ALL" ? K.about(p.k, null, p.nl) : "" }, p.nl); },
    always(p) { const d = UI.contact.db(), l = kinds(p.k), back = K.quiet(d).some(q => l.includes(q.split("|")[0])); for (const k of l) K.ask(d, k); UI.contact.save(); return W("always", { back }, p.nl); },
    again: p => last || W("again", {}, p.nl),
    now(p) { const f = p.cam && feeds.find(f => f.num === p.cam), l = UI.contact.cams(); return { t: R.scene(f ? l.filter(c => c.t === f.tag) : l, p.nl), cam: f ? f.tag : "" }; },
    where(p) { const x = UI.where.find(p.c), w = x && x.pid && personById(x.pid); return { t: R.place(x, p.nl, { now: Date.now(), on: UI.where.on(), cam: x ? N.cam(x.cam) : "", who: w && w.type !== "ADMIN" ? pName(w) : "" }), img: x && x.img }; },
    expect: p => UI.expect.ask(p.nl, p.p && p.p.id).join("\n"), brief: p => C.query.briefing(UI.world("ADMIN"), { lang: p.nl ? "nl" : "en", name: pName }).slice(1).map(s => s.trim()).join("\n"),
    // zonder tijd erbij: vanaf dat je wegging
    recap(p) { const now = Date.now(), a = admin(), gone = sightings.filter(s => a && s.pid === a.id).reduce((m, s) => Math.max(m, s.e), 0), from = p.h ? now - p.h * 60 * MIN : gone && now - gone > 5 * MIN ? Math.max(gone, now - 72 * 60 * MIN) : now - 8 * 60 * MIN; return R.missed(UI.recapFor("ADMIN", from, now, a && a.id).lines, p.nl).join("\n"); },
    rate: (p, l, q) => judge(q.m, p.v, p.nl), ask: think,
  };
  // in God Mode kijkt Gemma door de camera van je telefoon. Dat gesprek wordt niet bewaard (ui/god.js)
  const front = g => [g.t, ...g.more.filter(s => /^\d+ UNKNOWN$/.test(s))].join(", ");
  async function think(p, l, q) {
    const god = UI.god && UI.god.now(l), a = admin(), r = q.t.length < 160 && UI.answer.reply(q.t, "ADMIN", a && a.id); if (r) return { t: r.text, img: r.pid && r.ts && (memory[r.pid] || {}).photo };
    const facts = UI.factsFor(q.t, "ADMIN"), scene = (god ? `IN FRONT OF THEIR PHONE: ${front(god)} // ` : "") + R.scene(UI.contact.cams(), p.nl); if (!model) return [W("noai", {}, p.nl), scene, ...facts.split("\n").slice(1).map(s => s.replace(/^- /, "").toUpperCase()).filter(s => s && !/^(?:IN VIEW RIGHT NOW|RECENT EVENTS)\b/.test(s)).slice(0, 4)].join("\n");      // wie er is staat al in scene, en regels uit het logboek zijn op een telefoon niet te lezen
    const f = feeds.find(f => f.tag === l.cam), pic = p.look && modelHasVision ? god ? C.crypt.b64(god.shot) : f ? UI.contact.still(f).split(",")[1] : "" : "", m = !god && UI.contact.db().log.find(m => m.id === q.m), chat = god ? god.chat : a ? mem(a).chat : [], stop = new AbortController(), to = setTimeout(() => stop.abort(), MIN); let t = "";
    const messages = [{ role: "system", content: R.prompt(T[p.nl ? "nl" : "en"].prompt, { scene, msg: m && `${K.hm(m.ts)} ${[m.text, m.sub, ...m.more].filter(Boolean).join(" // ")}`, cam: god ? "the camera of their phone" : f ? `camera ${N.cam(f.tag)}` : "", look: !!pic, time: new Date().toLocaleString(p.nl ? "nl-NL" : "en-GB"), facts }) }, ...chat.slice(-8).map(({ role, content }) => ({ role, content })), { role: "user", content: q.t, ...(pic ? { images: [pic] } : {}) }];
    try { const x = await fetch(OLLAMA + "/api/chat", { method: "POST", signal: stop.signal, body: JSON.stringify({ model, stream: false, options: { num_predict: 160 }, messages }) }); if (x.ok) t = R.tidy(((await x.json()).message || {}).content); } catch (e) { console.warn("antwoord naar de telefoon", e); } finally { clearTimeout(to); }
    if (!t) return `${W("late", {}, p.nl)}\n${scene}`; const ts = Date.now(); chat.push({ role: "user", content: q.t, ts }, { role: "assistant", content: t, ts }); chat.splice(0, Math.max(0, chat.length - CHAT_KEEP)); if (a && !god) saveMemory(); return t;      // hetzelfde gesprek als aan het bureau
  }
  const judge = (id, v, nl) => { const r = K.learn(UI.contact.db(), id, v); UI.contact.save(); return R.rated(r, v, k => K.about(k, name, nl), nl); };

  /* ---------- de lijn ---------- */
  // dezelfde vraag kan twee keer binnenkomen als de lijn even weg was: dan is er toch maar één antwoord
  const done = new Map(); let need = null;      // need: ze vroeg net iets terug (core/reply.js)
  async function answer(l, q) {
    const p = R.plan(q.t, { ...ctx(), need: need && Date.now() - need.at < 10 * MIN ? need.k : "" }); if (!p) return null; const k = { what: "say", who: "watch", cannot: "watch" }[p.id]; need = k ? { k, at: Date.now() } : null; let o = null; try { const g = R.who(q.t) && UI.god && UI.god.now(l), f = g ? () => [g.t, g.s, ...g.more].filter(Boolean).join("\n") : ACT[p.id]; o = f ? await f(p, l, q) : W(p.id, {}, p.nl); } catch (e) { console.error("antwoord naar de telefoon", e); o = W("late", {}, p.nl); }
    if (typeof o === "string") o = { t: o }; last = o; const re = { id: q.id, t: o.t, nl: p.nl }; if (typeof o.img === "string" && o.img.startsWith("data:image/") && o.img.length < 120000) re.img = o.img; if (o.cam) re.cam = o.cam; if (p.id === "rate" && q.m) re.v = [q.m, p.v]; return re;
  }
  UI.contact.plug({
    hello: () => ({ tips: R.tips(names(), lang === "nl") }),
    hear(l, m) {
      if (m.do === "type") warmAI(); if (m.rate) UI.contact.say(l, { rated: { id: m.rate.id, v: m.rate.v, t: judge(m.rate.id, m.rate.v, lang === "nl") } }); if (!m.say) return; const q = m.say;
      if (!done.has(q.id)) { done.set(q.id, answer(l, q)); if (done.size > 60) done.delete(done.keys().next().value); } done.get(q.id).then(re => { if (re) UI.contact.say(l, { re }); });
    },
  });
  UI.reply = { show, close, up: () => !!box, plan: t => R.plan(t, ctx()) };
})();
