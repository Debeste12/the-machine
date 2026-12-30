// THE MACHINE // OFFLINE WITNESS (feature 46): wie zat er aan de pc terwijl The Machine uit stond?
// - De pagina schrijft elke 30 s een hartslag weg (localStorage). Een gat van meer dan 2 minuten = ze stond uit
//   (of de pc sliep terwijl ze openstond).
// - Na zo'n gat vraagt ze de server (server.ps1 -> pcuse.ps1, system/pcuse) wat er in het Windows-logboek staat
//   voor die periode, en voegt dat samen tot momenten (core/pcuse.js).
// - Was er een moment met een menselijk spoor (inloggen, ontgrendelen, fout wachtwoord, wakker gemaakt), dan meldt ze:
//   WHILE I WAS OFFLINE // PC USED 03:12-03:40 // UNLOCKED, 2 FAILED PASSWORDS // /offline   (ook in de log en /recap)
// - Net als de stille ooggetuige (35): de melding komt pas als de ADMIN aan het bureau zit, en pas dan in het LOG
//   (wie The Machine opstart is niet altijd de ADMIN). Komt na de melding van /witness.
// - Het moment waarin The Machine zelf werd opgestart (meestal jij) telt niet als melding.
// - /offline [n]: de laatste n periodes dat ze uit stond, met alles wat het logboek liet zien.
(function () {
  "use strict";
  const UI = window.MachineUI, PU = MachineCore.pcuse;
  const K_BEAT = "machine.alive", K_REP = "machine.offline", KEEP = 20;
  const num = v => { const n = Number(v); return isFinite(n) ? n : null; };
  const startedAt = Date.now();
  let lastBeat = num(localStorage.getItem(K_BEAT));    // van de vorige keer dat The Machine draaide
  const beat = () => { lastBeat = Date.now(); try { localStorage.setItem(K_BEAT, String(lastBeat)); } catch {} };
  const reports = () => { const r = store.get(K_REP, []); return Array.isArray(r) ? r : []; };

  async function readLog(win) {
    const r = await fetch(`system/pcuse?from=${Math.round(win.from)}&to=${Math.round(win.to)}`, { headers: { "X-Machine": "1" }, cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    return { events: PU.clean(j.events), secure: !!j.secure };
  }
  const waitTerminal = () => new Promise(res => { const t = () => terminalReady ? res() : setTimeout(t, 500); t(); });
  const long = rep => rep.to - rep.from > 20 * 3600000;
  const span = ms => ms < 3600000 ? `${Math.max(1, Math.round(ms / 60000))} MIN` : ms < 86400000 ? `${Math.floor(ms / 3600000)} H ${String(Math.round(ms % 3600000 / 60000)).padStart(2, "0")} MIN` : `${Math.floor(ms / 86400000)} D ${Math.floor(ms % 86400000 / 3600000)} H`;

  async function check(win, boot) {
    let log;
    try { log = await readLog(win); }
    catch (e) { console.warn("OFFLINE // pc-logboek niet te lezen", e); await waitTerminal(); print(`PC LOG UNAVAILABLE // ${e.message}`, "sys"); return; }
    const list = PU.sessions(log.events, win.to);
    const rep = { from: win.from, to: win.to, boot: !!boot, secure: log.secure, sessions: list };
    rep.told = !PU.headline(list, false);                        // niets te melden = niets te vertellen
    store.set(K_REP, reports().concat([rep]).slice(-KEEP));
  }
  // ADMIN aan het bureau (of nog geen ADMIN geregistreerd): nu pas melden, en pas nu in het LOG
  function tell(printIt) {
    const all = reports(), fresh = all.filter(r => !r.told);
    if (!fresh.length) return;
    for (const r of fresh) {
      const head = PU.headline(r.sessions, long(r));
      if (head && printIt) UI.north.mine(head, "warn");
      if (head && UI.emit) UI.emit("ACCESS", 2, head.replace(/ \/\/ \/offline$/, ""), { kind: "OFFLINE" });
      r.told = true;
    }
    store.set(K_REP, all);
  }
  let wasAdmin = false, tellAt = 0;
  setInterval(() => {
    if (!terminalReady) return;
    const now = Date.now(), admin = adminOnDesk() || !people.some(p => p.type === "ADMIN");
    if (admin && !wasAdmin) tellAt = now + 4000;               // na de begroeting en na de melding van /witness (2,5 s)
    wasAdmin = admin;
    if (tellAt && now >= tellAt && !busy && !document.querySelector("#out .cursor")) { tellAt = 0; if (admin) tell(true); }
  }, 500);

  // bij het opstarten: stond ze uit sinds de vorige hartslag?
  const first = PU.offlineWindow(lastBeat, startedAt);
  beat();
  if (first) check(first, true);
  // terwijl ze draait: sliep de pc (of hing de pagina), dan ook die periode nakijken
  setInterval(() => {
    const now = Date.now(), win = PU.offlineWindow(lastBeat, now);
    beat();
    if (win) check(win, false);
  }, PU.CFG.beatMs);
  addEventListener("beforeunload", beat);

  UI.commands["/offline"] = async args => {
    const nl = lang === "nl";
    const n = Math.max(1, Math.min(KEEP, parseInt(args[0], 10) || 3)), all = reports().slice(-n).reverse();
    if (!all.length) { print(nl ? "NOG GEEN PERIODES OFFLINE GEZIEN. (The Machine houdt het bij vanaf nu)" : "NO OFFLINE PERIODS RECORDED YET. (tracking from now on)", "ok"); return; }
    print(`OFFLINE WITNESS // ${nl ? "PC-LOGBOEK TERWIJL IK UIT STOND" : "PC LOG WHILE I WAS OFFLINE"}   (/offline [n])`, "ok");
    for (const rep of all) {
      const d = long(rep) || new Date(rep.from).toDateString() !== new Date().toDateString();
      const t = ts => PU.describe({ s: ts, e: ts, kinds: {} }, d).replace(/ \/\/ $/, "");
      print(`${rep.boot ? "OFFLINE" : "ASLEEP "}  ${t(rep.from)} - ${t(rep.to)}  (${span(rep.to - rep.from)})`, "machine");
      const ss = Array.isArray(rep.sessions) ? rep.sessions : [];
      if (!ss.length) print(nl ? "    niets in het logboek" : "    nothing in the log", "sys");
      for (const x of ss) {
        const tag = x.startup ? "STARTUP" : x.human ? "!" : "AUTO";
        print(`    ${tag.padEnd(8)}${PU.describe(x, d)}`, tag === "!" ? "warn" : "sys");
      }
      if (!rep.secure) print(nl ? "    ontgrendelen zonder slaapstand en foute wachtwoorden zijn niet zichtbaar"
                                : "    unlocks without sleep and failed passwords are not visible", "sys");
    }
    print(nl ? "STARTUP = het moment waarin ik werd opgestart (meestal jij). AUTO = Windows zelf (update, wektimer)."
             : "STARTUP = the moment I was started (usually you). AUTO = Windows itself (update, wake timer).", "sys");
    tell(false);                                                 // gezien in de lijst: als gemeld markeren (en in het LOG)
  };
})();
