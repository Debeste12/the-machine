// THE MACHINE // VRAGEN EN TERUGDRAAIEN (145). Rekenwerk: core/undo.js.
// - Eén open vraag tegelijk: "ja" of "nee", of een antwoord in woorden ("welke?"). Typen, klikken, knikken en inspreken mag allemaal. Een ander kan niet voor jou antwoorden.
// - "maak dat ongedaan" draait terug wat jij het laatst deed: een notitie, een naam, een herinnering, een bericht, een schakelaar. Ze zegt erbij wat.
// Moet na ui/talk.js laden: een antwoord op haar vraag gaat voor alles.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, T = C.talk, ASK_MS = 45000, st = C.undo.stack(), y = (nl, e, n) => nl ? n : e;
  const me = () => { const s = speaker(); return s && s.person ? s.person.id : currentRole(); }, lock = f => async (...a) => { const b = busy; busy = true; try { return await f(...a); } finally { busy = b; } };

  /* ---------- één open vraag ---------- */
  let cur = null, card = null;
  const closeCard = () => { if (card && UI.card.state() === card) UI.card.close(); card = null; };
  function cancel() { const q = cur; cur = null; closeCard(); return !!q; }
  async function answer(q, k) { if (cur !== q) return; cancel(); if (k === "yes") await q.yes(); else if (q.no) await q.no(); else print(y(q.nl, "LEAVING IT AS IT IS.", "IK LAAT HET ZO."), "machine"); }
  // q: { yes, no?, title?, name?, sub?, yesText?, noText? } en/of { text: async regel -> true als het een antwoord was }, met nl, ms en may (mag dit nu nog?)
  function open(q) {
    cancel(); cur = q; q.until = Date.now() + (q.ms || ASK_MS); q.by = me(); if (!q.yes) return q;
    const tap = k => () => { card = null; if (cur === q && !busy) answer(q, k); };
    UI.card.push(card = { title: q.title || y(q.nl, "ARE YOU SURE?", "ZEKER WETEN?"), name: q.name || "", sub: q.sub || "", yes: tap("yes"), no: tap("no"), yesText: q.yesText || y(q.nl, "YES", "JA"), noText: q.noText || y(q.nl, "NO", "NEE"), ms: q.ms || ASK_MS, still: () => cur === q }); return q;
  }
  UI.ask = { open, cancel, state: () => cur };
  // "zeker weten?" vanuit index.html, bijvoorbeeld bij /exit. text: [en, nl]
  UI.confirm = (text, yes) => { const nl = lang === "nl", q = text[nl ? 1 : 0]; print(`${q}   ${y(nl, "(yes / no)", "(ja / nee)")}`, "warn"); open({ nl, title: q, yes: lock(yes) }); return true; };
  const typed = UI.typed; UI.typed = t => { if (String(t).startsWith("/")) cancel(); return typed ? typed(t) : undefined; };       // een commando ertussen: de vraag telt niet meer

  /* ---------- ongedaan maken ---------- */
  // label: [en, nl]. run: terugdraaien; geeft false als dat niet meer kan
  UI.undoable = (label, run) => { st.push({ label, run, by: me() }, Date.now()); };
  const back = lock(async (x, nl) => { const r = await x.run(nl); if (r !== "said") print(r === false ? `${y(nl, "TOO LATE TO UNDO", "DIT KAN NIET MEER TERUG")} // ${x.label[nl ? 1 : 0]}` : `${y(nl, "UNDONE", "TERUGGEDRAAID")} // ${x.label[nl ? 1 : 0]}`, r === false ? "warn" : "ok"); });
  async function undo(nl) {
    const now = Date.now(), own = st.peek(me(), now), gone = UI.forgotten && UI.forgotten(), x = gone && (!own || gone.at > own.at) ? gone : own;
    if (!x) { if (UI.talk && await UI.talk.undoScene(nl)) return; await typeOut(y(nl, "THERE IS NOTHING TO UNDO.", "ER IS NIETS OM TERUG TE ZETTEN.")); return; }
    const sure = (z, go) => { const what = `${z.label[nl ? 1 : 0]} // ${ago(z.at)}`; print(`${y(nl, "UNDO THIS?", "DIT TERUGDRAAIEN?")} // ${what}   ${y(nl, "(yes / no)", "(ja / nee)")}`, "warn"); open({ nl, title: y(nl, "UNDO THIS?", "DIT TERUGDRAAIEN?"), name: z.label[nl ? 1 : 0], sub: ago(z.at), yes: go }); };
    // dat laatste kan ze niet terugdraaien: dat zeggen, en niet stiekem iets ouders terugzetten
    if (x.fixed) { let z = x; do { st.take(me(), now); z = st.peek(me(), now); } while (z && z.fixed); print(`${y(nl, "I CANNOT UNDO THIS", "DIT KAN IK NIET TERUGDRAAIEN")} // ${x.label[nl ? 1 : 0]}`, "warn"); if (z) sure(z, () => back(st.take(me(), Date.now()), nl)); return; }
    const go = () => back(x === gone ? gone : st.take(me(), Date.now()), nl); if (x.old) sure(x, go); else await go();
  }
  UI.undo = { back: undo, list: () => st.list() };

  /* ---------- wat je zelf typt ---------- */
  const full = text => { const w = C.bundle.expand(text.trim(), ALIAS).split(/\s+/), b = w[0].toLowerCase(); return [ALIAS[b] || b, ...w.slice(1)].join(" "); }, NEVER = ["THIS CANNOT BE UNDONE. GO AHEAD?", "DIT KAN NIET TERUG. DOORGAAN?"];
  // is dit weg = weg, dan eerst vragen. Schakelaars onthouden hoe het stond, zodat ze terug kunnen
  UI.tracked = async (text, go) => {
    const N = UI.north, c = full(text), b = c.split(" ")[0], nl = lang === "nl", may = N.secrets[b] ? N.trusted() : mayRun(currentRole(), b), lose = may && UI.loses ? UI.loses(c, nl) : "", K = UI.talk;
    const run = async () => {
      const was = K ? K.state(c) : null, top = st.list().at(-1); await go(); const now = was == null ? null : K.state(c), u = now != null && now !== was ? K.inverse(c, was) : [];
      if (u.length) UI.undoable([0, 1].map(nl => [c, T.what(c, !!nl).toUpperCase()].filter(Boolean).join(" // ")), async () => { if (K.state(c) !== now) return false; for (const x of u) await K.quiet(x); });
      else if (may && C.undo.fixed(c) && st.list().at(-1) === top) st.push({ label: N.secrets[b] ? ["WHAT YOU DID LAST", "WAT JE NET DEED"] : [c, c], fixed: true, by: me(), run: () => false }, Date.now());
    };
    if (!lose && !(may && C.undo.risky(c))) return run();
    const who = c.slice(b.length + 1), W = /^(?:all|alles)$/i.test(who) ? y(nl, "EVERYONE", "IEDEREEN") : who.toUpperCase(), q = lose ? y(nl, `ERASE ${W}?`, `${W} WISSEN?`) : NEVER[nl ? 1 : 0];
    print(`${q}   ${lose ? lose + "   " : ""}${y(nl, "(yes / no)", "(ja / nee)")}`, "warn"); open({ nl, name: q, sub: lose, yes: lock(run) });
  };

  const prev = UI.say;
  UI.say = async (text, role) => {
    const q = cur; if (q && (Date.now() > q.until || q.by !== me() || q.may && !q.may())) cancel();
    else if (q) { const k = q.yes && T.answer(text); if (k) { await answer(q, k); return true; } cancel(); if (q.text && await q.text(text)) return true; }
    if (T.undo(text)) { await undo(lang === "nl"); return true; }
    return prev ? prev(text, role) : false;
  };
})();
