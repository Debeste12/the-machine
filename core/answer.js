// THE MACHINE // GEWONE VRAGEN (feature 93): "wanneer was kade er voor het laatst", "who was here yesterday", "hoe lang zat ik vandaag aan mijn bureau".
// Het antwoord komt rechtstreeks uit de waarnemingen, dus zonder taalmodel en zonder verzinnen. Past de vraag niet precies, dan null.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, GAP = 10 * U.MIN, D = 86400000;
  const DAYS = [["sunday", "zondag"], ["monday", "maandag"], ["tuesday", "dinsdag"], ["wednesday", "woensdag"], ["thursday", "donderdag"], ["friday", "vrijdag"], ["saturday", "zaterdag"]];
  const hm = t => { const d = new Date(t); return `${U.pad2(d.getHours())}:${U.pad2(d.getMinutes())}`; };
  const shift = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  const dur = ms => { const m = Math.round(ms / U.MIN); return m < 1 ? "<1 MIN" : m < 60 ? `${m} MIN` : `${Math.floor(m / 60)} H${m % 60 ? ` ${m % 60} MIN` : ""}`; };
  // tijdvak: wat query.js al kent, plus eergisteren en weekdagen (de laatste die geweest is)
  function span(q, now) {
    const s = q.toLowerCase(), today = U.startOfDay(now);
    if (/day before yesterday|eergisteren/.test(s)) return { from: shift(today, -2), to: shift(today, -1), label: "eergisteren", day: true };
    for (let i = 0; i < 7; i++) if (new RegExp(`\\b(?:${DAYS[i].join("|")})(?:s|en)?\\b`).test(s)) { const n = (new Date(now).getDay() - i + 7) % 7 || 7, from = shift(today, -n); return { from, to: shift(from, 1), day: true }; }
    const w = C.query.parseWindow(s, now); if (!w) return null; if (w.label === "YESTERDAY") w.from = shift(today, -1);
    return { from: w.from, to: w.to, day: w.to - w.from <= 26 * U.HOUR };
  }
  // losse waarnemingen van één persoon (alle camera's samen) -> bezoeken
  function visits(list, pid, from, to) {
    const out = [];
    for (const s of list.filter(s => s.pid === pid && s.e >= from && s.s < to).sort((a, b) => a.s - b.s)) {
      const l = out[out.length - 1], a = Math.max(s.s, from), b = Math.min(s.e, to);
      if (l && a - l.e < GAP) { l.e = Math.max(l.e, b); l.cam = s.cam; } else out.push({ s: a, e: b, cam: s.cam });
    }
    return out;
  }
  function inView(list, pid, from, to) {                           // echte tijd in beeld, dubbele camera's tellen één keer
    let sum = 0, end = 0; for (const s of list.filter(s => s.pid === pid && s.e >= from && s.s < to).sort((a, b) => a.s - b.s)) { const a = Math.max(s.s, from, end), b = Math.min(s.e, to); if (b > a) { sum += b - a; end = b; } } return sum;
  }
  // w: { now, people, sightings, unknowns, present, watched(from, to) -> ms }, o: { me: pid, name(p), cam(tag), nl }
  function answer(raw, w, o) {
    const q = " " + String(raw || "").toLowerCase().replace(/[?!.,"]+/g, " ").replace(/\s+/g, " ").trim() + " ", nl = o.nl, now = w.now, T = (e, n) => nl ? n : e;
    if (q.split(" ").length > 16 || /\b(why|waarom|should|moet|zou|will|zal|could|kun|can|think|denk|vind|gaat? het|je|jou|jij|you)\b/.test(q.replace(/\b(heb|zag|have|did|do) (je|jij|you)\b/g, " ").replace(/\b(je|jij|you) (?=.*(gezien|zag|saw|see|seen))/g, " "))) return null;
    if (/\b(komt|komen|coming)\b/.test(q)) return null;                  // dat gaat over straks, niet over wie er al was
    if (/\b(meestal|gewoonlijk|doorgaans|normaal|normaliter|gemiddeld|altijd|usually|normally|typically|generally|average|always)\b/.test(q)) return null;      // dat gaat over alle dagen, niet over vandaag
    const named = C.query.findPeople(q, w.people), self = !named.length && /\b(i|me|ik|mij)\b/.test(q) && o.me ? w.people.find(p => p.id === o.me) : null;
    if (named.length > 1) return null; const p = named[0] || self, sp = span(q, now), S = w.sightings, nm = p ? (self ? T("YOU", "JE") : o.name(p)) : "";
    const day = t => { const n = Math.round((U.startOfDay(now) - U.startOfDay(t)) / D); return n === 0 ? T("TODAY", "VANDAAG") : n === 1 ? T("YESTERDAY", "GISTEREN") : n < 7 ? T("", "") + DAYS[new Date(t).getDay()][nl ? 1 : 0].toUpperCase() : `${new Date(t).getDate()}/${new Date(t).getMonth() + 1}`; };
    const label = x => x.day ? day(x.from) : T("IN THAT TIME", "IN DIE TIJD"), at = t => `${day(t)} ${T("AT", "OM")} ${hm(t)}`, here = p && w.present && w.present.has(p.id);
    const blind = x => { const t = w.watched ? w.watched(x.from, Math.min(x.to, now)) : 1e12, all = Math.min(x.to, now) - x.from; return t < 60000 ? T(" // BUT I WAS NOT WATCHING THEN", " // MAAR IK KEEK TOEN NIET") : t < all * .5 ? T(` // I WAS ONLY ON FOR ABOUT ${dur(t)} OF THAT TIME`, ` // IK STOND MAAR ONGEVEER ${dur(t)} VAN DIE TIJD AAN`) : ""; };
    const today = { from: U.startOfDay(now), to: now, day: true }, cams = l => [...new Set(l.map(v => o.cam(v.cam)))].slice(0, 3).join(", "), out = (text, extra) => ({ text, pid: p && !self ? p.id : null, ...extra });
    const list = l => l.length <= 4 ? l.map(v => `${hm(v.s)}-${hm(v.e)}`).join(", ") : `${l.slice(0, 3).map(v => `${hm(v.s)}-${hm(v.e)}`).join(", ")} ${T("AND", "EN")} ${l.length - 3} ${T("MORE", "MEER")}`;

    // wie was er
    if (!p && /^ (who|wie|zijn er|is er|was er|were there|was there|did any|has any|heb je iemand)\b/.test(q) && /\b(here|hier|er|there|thuis|home|seen|see|gezien|zag|binnen|langs|geweest|came|kwam|kwamen|visited|now|nu|anyone|anybody|iemand)\b/.test(q)) {
      if (/\b(is|zijn|are)\b/.test(q) && !sp || /\b(right now|nu|now)\b/.test(q)) { const l = w.people.filter(p => w.present && w.present.has(p.id)); return out(l.length ? `${T("IN VIEW NOW", "NU IN BEELD")}: ${l.map(o.name).join(", ")}` : T("NOBODY I KNOW IS IN VIEW", "NIEMAND DIE IK KEN IS IN BEELD")); }
      const x = sp || today, l = w.people.filter(p => p.id !== o.me).map(p => ({ p, v: visits(S, p.id, x.from, x.to) })).filter(a => a.v.length).sort((a, b) => a.v[0].s - b.v[0].s), u = new Set((w.unknowns || []).filter(a => a.e >= x.from && a.s < x.to).map(a => a.no)).size;
      if (/\b(most|vaakst|meest)\b/.test(q)) { const t = l.map(a => ({ ...a, t: inView(S, a.p.id, x.from, x.to) })).sort((a, b) => b.v.length - a.v.length || b.t - a.t); return out(t.length ? t.slice(0, 3).map((a, i) => `${i + 1}. ${o.name(a.p)} (${a.v.length}X, ${dur(a.t)})`).join("  ") : T("NOBODY", "NIEMAND") + blind(x)); }
      const strangers = u ? `${u} ${T(u === 1 ? "STRANGER" : "STRANGERS", u === 1 ? "ONBEKENDE" : "ONBEKENDEN")}` : "";
      return out(`${label(x)}: ${[...l.slice(0, 8).map(a => `${o.name(a.p)} ${x.to - x.from <= 26 * U.HOUR ? list(a.v) : `${a.v.length}X`}`), l.length > 8 ? `${T("AND", "EN")} ${l.length - 8} ${T("OTHERS", "ANDEREN")}` : "", strangers].filter(Boolean).join(" // ") || T("NOBODY BUT YOU", "NIEMAND BEHALVE JIJ")}${blind(x)}`);
    }
    if (!p) return null;
    const all = S.filter(s => s.pid === p.id), last = all.reduce((a, s) => !a || s.e > a.e ? s : a, null), never = () => out(self ? T("I HAVE NOT SEEN YOU YET", "IK HEB JE NOG NIET GEZIEN") : T(`I HAVE NEVER SEEN ${nm}`, `IK HEB ${nm} NOG NOOIT GEZIEN`)), x = sp || today;
    // hoe vaak, hoe lang
    if (/\b(how often|how many times|hoe vaak|hoeveel keer)\b/.test(q)) {
      const y = sp || { from: shift(U.startOfDay(now), -6), to: now }, v = visits(S, p.id, y.from, y.to), n = new Set(v.map(a => U.dayKey(a.s))).size; if (!last) return never();
      return out(`${nm}: ${v.length}X ${sp ? label(y) : T("IN THE LAST 7 DAYS", "IN DE AFGELOPEN 7 DAGEN")}${v.length && !y.day ? T(`, ON ${n} ${n === 1 ? "DAY" : "DAYS"}`, `, OP ${n} ${n === 1 ? "DAG" : "DAGEN"}`) : ""}${v.length ? "" : blind(y)}`);
    }
    if (/\b(how long|hoe lang|hoeveel uur|how many hours|hoeveel tijd|how much time)\b/.test(q)) { if (self && !/\b(desk|bureau|here|hier|pc|computer|laptop|sit|sat|sitting|zat|zit|gezeten|in view|in beeld)\b/.test(q)) return null; if (!last) return never(); if (/\b(ago|geleden)\b/.test(q)) return out(here ? T(`${nm}: IN VIEW NOW`, `${nm}: NU IN BEELD`) : `${dur(now - last.e)} ${T("AGO", "GELEDEN")}, ${at(last.e)}`);
      const t = inView(S, p.id, x.from, x.to); return out(`${label(x)}: ${t ? dur(t) : T("NOT SEEN", "NIET GEZIEN")}${t ? T(" IN VIEW", " IN BEELD") : ""}${blind(x)}`); }
    // het laatst, of waar
    if (/\b(last|laatst|laatste|most recently)\b/.test(q) && !/\b(last|laatste?) (week|night|hour|uur|\d)/.test(q) || /^ (where|waar)\b/.test(q) && !self) {
      if (!last) return never(); if (here) { const pr = self && all.filter(s => s.e < now - GAP).reduce((a, s) => !a || s.e > a.e ? s : a, null); return out(self ? T("YOU ARE RIGHT HERE", "JE ZIT HIER") + (pr ? T(`, BEFORE THAT ${at(pr.e)}`, `, DAARVOOR ${at(pr.e)}`) : "") : T(`${nm} IS IN VIEW NOW`, `${nm} IS NU IN BEELD`) + ` @ ${o.cam(last.cam)}`); }
      return out(T(`LAST SAW ${nm} ${at(last.e)}, ${dur(now - last.e)} AGO`, `${nm} VOOR HET LAATST GEZIEN ${at(last.e)}, ${dur(now - last.e)} GELEDEN`) + ` @ ${o.cam(last.cam)}`, { ts: last.e });
    }
    // hoe laat kwam of ging
    if (/^ (what time|hoe laat|when|wanneer)\b/.test(q)) {
      if (!/\b(kwam|kwamen|came|come|arrived?|here|hier|er|home|thuis|binnen|langs|seen|see|gezien|zag|start(ed)?|begin|began|begon|started|sit|zat|leave|left|go|went|weg|ging|vertrok|gegaan|stop(ped|te)?)\b/.test(q)) return null; if (!last) return never(); if (!sp && /\b(komt|comes?|coming|gaat)\b/.test(q)) return null;
      const go = /\b(leave|left|go|weg|ging|vertrok|gegaan)\b/.test(q); let y = x, v = visits(S, p.id, y.from, y.to); if (!v.length && !sp) { y = { from: U.startOfDay(last.s), to: shift(U.startOfDay(last.s), 1), day: true }; v = visits(S, p.id, y.from, y.to); }
      if (!v.length) return out(`${label(y)}: ${nm} ${T("NOT SEEN", "NIET GEZIEN")}${blind(y)}`); const f = v[0], e = v[v.length - 1], still = here && y.to >= now;
      return out(go ? still ? T(`${nm}: STILL HERE`, `${nm}: NOG STEEDS HIER`) : `${nm} ${T("LAST IN VIEW", "VOOR HET LAATST IN BEELD")} ${at(e.e)}` : `${nm} ${T("FIRST SEEN", "VOOR HET EERST GEZIEN")} ${at(f.s)}${still ? T(", STILL HERE", ", NOG STEEDS HIER") : T(`, UNTIL ${hm(e.e)}`, `, TOT ${hm(e.e)}`)}`);
    }
    // was die er
    if (/^ (was|were|is|are|did|have|has|heb|zag|ben|kwam|zat)\b/.test(q) && (/\b(here|hier|er|there|thuis|home|see|seen|gezien|zag|binnen|langs|geweest|come|kwam|desk|bureau)\b/.test(q) || sp)) {
      if (!sp && /^ (is|are|ben)\b/.test(q)) return out(here ? T(`YES. ${nm} IS IN VIEW NOW`, `JA. ${nm} IS NU IN BEELD`) : last ? T(`NOT IN VIEW. LAST SAW ${nm} ${at(last.e)}`, `NIET IN BEELD. ${nm} VOOR HET LAATST GEZIEN ${at(last.e)}`) : never().text);
      const v = visits(S, p.id, x.from, x.to); return out(v.length ? `${T("YES", "JA")}. ${label(x)} ${x.to - x.from <= 26 * U.HOUR ? list(v) : `${v.length}X`} @ ${cams(v)}` : `${T("NO. NOT SEEN", "NEE. NIET GEZIEN")} ${label(x)}${blind(x)}${last ? T(`. LAST TIME: ${at(last.e)}`, `. LAATSTE KEER: ${at(last.e)}`) : ""}`);
    }
    return null;
  }
  C.answer = { answer, visits, inView, span };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
