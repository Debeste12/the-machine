// THE MACHINE // VELDTEST MET JE TELEFOON (153 en 155): alles wat alleen op een echte telefoon te proberen is, stap voor stap. Begint met /fieldtest of met de knop op de pagina CONTACT (F1).
// - Niets is nagedaan: berichten gaan echt via Apple of Google, het beeld komt van je eigen camera's, en ze meet zelf hoe lang alles duurt. Alleen wat zij niet kan weten vraagt ze.
// - Van wat je typt en van wie ze ziet onthoudt ze hiervoor alleen tijden. In het verslag staan geen namen, foto's of adressen. Wat goed genoeg is: core/fieldtest.js.
// - Kijkt er iemand mee, dan is het venster leeg: er staat soms een QR-code in waarmee je een telefoon koppelt.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, K = C.contact, T = C.fieldtest, N = UI.north, Q = UI.contact, MIN = 60000; if (decoyActive || !Q) return;      // de nep-Machine weet van niets
  const nl = () => lang === "nl", y = (e, n) => nl() ? n : e, sub = () => (Q.db().phone || {}).sub, line = () => [...Q.lines().values()].filter(l => l.me && l.cams).sort((a, b) => b.last - a.last)[0];

  // een los gezicht dat ze even niet herkent ben je meestal zelf, gebukt over je telefoon. Dat telt pas na een minuut als iemand anders
  let me = 0; const keep = () => { const l = deskFaces() || [], now = Date.now(); if (N.adminAlone()) me = now; return !l.length || l.length === 1 && (l[0].type === "ADMIN" || !l[0].person && now - me < MIN); };

  /* ---------- meeluisteren op de lijn, alleen hoe laat ---------- */
  // tape: { typed: [{ id, at: wanneer getypt, ai: moet Gemma hierover nadenken, re: wanneer beantwoord, late, noai }], in: wanneer de laatste foto van je telefoon kwam, saw: [{ at, in, n: gezichten, me: jij erbij, fast: rechtstreeks }] van God Mode }
  let tape = null; const starts = (t, k) => [false, true].some(n => String(t).startsWith(C.reply.words(k, {}, n)));
  Q.plug({ hear(l, m) { if (tape && m.see) tape.in = Date.now(); if (!tape || !m.say || tape.typed.some(x => x.id === m.say.id)) return; const p = UI.reply.plan(m.say.t); tape.typed.push({ id: m.say.id, at: Date.now(), ai: !!p && p.id === "ask" }); } });
  const say0 = Q.say; Q.say = (l, o, direct) => {
    if (tape && o.re) { const x = tape.typed.find(x => x.id === o.re.id); if (x && !x.re) Object.assign(x, { re: Date.now(), late: starts(o.re.t, "late"), noai: starts(o.re.t, "noai") }); }
    if (tape && o.saw && o.saw.b) { const a = people.find(p => p.type === "ADMIN"); tape.saw.push({ at: Date.now(), in: tape.in, n: o.saw.b.length, me: !!a && o.saw.who.includes(pName(a)), fast: !!direct && !!l.chan && l.chan.readyState === "open" }); if (tape.saw.length > 600) tape.saw.shift(); }
    return say0(l, o, direct);
  };

  /* ---------- hulp bij de stappen ---------- */
  const until = async (go, f) => { let v; while (go() && !(v = f())) await sleep(120); return v || null; }, ol = l => `<ol>${l.map(s => `<li>${N.E(s)}</li>`).join("")}</ol>`, YES = () => [["yes", y("YES", "JA")], ["no", y("NO", "NEE")]];
  // de pagina op de telefoon moet open zijn voor wat er nu komt
  async function open(go, ui) { if (line()) return true; ui.todo(["OPEN THE MACHINE ON YOUR PHONE", "OPEN THE MACHINE OP JE TELEFOON"]); return !!await until(go, line); }
  // de telefoon op slot: de pagina zegt gedag als hij dichtgaat. Was die al dicht, dan zegt de ADMIN het zelf
  async function locked(go, say, ui) {
    const had = !!line(); ui.todo(["LOCK YOUR PHONE AND LAY IT DOWN", "VERGRENDEL JE TELEFOON EN LEG HEM NEER"]); if (await ui.ask([["ok", y("DONE", "KLAAR")]], () => had && !line()) === null) return false;
    if (line()) { say(y("THE PAGE ON YOUR PHONE IS STILL OPEN // WAITING", "DE PAGINA OP JE TELEFOON IS NOG OPEN // IK WACHT")); if (!await until(go, () => !line())) return false; } say(""); await sleep(2500); return go();
  }
  // wachten tot er iets getypt is (ok = telt het voor deze stap?), en tot ze geantwoord heeft
  async function typed(go, say, ok, hint) {
    const n = tape.typed.length, q = await until(go, () => { const l = tape.typed.slice(n), x = l.find(ok); if (!x && l.length) say(hint); return x; }); if (!q) return null;
    while (go() && !q.re) { say(`${y("THINKING", "IK DENK NA")}... ${Math.round((Date.now() - q.at) / 1000)} S`); await sleep(200); } return q.re ? q : null;
  }
  // gaat er echt live beeld naar de telefoon? De verbinding telt zelf hoeveel beeldjes ze verstuurde. Even geduld: hij begint met foto's en zoekt dan pas de rechtstreekse weg
  async function live(go, ms) {
    for (const end = Date.now() + ms; go() && Date.now() < end; await sleep(400)) { const l = line(), pc = l && l.pc; if (!pc || pc.connectionState !== "connected") continue; let n = 0; try { (await pc.getStats()).forEach(s => { if (s.type === "outbound-rtp" && s.kind === "video") n = Math.max(n, s.framesSent || s.framesEncoded || 0); }); } catch {} if (n > 0) return true; } return false;
  }
  const covers = m => m.keys.some(k => k.startsWith("TAMPER|"));

  /* ---------- de stappen ---------- */
  function round() {
    let base = null, last = null;      // hoe de lijn eruitziet, en het bericht waar het om gaat
    const needs = () => sub() ? null : ["your phone is not linked", "je telefoon is niet gekoppeld"], reach = () => base && (base.old || !base.url) ? ["your phone cannot reach me", "je telefoon kan mij niet bereiken"] : needs();
    return [
      { name: "LINE", again: true, f: async () => base = await Q.reach() },
      { name: "FORECAST", f: async () => { const X = UI.expect; if (!X || !X.ensure()) throw new Error("no list"); const v = X.view(nl()), st = X.st(); return { n: v.list.length, bad: v.list.filter(r => r.cls === "err").length, none: v.none, sealed: UI.S.events.some(e => e.ts === st.seal && e.kind === "EXPECT") }; } },
      { name: "LINK", again: true, wait: 10 * MIN, no: () => base.old || !base.url ? reach() : null, f: async (go, say, ui) => {
        if (!Q.on()) await Q.start(); if (sub()) return { was: true }; const t = Date.now(), had = !!Q.db().phone; ui.act = a => { if (a === "code") Q.code().then(() => ui.html(Q.linkHtml())); };
        if (!had) { if (!Q.pairing()) await Q.code(); ui.todo(["LINK YOUR PHONE", "KOPPEL JE TELEFOON"]); ui.html(Q.linkHtml()); await ui.ask([], () => !!Q.db().phone); }
        if (go() && Q.db().phone) { ui.html(""); ui.todo(["LINKED. NOW TAP ALLOW MESSAGES ON YOUR PHONE", "GEKOPPELD. TIK NU OP JE TELEFOON OP MELDINGEN TOESTAAN"]); await ui.ask([], () => !!sub()); } return sub() ? { ms: Date.now() - t } : Q.db().phone ? { half: true } : { none: true };
      } },
      { name: "MESSAGE", again: true, wait: 4 * MIN, no: reach, f: async (go, say, ui) => {
        if (!await locked(go, say, ui)) return null; const m = last = Q.test(); ui.todo(["WATCH YOUR PHONE, DO NOT TAP YET", "KIJK NAAR JE TELEFOON, NOG NIET TIKKEN"]); ui.more(65000);
        while (go() && !m.got) { if (m.st !== undefined && !(m.st >= 200 && m.st < 300) && !m.again) return { no: K.state(m, nl()) }; say(K.state(m, nl())); await sleep(150); } if (m.got) return { ms: Math.max(0, m.got - m.sent) };
        ui.more(5 * MIN); say(y("I SENT IT, BUT YOUR PHONE DID NOT TELL ME IT ARRIVED", "IK HEB HET VERSTUURD, MAAR JE TELEFOON LIET NIETS WETEN")); ui.todo(["IS THERE A MESSAGE ON YOUR LOCK SCREEN?", "STAAT ER EEN BERICHT OP JE VERGRENDELSCHERM?"]); const a = await ui.ask(YES()); return a && { seen: a === "yes" };
      } },
      { name: "OPEN", again: true, wait: 2 * MIN, no: () => reach() || (last ? null : ["there was no message to tap", "er was geen bericht om op te tikken"]), tip: ["DID THE MACHINE OPEN? THEN THE TAP WORKS, BUT THE LINE DOES NOT", "GING THE MACHINE OPEN? DAN WERKT DE TIK WEL, MAAR DE LIJN NIET"], f: async (go, say, ui) => {
        if (ui.n > 1) { if (!await locked(go, say, ui)) return null; last = Q.test(); } const t = Date.now(); ui.todo(["TAP THAT MESSAGE", "TIK OP DAT BERICHT"]); return await until(go, () => last.open && line()) && { ms: Math.max(0, last.open - t) };
      } },
      { name: "PICTURE", again: true, wait: 3 * MIN, no: reach, f: async (go, say, ui) => { if (!await open(go, ui)) return null; ui.todo(["DO YOU SEE YOURSELF ON YOUR PHONE?", "ZIE JE JEZELF OP JE TELEFOON?"]); const a = await ui.ask(YES()); if (!a) return null; say(y("LOOKING HOW THE PICTURE GETS THERE...", "IK KIJK HOE HET BEELD DAAR KOMT...")); return { see: a === "yes", live: a === "yes" && await live(go, 12000) }; } },
      { name: "ANSWER", again: true, wait: 4 * MIN, no: reach, f: async (go, say, ui) => { if (!await open(go, ui)) return null; const t = y("what do you see?", "wat zie je?"); ui.todo([`TYPE ON YOUR PHONE: ${t}`, `TYP OP JE TELEFOON: ${t}`]); const q = await typed(go, say, x => x.ai, y(`I DID NOT HAVE TO THINK ABOUT THAT // TYPE: ${t}`, `DAAR HOEFDE IK NIET OVER NA TE DENKEN // TYP: ${t}`)); return q && { ms: q.re - q.at, late: q.late, noai: q.noai }; } },
      { name: "SCREEN", again: true, wait: 2 * MIN, no: reach, f: async (go, say, ui) => { if (!await open(go, ui)) return null; const t = y("say hello", "zeg hallo"); ui.todo([`TYPE ON YOUR PHONE: ${t}`, `TYP OP JE TELEFOON: ${t}`]); UI.reply.close(); if (!await until(go, UI.reply.up)) return null; const q = tape.typed[tape.typed.length - 1], ms = q ? Date.now() - q.at : 0; await sleep(3500); UI.reply.close(); return { ms }; } },
      { name: "GOD MODE", again: true, wait: 2 * MIN, no: reach, tip: ["ALLOW THE CAMERA ON YOUR PHONE", "STA DE CAMERA TOE OP JE TELEFOON"], f: async (go, say, ui) => {
        if (!await open(go, ui)) return null; tape.saw = []; ui.todo(["TAP GOD MODE, THEN TURN, AND LOOK INTO YOUR PHONE", "TIK OP GOD MODE, DAN OP DRAAI, EN KIJK IN JE TELEFOON"]); let first = 0;
        const hit = await until(go, () => { const l = tape.saw; if (!first) first = (l.find(x => x.n) || {}).in || 0; say(!l.length ? "" : first ? y("I SEE A FACE...", "IK ZIE EEN GEZICHT...") : y("I SEE WHAT YOUR PHONE SEES // NO FACE YET", "IK ZIE WAT JE TELEFOON ZIET // NOG GEEN GEZICHT")); return l.find(x => x.me); }); if (!hit) return first ? { un: true } : null;
        say(y("THAT IS YOU // KEEP LOOKING", "DAT BEN JIJ // BLIJF KIJKEN")); const n = tape.saw.length; await sleep(4000); const l = tape.saw.slice(n - 1); return { ms: hit.at - first, gap: l.length > 1 ? (l[l.length - 1].at - l[0].at) / (l.length - 1) : 4000, fast: l.filter(x => x.fast).length > l.length / 2 };
      } },
      { name: "VOICE", again: true, wait: 2 * MIN, no: reach, f: async (go, say, ui) => { if (!await open(go, ui)) return null; ui.todo(["TAP GOD MODE AGAIN TO STOP IT, THEN LISTEN. DO YOU HEAR ME?", "TIK WEER OP GOD MODE OM TE STOPPEN, EN DAN OP LISTEN. HOOR JE MIJ?"]); const a = await ui.ask(YES()); return a && { ok: a === "yes" }; } },
      { name: "OUTSIDE", again: true, wait: 5 * MIN, no: reach, tip: ["DOES YOUR PHONE HAVE MOBILE DATA?", "HEEFT JE TELEFOON MOBIEL INTERNET?"], f: async (go, say, ui) => {
        if (!await open(go, ui)) return null; const t = y("who is there?", "wie is er?"), old = line().pc; ui.todo(["NOW WITHOUT YOUR WIFI", "NU ZONDER JE WIFI"]); ui.html(ol([y("SWITCH WIFI OFF ON YOUR PHONE", "ZET WIFI UIT OP JE TELEFOON"), y("GO BACK TO THE MACHINE AND WAIT FOR LINE OPEN", "GA TERUG NAAR THE MACHINE EN WACHT OP LIJN OPEN"), y(`TYPE: ${t}`, `TYP: ${t}`)]));
        const q = await typed(go, say, () => true, ""); if (!q) return null; say(y("ANSWERED // WHICH NETWORK IS YOUR PHONE ON?", "BEANTWOORD // OP WELK NETWERK ZIT JE TELEFOON?")); let out = null, seen = 0;
        // op een ander netwerk valt de rechtstreekse verbinding weg, en zoekt de telefoon na een tel of tien een nieuwe. Blijft de oude het doen, dan staat wifi nog aan
        for (const end = Date.now() + 40000; go() && Date.now() < end && out === null && !(seen && Date.now() - seen > 8000); await sleep(300)) { const l = line(), pc = l && l.pc; if (pc && pc !== old && pc.localDescription && pc.remoteDescription) { seen = seen || Date.now(); out = T.outside(pc.remoteDescription.sdp, pc.localDescription.sdp); } else if (pc && pc === old && pc.connectionState === "connected" && Date.now() - q.at > 8000) out = false; }
        return { out, live: await live(go, 10000) };
      } },
      { name: "ALARM", again: true, wait: 8 * MIN, no: () => reach() || (UI.tamperOn() ? null : ["watching for a covered camera is off, switch it on with /tamper on", "opletten of een camera wordt afgedekt staat uit, aanzetten met /tamper on"]), f: async (go, say, ui) => {
        const d = Q.db(); for (const k of Object.keys(d.sent)) if (k.startsWith("TAMPER|")) delete d.sent[k];      // anders zwijgt ze tien minuten over dezelfde camera
        ui.todo(["THE LAST ONE IS REAL: SOMEBODY COVERS MY CAMERA", "DE LAATSTE IS ECHT: IEMAND DEKT MIJN CAMERA AF"]); ui.html(ol([y("LOCK YOUR PHONE AND TAKE IT WITH YOU. WIFI MAY GO ON AGAIN", "VERGRENDEL JE TELEFOON EN NEEM HEM MEE. WIFI MAG WEER AAN"), y("STAND BEHIND THE LAPTOP, SO I DO NOT SEE YOU, AND COUNT TO TEN", "GA ACHTER DE LAPTOP STAAN, ZODAT IK JE NIET ZIE, EN TEL TOT TIEN"), y("HOLD YOUR HAND ON MY CAMERA FOR FIVE SECONDS", "HOU JE HAND VIJF TELLEN OP MIJN CAMERA"), y("STAY THERE UNTIL YOUR PHONE BUZZES. THAT TAKES ABOUT A MINUTE", "BLIJF DAAR TOT JE TELEFOON TRILT. DAT DUURT ONGEVEER EEN MINUUT"), y("TAP THE MESSAGE, THEN RELEVANT, AND COME BACK", "TIK OP HET BERICHT, DAN OP RELEVANT, EN KOM TERUG")]));
        if (!await ui.ask([["ok", y("I AM GOING", "IK GA")]])) return null; const t0 = Date.now(); let e = null, m = null, gone = 0, back = 0;
        while (go()) {
          const now = Date.now(); e = e || UI.S.events.slice(-60).find(x => x.ts >= t0 && x.cat === "CAMERA" && x.kind === "TAMPER" && x.sev >= 3); m = m || e && d.log.find(x => x.ts >= e.ts && covers(x)); if (!adminOnDesk()) { gone = gone || now; back = 0; } else if (gone) back = back || now;
          if (m ? m.open && (m.rel || back && now - back > 8000) || back && now - back > 45000 : back && now - back > 5000 && (e || now - t0 > 40000) || e && now - e.ts > 3000 && !Q.holds("TAMPER")) break;      // stuurt ze er niets meer over, dan zag ze de ADMIN rond dat moment zelf nog
          say(m ? m.open ? y("OPENED // TAP RELEVANT ON YOUR PHONE TOO", "GEOPEND // TIK OP JE TELEFOON OOK OP RELEVANT") : K.state(m, nl()) : e ? y("COVERED // YOUR MESSAGE IS COMING", "AFGEDEKT // JE BERICHT KOMT ERAAN") : gone && !back ? y("I DO NOT SEE YOU // NOW COVER MY CAMERA", "IK ZIE JE NIET // DEK NU MIJN CAMERA AF") : y("I STILL SEE YOU", "IK ZIE JE NOG")); await sleep(250);
        }
        return !e ? gone ? { none: true } : null : !m ? go() ? { early: true } : { sent: null } : { sent: m.sent ? m.sent - e.ts : null, got: m.got ? Math.max(0, m.got - m.sent) : null, open: !!m.open, rel: m.rel };
      } },
      { name: "TRIAL", key: "trial", label: ["TRIAL: 10 MESSAGES IN 10 MINUTES", "PROEF: 10 BERICHTEN IN 10 MINUTEN"], wait: 14 * MIN, no: reach, todo: ["LAY YOUR PHONE DOWN, LOCKED. TEN MESSAGES IN TEN MINUTES", "LEG JE TELEFOON NEER, VERGRENDELD. TIEN BERICHTEN IN TIEN MINUTEN"], f: async (go, say) => {
        const t0 = Date.now(); Q.trial(true); let s = null, end = 0; const mine = () => Q.db().log.filter(m => m.ts >= t0);
        while (go() && !(end && (s.got === s.n || Date.now() > end))) { s = K.score(mine()) || s; if (s) say(y(`${s.sent} SENT, ${s.got} ARRIVED`, `${s.sent} VERSTUURD, ${s.got} AANGEKOMEN`)); if (!Q.trial() && s && !end) end = Date.now() + 45000; await sleep(400); } if (!end) Q.trial(false); return s;
      } },
    ];
  }

  UI.fieldtest.keep = keep; UI.fieldtest.phone = async () => {
    if (!N.nobodyElse()) { print(y("ONLY WHEN YOU ARE ALONE", "ALLEEN ALS JE ALLEEN BENT"), "err"); return; } const own = tape = { typed: [], saw: [] }; me = Date.now();
    try { return await UI.fieldtest.play("PHONE TEST", round(), { nl: nl(), keep, hear: true, sys: () => ({ AI: model ? `${model}${modelHasVision ? "" : ", cannot see pictures"}` : "none", MESSAGES: sub() ? new URL(sub().endpoint).host : "none", PHONE: line() ? "connected" : "not connected now" }) }); } finally { if (tape === own) tape = null; }
  };
})();
