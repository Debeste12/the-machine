// THE MACHINE // CORE: dead drop (feature 34). Pure rekenlogica, zonder browser te testen.
// Een geheim bericht voor één persoon. Het verschijnt pas als The Machine die persoon alleen achter het bureau ziet
// (de waarneming "alleen" komt uit aloneAtDesk() in index.html), en daarna wordt de tekst echt gewist.
// Na bezorgen blijft alleen het feit bewaard (wie, wanneer, hoe gesloten), nooit de inhoud; feature 50 hangt daar bewijs aan.
(function (g) {
  "use strict";
  const C = g.MachineCore = g.MachineCore || {};
  const SEC = 1000, MIN = 60 * SEC, H = 60 * MIN, DAY = 24 * H;
  const OPT = {
    holdMs: 2 * SEC,        // zo lang moet de ontvanger alleen aan het bureau zitten
    readMs: 4 * SEC,        // zo lang na het uittypen moet het bericht in beeld zijn geweest om als gelezen te tellen
    showMs: 20 * SEC,       // daarna sluit het kader vanzelf
    forMs: 7 * DAY,         // standaard geldig
    maxForMs: 30 * DAY,
    maxTries: 3,            // zo vaak mag het lezen onderbroken worden; daarna telt het als bezorgd
    keepMs: 30 * DAY,       // afgehandelde drops (zonder tekst) zo lang bewaren
    maxLen: 500,
    maxOpen: 50,
  };
  // iedereen boven IRRELEVANT (bewuste keuze): niet IRRELEVANT zelf en geen THREAT-rollen
  const SENDERS = new Set(["ADMIN", "TEMP ADMIN", "ANALOG INTERFACE", "ASSET", "FRIENDLY", "INDIGO"]);
  const maySend = role => SENDERS.has(role);
  const blocked = type => /THREAT/.test(String(type || ""));   // THREAT, IRRELEVANT THREAT, THREAT TO SYSTEM

  // st: { seq, list: [drop], cand: { pid, since } | null, showing: { id, at, typedAt } | null }
  function init() { return { seq: 0, list: [], cand: null, showing: null }; }

  /* ---------- invoer ---------- */
  const UNIT = { m: MIN, h: H, d: DAY };
  // args van "/drop jan --for 3d De sleutel ...": flags eruit, de rest (naam + tekst) blijft in words
  function parse(args, opts) {
    const o = Object.assign({}, OPT, opts), words = [];
    let forMs = o.forMs, err;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === "--for" || a === "--voor") {
        const m = /^(\d+)([mhd])$/i.exec(args[i + 1] || "");
        i++;
        if (!m) { err = "BAD DURATION // USE --for 30m, 12h OR 3d"; continue; }
        forMs = +m[1] * UNIT[m[2].toLowerCase()];
        if (forMs <= 0 || forMs > o.maxForMs) err = "DURATION MUST BE BETWEEN 1 MINUTE AND 30 DAYS";
      } else words.push(a);
    }
    return err ? { words, forMs, err } : { words, forMs };
  }

  function create(st, d, opts) {
    const o = Object.assign({}, OPT, opts);
    const text = String(d.text || "").trim();
    if (!text) throw new Error("EMPTY MESSAGE");
    if (text.length > o.maxLen) throw new Error(`MESSAGE TOO LONG // MAX ${o.maxLen} CHARACTERS`);
    if (st.list.filter(x => x.state === "waiting").length >= o.maxOpen) throw new Error(`TOO MANY OPEN DROPS // MAX ${o.maxOpen}`);
    st.seq++;
    const drop = { id: "d" + d.now.toString(36) + st.seq.toString(36), nr: st.seq, to: d.to, toName: String(d.toName || "UNKNOWN").toUpperCase(),
                   from: String(d.from || "ADMIN").toUpperCase(), fromType: d.fromType || "ADMIN", at: d.now, exp: d.now + (d.forMs || o.forMs),
                   text, state: "waiting", tries: 0 };
    st.list.push(drop);
    return drop;
  }

  /* ---------- bezorgen ---------- */
  const waitingFor = (st, pid, now) => st.list.filter(d => d.state === "waiting" && d.to === pid && d.exp > now).sort((a, b) => a.at - b.at);
  // obs: { alone: { pid, type } | null } = wie er nu als enige achter het bureau zit. Geeft { show: drop } als het kader open moet.
  function step(st, obs, now, opts) {
    const o = Object.assign({}, OPT, opts), out = {};
    if (st.showing) return out;                       // er staat al iets in beeld; sluiten gaat via close()
    const a = obs && obs.alone;
    if (!a || !a.pid || blocked(a.type) || !waitingFor(st, a.pid, now).length) { st.cand = null; return out; }
    if (!st.cand || st.cand.pid !== a.pid) { st.cand = { pid: a.pid, since: now }; return out; }
    if (now - st.cand.since < o.holdMs) return out;
    const d = waitingFor(st, a.pid, now)[0];
    st.showing = { id: d.id, at: now, typedAt: null };
    st.cand = null;
    out.show = d;
    return out;
  }
  // het bericht staat helemaal op het scherm (klaar met letter voor letter uittypen)
  function typed(st, now) { if (st.showing && !st.showing.typedAt) st.showing.typedAt = now; }
  // het kader gaat dicht. how: enter | timeout | gone (ontvanger uit beeld) | intruder (iemand anders erbij)
  // geeft { drop, delivered } of null als er niets getoond werd
  function close(st, how, now, opts) {
    const o = Object.assign({}, OPT, opts), sh = st.showing;
    if (!sh) return null;
    st.showing = null; st.cand = null;
    const d = st.list.find(x => x.id === sh.id);
    if (!d) return null;
    const read = how === "timeout" || how === "enter"
      ? true
      : !!sh.typedAt && now - sh.typedAt >= o.readMs;
    d.shownAt = d.shownAt || sh.at; d.lastShownAt = sh.at; d.typedAt = sh.typedAt || null; d.closedAt = now; d.how = how;
    if (read || d.tries >= o.maxTries) { d.state = "delivered"; d.text = null; d.shownAt = sh.at; return { drop: d, delivered: true }; }
    d.tries++;
    return { drop: d, delivered: false };
  }
  const current = st => st.showing && st.list.find(x => x.id === st.showing.id) || null;

  /* ---------- vervallen, intrekken, opruimen ---------- */
  function expire(st, now) {
    const gone = [];
    for (const d of st.list) if (d.state === "waiting" && d.exp <= now && !(st.showing && st.showing.id === d.id)) { d.state = "expired"; d.text = null; d.closedAt = now; gone.push(d); }
    return gone;
  }
  // alleen je eigen drop, behalve ADMIN (en TEMP ADMIN): die mag alles intrekken
  function revoke(st, nr, from, role) {
    const d = st.list.find(x => x.nr === +nr && x.state === "waiting");
    if (!d) return null;
    if (!(role === "ADMIN" || role === "TEMP ADMIN") && d.from !== String(from || "").toUpperCase()) return null;
    if (st.showing && st.showing.id === d.id) st.showing = null;
    d.state = "revoked"; d.text = null; d.closedAt = Date.now();
    return d;
  }
  const openList = (st, from, role) => st.list.filter(d => d.state === "waiting" && (role === "ADMIN" || role === "TEMP ADMIN" || d.from === String(from || "").toUpperCase()));
  function prune(st, now, opts) {
    const o = Object.assign({}, OPT, opts);
    st.list = st.list.filter(d => d.state === "waiting" || now - (d.closedAt || d.at) <= o.keepMs);
    return st;
  }
  const STATES = ["waiting", "delivered", "expired", "revoked"];
  function sanitize(raw) {
    const st = init();
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.list)) return st;
    st.list = raw.list.filter(d => d && typeof d.nr === "number" && typeof d.at === "number" && typeof d.exp === "number" && d.to && STATES.includes(d.state)).map(d => {
      const x = { id: String(d.id || "d" + d.at.toString(36) + d.nr.toString(36)), nr: d.nr, to: String(d.to), toName: String(d.toName || "UNKNOWN"), from: String(d.from || "ADMIN"),
                  fromType: String(d.fromType || "ADMIN"), at: d.at, exp: d.exp, state: d.state, tries: +d.tries || 0,
                  text: d.state === "waiting" ? String(d.text || "") : null };
      for (const k of ["shownAt", "lastShownAt", "typedAt", "closedAt"]) if (typeof d[k] === "number") x[k] = d[k];
      if (d.how) x.how = String(d.how);
      return x;
    }).filter(d => d.state !== "waiting" || d.text);
    st.seq = Math.max(+raw.seq || 0, ...st.list.map(d => d.nr), 0);
    return st;
  }

  /* ---------- tekst ---------- */
  const pad2 = n => String(n).padStart(2, "0");
  const hm = ts => { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const dm = ts => { const d = new Date(ts); return `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}`; };
  const header = d => `MESSAGE FOR ${d.toName} // FROM ${d.from} // ${dm(d.at)} ${hm(d.at)}`;
  const storedLine = d => `DROP #${d.nr} STORED // AWAITING ${d.toName} // EXPIRES ${dm(d.exp)} ${hm(d.exp)}`;
  const logText = d => `DROP #${d.nr} DELIVERED TO ${d.toName} ${hm(d.closedAt)}`;
  // voor /drop: nooit de tekst
  const listLines = l => l.map(d => `  #${d.nr}  FOR ${d.toName}  // FROM ${d.from} // LEFT ${dm(d.at)} ${hm(d.at)} // EXPIRES ${dm(d.exp)} ${hm(d.exp)}${d.tries ? ` // ${d.tries}x INTERRUPTED` : ""}`);

  C.drops = { OPT, maySend, blocked, init, parse, create, step, typed, close, current, expire, revoke, openList, prune, sanitize, header, storedLine, logText, listLines };
})(typeof globalThis !== "undefined" ? globalThis : self);
