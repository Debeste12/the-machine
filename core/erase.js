// THE MACHINE // ECHT VERGETEN (feature 108): haalt iemand uit alles wat bewaard is, niet alleen uit de lijst met profielen.
// Een onderdeel (waarneming, melding, herinnering, bericht) dat over die persoon gaat, verdwijnt helemaal. Staat de naam in een regel over iets anders, dan wordt die onleesbaar.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const SKIP = new Set(["machine.vault", "machine.keys", "machine.ledger"]);        // kluis: versleuteld en alleen samen te openen. Ledger: wordt opnieuw opgebouwd
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // gone: [{ id, name }], naam zoals op het scherm (hoofdletters). keys: { sleutel: tekst } -> { keys: alleen wat veranderde, cut: aantal verwijderde onderdelen }
  function scrub(keys, gone) {
    const ids = new Set(gone.map(p => p.id)), names = gone.map(p => p.name).filter(n => n && n.length > 1 && n !== "ADMIN"), re = names.length ? new RegExp(`(^|[^\\p{L}\\p{N}_])(?:${names.map(esc).join("|")})(?![\\p{L}\\p{N}_])`, "gu") : null; let cut = 0;
    const mine = x => typeof x === "string" && x.length < 200 && x.split(/[|>]/).some(p => ids.has(p));          // ook "soort|id" (core/contact.js) en "id>id" (ui/tail.js)
    const text = s => re && s.length < 2000 && !s.startsWith("data:") ? s.replace(re, "$1[ERASED]") : s, about = v => v && typeof v === "object" && !Array.isArray(v) && Object.values(v).some(mine);
    function walk(v) {
      if (typeof v === "string") return text(v); if (!v || typeof v !== "object") return v;
      if (Array.isArray(v)) { const o = []; for (const x of v) { if (mine(x)) { cut++; continue; } if (about(x)) { cut++; continue; } const had = x && Array.isArray(x.pids) && x.pids.length, y = walk(x); if (had && !y.pids.length) { cut++; continue; } o.push(y); } return o; }
      const o = {}; for (const [k, x] of Object.entries(v)) { if (mine(k) || mine(x) || about(x)) { cut++; continue; } o[k] = walk(x); } return o;
    }
    // wat je zelf typte (opdrachten, zinnen die ze leerde) staat er zoals je het typte: daar tellen kleine letters ook
    const low = re && new RegExp(re.source, "iu"), typed = x => low && (typeof x === "string" ? low.test(x) : x && typeof x === "object" && Object.values(x).some(typed));
    const out = {}; for (const [k, s] of Object.entries(keys)) { if (SKIP.has(k)) continue; let v; try { v = JSON.parse(s); } catch { continue; } if (!v || typeof v !== "object") continue; const l = k === "machine.cmdhist" ? v : k === "machine.talk" ? v.learned : null; if (Array.isArray(l)) for (let i = l.length - 1; i >= 0; i--) if (typed(l[i])) { l.splice(i, 1); cut++; } const n = JSON.stringify(walk(v)); if (n !== s) out[k] = n; } return { keys: out, cut };
  }
  // het logboek is veranderd, dus de ketting begint opnieuw (oude zegels gelden niet meer)
  function rechain(events, now) { const st = C.ledger.sanitize(null, now); if (events.length) st.since = events[0].ts; for (const e of events) C.ledger.add(st, e); return st; }
  // wat ze over deze mensen weet, om te laten zien voor het weg is -> { notes, sightings, reminders, messages }
  function count(keys, ids) {
    const get = k => { try { return JSON.parse(keys[k]); } catch { return null; } }, list = v => Array.isArray(v) ? v : v && Array.isArray(v.list) ? v.list : [], mem = get("machine.memory") || {}, n = (k, f) => list(get(k)).filter(x => x && ids.includes(f(x))).length;
    return { notes: ids.reduce((s, i) => s + ((mem[i] || {}).notes || []).length, 0), sightings: n("machine.sightings", x => x.pid), reminders: n("machine.remind", x => x.pid), messages: n("machine.drops", x => x.to) };
  }
  const say = (c, nl) => [c.notes && (nl ? `${c.notes} NOTITIE${c.notes === 1 ? "" : "S"}` : `${c.notes} NOTE${c.notes === 1 ? "" : "S"}`), c.sightings && (nl ? `${c.sightings} KEER GEZIEN` : `SEEN ${c.sightings} TIME${c.sightings === 1 ? "" : "S"}`), c.reminders && (nl ? `${c.reminders} HERINNERING${c.reminders === 1 ? "" : "EN"}` : `${c.reminders} REMINDER${c.reminders === 1 ? "" : "S"}`), c.messages && (nl ? `${c.messages} BERICHT${c.messages === 1 ? "" : "EN"}` : `${c.messages} MESSAGE${c.messages === 1 ? "" : "S"}`)].filter(Boolean).join(", ");
  C.erase = { scrub, rechain, count, say };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
