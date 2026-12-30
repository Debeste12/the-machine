// THE MACHINE // CORE: bezorgbevestiging met bewijs (feature 50). Pure rekenlogica, zonder browser te testen.
// Hoort bij de dead drop (34): per drop wordt vastgelegd wanneer het kader open en dicht ging, hoe lang de ontvanger
// echt naar het scherm keek, twee fotootjes (ui/dropproof.js), en of het bericht gelezen is of ongelezen weggeklikt.
// Nooit de tekst zelf, alleen hoe lang die was (nodig om te weten hoe lang lezen duurt).
(function (g) {
  "use strict";
  const C = g.MachineCore = g.MachineCore || {};
  const SEC = 1000, DAY = 24 * 3600 * SEC;
  const OPT = {
    cps: 15,              // leessnelheid: zoveel tekens per seconde
    minReadMs: 3 * SEC,   // korter dan dit kijken is nooit lezen
    gapMs: 5000,          // langer niets gemeten (pc te druk): dat stuk telt niet mee
    keepMs: 30 * DAY,     // bewijs blijft 30 dagen
    maxRecs: 40,          // en nooit meer dan dit (oudste eerst weg)
    maxShots: 4,
  };
  const REASON = { enter: "ENTER", gone: "WALKED AWAY", intruder: "SOMEONE CAME IN", timeout: "NOT LOOKING" };
  const pad2 = n => String(n).padStart(2, "0");
  const hm = t => { const d = new Date(t); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const dm = t => { const d = new Date(t); return `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}`; };
  const secs = ms => Math.max(0, Math.round(ms / SEC));
  const o = opts => Object.assign({}, OPT, opts || {});

  // hoe lang lezen minstens duurt voor een tekst van len tekens
  const needMs = (len, opts) => { const p = o(opts); return Math.max(p.minReadMs, Math.round((len || 0) / p.cps * SEC)); };

  // nieuw bewijs-record bij de eerste keer tonen (drop = object van 34; text is er dan nog)
  function create(drop, now) {
    return { id: String(drop.id), nr: drop.nr || 0, to: drop.to || null, toName: drop.toName || "?", from: String(drop.from || "ADMIN").toUpperCase(), fromType: drop.fromType || "ADMIN",
      len: String(drop.text || "").length, at: drop.at || now, attempts: [], shots: [], status: null, reason: null, readMs: 0 };
  }
  // het kader gaat open (ook bij een herkansing van 34: nieuwe poging)
  function shown(rec, now) {
    rec.attempts.push({ s: now, e: null, how: null, typed: null, segs: [], look: 0, lookAfter: 0 });
    rec.status = "SHOWING"; rec.reason = null;
  }
  const open = rec => { const a = rec.attempts[rec.attempts.length - 1]; return a && a.e == null ? a : null; };
  // elke tik: zit de ontvanger als gezicht voor de DESK-camera? Telt de tijd sinds de vorige tik als kijken.
  // Tikken kunnen op een drukke pc ver uit elkaar liggen; een gat langer dan gapMs is onbetrouwbaar en telt niet.
  function seen(rec, now, yes, opts) {
    const a = open(rec);
    if (!a) return;
    const prev = a.tick == null ? a.s : a.tick;
    a.tick = now;
    if (!yes || now - prev > o(opts).gapMs) return;
    const last = a.segs[a.segs.length - 1];
    if (last && last[1] >= prev) last[1] = now; else a.segs.push([prev, now]);
  }
  // gekeken tijd binnen segs, vanaf tijdstip from
  const lookFrom = (segs, from) => segs.reduce((n, [s, e]) => n + Math.max(0, e - Math.max(s, from)), 0);

  // het kader gaat dicht: how = enter | timeout | gone | intruder, typedAt = tekst volledig uitgetypt (of null)
  function closed(rec, now, how, typedAt, opts) {
    const a = open(rec);
    if (!a) return null;
    a.e = now; a.how = how in REASON ? how : "timeout"; a.typed = typedAt || null;
    a.look = lookFrom(a.segs, a.s);
    a.lookAfter = a.typed ? lookFrom(a.segs, a.typed) : 0;
    a.segs = undefined; a.tick = undefined;   // niet bewaren, alleen de uitkomst
    const read = !!a.typed && a.typed <= now && a.lookAfter >= needMs(rec.len, opts);
    rec.status = read ? "READ" : "UNREAD";
    rec.reason = read ? null : REASON[a.how];
    rec.readMs = a.look;
    return rec.status;
  }
  // wat achter de logregel van 34 komt
  function logSuffix(rec) {
    const a = rec.attempts[rec.attempts.length - 1];
    if (!a || !rec.status || rec.status === "SHOWING") return "";
    return rec.status === "READ" ? ` // READ (${secs(a.look)} S)` : ` // DISMISSED UNREAD (${rec.reason}, ${secs(a.look)} S)`;
  }
  // één regel voor de lijst onder /drop en /drop proof
  function line(rec) {
    const a = rec.attempts[rec.attempts.length - 1];
    const when = a ? `${dm(a.s)} ${hm(a.s)}` : "--";
    const st = rec.status === "READ" ? `READ (${secs(rec.readMs)} S)` : rec.status === "UNREAD" ? `DISMISSED UNREAD (${rec.reason}, ${secs(rec.readMs)} S)` : "SHOWING NOW";
    return `#${rec.nr} ${rec.toName} // ${when} // ${st}${rec.attempts.length > 1 ? ` // ${rec.attempts.length} ATTEMPTS` : ""}`;
  }
  // regels voor /drop N proof (de fotootjes zet ui/dropproof.js erbij)
  function detail(rec, opts) {
    const out = [`DROP #${rec.nr} // FOR ${rec.toName} // FROM ${rec.from} // LEFT ${dm(rec.at)} ${hm(rec.at)} // ${rec.len} CHARS, NEEDS ${secs(needMs(rec.len, opts))} S TO READ`];
    rec.attempts.forEach((a, i) => {
      const open_ = `${hm(a.s)}:${pad2(new Date(a.s).getSeconds())}`;
      if (a.e == null) { out.push(`  ATTEMPT ${i + 1}: OPENED ${open_} // STILL ON SCREEN`); return; }
      out.push(`  ATTEMPT ${i + 1}: OPENED ${open_} // ON SCREEN ${secs(a.e - a.s)} S // LOOKED ${secs(a.look)} S` +
        (a.typed ? ` (${secs(a.lookAfter)} S AFTER FULLY SHOWN)` : " // CLOSED BEFORE FULLY SHOWN") + ` // CLOSED BY ${REASON[a.how]}`);
    });
    out.push(`  VERDICT: ${rec.status === "READ" ? "READ" : rec.status === "UNREAD" ? "DISMISSED UNREAD // " + rec.reason : "SHOWING NOW"}`);
    return out;
  }
  function addShot(rec, src, opts) {
    if (!src) return;
    rec.shots.push(src);
    const max = o(opts).maxShots;
    if (rec.shots.length > max) rec.shots.splice(1, rec.shots.length - max);   // eerste (moment van openen) altijd houden
  }
  function prune(list, now, opts) {
    const p = o(opts);
    const keep = list.filter(r => now - (r.attempts.length ? r.attempts[r.attempts.length - 1].s : r.at) < p.keepMs);
    return keep.slice(-p.maxRecs);
  }
  // opslag uit localStorage controleren (kapotte of vreemde records weg)
  function sanitize(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(r => r && typeof r === "object" && r.id && Array.isArray(r.attempts)).map(r => {
      r.shots = Array.isArray(r.shots) ? r.shots.filter(s => typeof s === "string" && s.startsWith("data:image/")) : [];
      for (const a of r.attempts) if (a.e == null) { a.e = a.s; a.how = a.how || "timeout"; a.look = a.look || 0; a.lookAfter = a.lookAfter || 0; a.segs = undefined; if (r.status === "SHOWING") { r.status = "UNREAD"; r.reason = REASON.timeout; } }
      delete r.text;   // voor de zekerheid: nooit een tekst bewaren
      return r;
    });
  }
  // mag deze rol dit bewijs zien? ADMIN (en TEMP ADMIN) alles, anderen alleen hun eigen drops
  const canSee = (rec, role, name) => /ADMIN/.test(role || "") || rec.from === String(name || "").toUpperCase();

  C.dropproof = { OPT, REASON, needMs, create, shown, seen, closed, logSuffix, line, detail, addShot, prune, sanitize, canSee };
})(typeof globalThis !== "undefined" ? globalThis : self);
