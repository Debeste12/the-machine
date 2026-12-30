// THE MACHINE // CORE: pc-gebruik terwijl The Machine uit stond (feature 46). Geen DOM, werkt in de browser en in Node (tests).
// De server (server.ps1, system/pcuse) leest het Windows-logboek en geeft losse gebeurtenissen { ts, kind, auto? }.
// Hier worden die samengevoegd tot momenten, en wordt bepaald wat een melding waard is:
// - offlineWindow(): van wanneer tot wanneer stond The Machine uit (laatste hartslag van de pagina tot nu)
// - sessions():      gebeurtenissen die dicht bij elkaar liggen = één moment; het moment dat doorloopt tot de start is STARTUP
// - alarms():        momenten met een menselijk spoor (inloggen, ontgrendelen, fout wachtwoord, wakker gemaakt) die geen STARTUP zijn
// - describe()/headline(): de regels voor /offline en de begroeting
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const MIN = 60000, DAY = 24 * 60 * MIN;
  const CFG = {
    beatMs: 30 * 1000,      // zo vaak schrijft de pagina een hartslag weg
    gapMs: 2 * MIN,         // een gat langer dan dit = The Machine stond uit (korter = /reboot of herladen)
    joinMs: 15 * MIN,       // gebeurtenissen minder dan dit uit elkaar = één moment
    maxBackMs: 7 * DAY,     // nooit verder terug kijken dan dit
  };
  // volgorde op het scherm, en de tekst per soort
  const KINDS = ["BOOT", "WAKE", "UNLOCK", "FAIL", "LOGON", "LOCK", "LOGOFF", "SLEEP", "SHUTDOWN"];
  const LABEL = { BOOT: "POWERED ON", WAKE: "WOKEN UP", UNLOCK: "UNLOCKED", FAIL: "FAILED PASSWORD", LOGON: "LOGGED ON",
                  LOCK: "LOCKED", LOGOFF: "LOGGED OFF", SLEEP: "WENT TO SLEEP", SHUTDOWN: "POWERED OFF" };
  const HUMAN = new Set(["UNLOCK", "FAIL", "LOGON", "WAKE"]);   // WAKE alleen als hij niet automatisch was
  const isHuman = e => HUMAN.has(e.kind) && !(e.kind === "WAKE" && e.auto);

  function offlineWindow(lastBeat, now) {
    if (typeof lastBeat !== "number" || !isFinite(lastBeat) || now - lastBeat <= CFG.gapMs) return null;
    return { from: Math.max(lastBeat, now - CFG.maxBackMs), to: now };
  }

  // wat van de server komt: alleen geldige gebeurtenissen, op tijd gesorteerd
  function clean(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter(e => e && typeof e.ts === "number" && isFinite(e.ts) && KINDS.includes(e.kind))
      .map(e => ({ ts: e.ts, kind: e.kind, auto: !!e.auto }))
      .sort((a, b) => a.ts - b.ts);
  }

  // startAt = het moment dat The Machine (weer) begon; het moment dat daar tegenaan loopt is STARTUP
  function sessions(events, startAt) {
    const out = [];
    for (const e of clean(events)) {
      let cur = out[out.length - 1];
      if (!cur || e.ts - cur.e > CFG.joinMs) { cur = { s: e.ts, e: e.ts, kinds: {}, hw: 0, human: false, auto: true, startup: false }; out.push(cur); }
      cur.e = e.ts;
      cur.kinds[e.kind] = (cur.kinds[e.kind] || 0) + 1;
      if (isHuman(e)) { cur.human = true; cur.auto = false; if (e.kind === "WAKE") cur.hw++; }
    }
    const last = out[out.length - 1];
    if (last && startAt != null && startAt - last.e <= CFG.joinMs) last.startup = true;
    return out;
  }
  const alarms = list => (list || []).filter(x => x.human && !x.startup);

  const pad = n => String(n).padStart(2, "0");
  const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const hm = (ts, withDay) => { const d = new Date(ts); return (withDay ? DAYS[d.getDay()] + " " : "") + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  const when = (x, withDay) => hm(x.s, withDay) + (hm(x.e) !== hm(x.s) ? "-" + hm(x.e) : "");
  function kindList(kinds, only) {
    return KINDS.filter(k => kinds[k] && (!only || only.has(k))).map(k => {
      const n = kinds[k];
      if (k === "FAIL") return `${n} ${LABEL.FAIL}${n === 1 ? "" : "S"}`;
      return n > 1 ? `${LABEL[k]} ${n}X` : LABEL[k];
    }).join(", ");
  }
  // één moment als regel: "03:12-03:40 // UNLOCKED, 2 FAILED PASSWORDS, LOCKED"
  const describe = (x, withDay) => `${when(x, withDay)} // ${kindList(x.kinds)}`;

  // de regel voor de begroeting, of null als er niets te melden is
  function headline(list, withDay) {
    const a = alarms(list);
    if (!a.length) return null;
    const sum = {};
    for (const x of a) for (const k of Object.keys(x.kinds)) if (HUMAN.has(k)) sum[k] = (sum[k] || 0) + (k === "WAKE" ? x.hw : x.kinds[k]);
    if (!sum.WAKE) delete sum.WAKE;   // alleen wakker gemaakt door een mens (knop, muis, toetsenbord) telt mee
    const times = a.slice(0, 4).map(x => when(x, withDay)).join(", ") + (a.length > 4 ? ` +${a.length - 4}` : "");
    return `WHILE I WAS OFFLINE // PC USED ${times} // ${kindList(sum)} // /offline`;
  }

  C.pcuse = { CFG, KINDS, LABEL, offlineWindow, clean, sessions, alarms, describe, headline, isHuman };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
