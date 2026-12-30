// THE MACHINE // HERINNERINGEN (feature 85): "als kade er is: vraag om de oplader", "om half 6 eten", "over een kwartier thee", "als ik terug ben: bel mama".
// Engels en Nederlands, de tijd of persoon mag vooraan of achteraan staan. Geen DOM.
// - parse(): een tijd of persoon uit een zin halen, ook zoals je het zegt: half 6, kwart over 5, straks, morgenmiddag, komende maandag, 3 januari (148).
// - intent(): wat wil je met je herinneringen? Zetten, bekijken, weghalen, verzetten, of zeggen dat er een klaar is of later mag (148).
// - fire/done/later: een herinnering die afgaat blijft openstaan tot je klaar of later zegt (144).
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, esc = s => String(s).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const DAYS = [["sunday", "zondag"], ["monday", "maandag"], ["tuesday", "dinsdag"], ["wednesday", "woensdag"], ["thursday", "donderdag"], ["friday", "vrijdag"], ["saturday", "zaterdag"]], DAYW = DAYS.map(d => d.join("|")).join("|");
  const MONTHS = [["january", "januari", "jan"], ["february", "februari", "feb"], ["march", "maart", "mrt", "mar"], ["april", "apr"], ["may", "mei"], ["june", "juni", "jun"], ["july", "juli", "jul"], ["august", "augustus", "aug"], ["september", "sept", "sep"], ["october", "oktober", "okt", "oct"], ["november", "nov"], ["december", "dec"]], MONW = MONTHS.map(m => m.join("|")).join("|");
  const WHEN = "(?:when(?:ever)?|as soon as|once|if|als|zodra|wanneer)";
  const HERE = "(?:is (?:back|here|home|there|er|binnen|thuis|terug)|(?:er|binnen|thuis|terug|hier) is|arrives?|comes? (?:in|home|back)|comes|gets? here|walks in|shows up|komt|binnenkomt|aankomt|thuiskomt|langskomt|binnenloopt)";
  const ME = "(?:i(?:'m| am| get| come| sit| return)(?: back| down| here| home| at my desk)*|ik (?:weer )?(?:ga zitten|(?:er|terug|thuis|hier) ben|terugkom|thuiskom|terugkomt|achter (?:de|mijn) (?:pc|bureau|computer) (?:zit|kom)|aan (?:het|mijn) bureau (?:zit|kom)))";

  /* ---------- getallen, ook als woord ---------- */
  const NUMS = { een: 1, "één": 1, a: 1, an: 1, one: 1, twee: 2, two: 2, drie: 3, three: 3, vier: 4, four: 4, vijf: 5, five: 5, zes: 6, six: 6, zeven: 7, seven: 7, acht: 8, eight: 8, negen: 9, nine: 9, tien: 10, ten: 10, elf: 11, eleven: 11, twaalf: 12, twelve: 12, dertien: 13, thirteen: 13, veertien: 14, fourteen: 14, vijftien: 15, fifteen: 15, zestien: 16, sixteen: 16, zeventien: 17, seventeen: 17, achttien: 18, eighteen: 18, negentien: 19, nineteen: 19, twintig: 20, twenty: 20, vijfentwintig: 25, "twenty-five": 25, "twenty five": 25, dertig: 30, thirty: 30, veertig: 40, forty: 40, vijfenveertig: 45, "forty-five": 45, "forty five": 45, vijftig: 50, fifty: 50, zestig: 60, sixty: 60, negentig: 90, ninety: 90, "anderhalf": 1.5, "anderhalve": 1.5, "tweeënhalf": 2.5, "tweeenhalf": 2.5, "half an": .5, "een half": .5, "een halve": .5, "a half": .5, half: .5, halve: .5, "een paar": 5, "a few": 5, "a couple of": 3 };
  const WORD = Object.keys(NUMS).sort((a, b) => b.length - a.length).join("|"), NUM = `(\\d{1,3}(?:[.,]\\d)?|${WORD})`, HR = `(\\d{1,2}|${Object.keys(NUMS).filter(k => NUMS[k] >= 1 && NUMS[k] <= 12 && NUMS[k] % 1 === 0 && !/^(?:an?|een paar|a few|a couple of)$/.test(k)).sort((a, b) => b.length - a.length).join("|")})`;
  const num = w => { const k = String(w).toLowerCase(); return k in NUMS ? NUMS[k] : +k.replace(",", "."); };
  const UNIT = "(seconden|seconde|seconds?|secs?|s|minuutjes?|minuten|minuut|minutes?|mins?|m|uurtjes?|uren|uur|hours?|hrs?|h|u|dagen|dag|days?|weken|week|weeks?)", unit = u => /^s/i.test(u) ? 1000 : /^m/i.test(u) ? U.MIN : /^(?:h|u)/i.test(u) ? U.HOUR : /^d/i.test(u) ? U.DAY : 7 * U.DAY;
  const END = "(?=[\\s,:;.!?]|$)", SPAN = `(?:(drie kwartier|three quarters of an hour)|((?:een |a )?(?:kwartier(?:tje)?|quarter of an hour|quarter))|(an? hour and a half|one and a half hours)|${NUM}\\s*${UNIT}(?:\\s+(?:en |and )?${NUM}\\s*${UNIT})?)`, SPANS = 7;
  // m[i..] van SPAN -> milliseconden
  const span = (m, i) => m[i] ? 45 * U.MIN : m[i + 1] ? 15 * U.MIN : m[i + 2] ? 90 * U.MIN : num(m[i + 3]) * unit(m[i + 4]) + (m[i + 5] ? num(m[i + 5]) * unit(m[i + 6]) : 0);

  /* ---------- tijd ---------- */
  const on = (now, days, min) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(Math.floor(min / 60), min % 60, 0, 0); return d.getTime(); };
  const PART = { ochtend: "m", morgen: "m", morning: "m", middag: "a", afternoon: "a", avond: "e", evening: "e", night: "e", nacht: "n" }, PARTW = "(ochtend|middag|avond|nacht|morning|afternoon|evening|night)", TAIL = `(?:[- ]?${PARTW})?`, FIRST = { m: 540, a: 840, e: 1200, n: 1380 }, LAST = { m: 720, a: 1080, e: 1440, n: 1440 };
  const EVERY = "(?:every|each|elke|iedere)", WAKEY = /\b(?:opstaan|wakker|wekker|wek|ontbijt|ontbijten|wake|get up|breakfast|alarm)\b/i, SURE_PRE = "(?:at|om|@|tegen|rond(?: om)?|around|about|by)", ANY_PRE = `(?:${SURE_PRE}|op|voor|for|naar|to|tot|until|till|vanaf|from)`, AP = "(am|pm|a\\.m\\.|p\\.m\\.|uur|u|o'?clock)", MONEY = "(?!\\s*(?:euro|eur|€|%|kg|km|cm|gram|liter|stuks|minu|min\\b))";
  const HOURLY = `\\s(?:${EVERY}\\s+(?:${NUM}\\s+)?(?:uur|uren|hours?|minuten|minuut|minutes?|half ?uur|kwartier)|elk\\s+(?:half ?)?(?:uur|kwartier)|hourly)(?=[\\s,:;.!?]|$)`;
  const GAP = "\u0001";                                               // hier stond een tijd: een los "voor" of "op" ervoor hoort daarbij
  const clean = s => s.replace(new RegExp(`(?:\\s(?:voor|for|op|on|van|of|naar|to|tot|until|vanaf|from|at|om|in|over))+\\s*(?=${GAP})`, "gi"), " ").replace(new RegExp(GAP, "g"), " ").replace(/\s+/g, " ").replace(/^[\s,:;.-]*(?:(?:then|to|that|about|for|dan|dat|om|eraan|er aan|aan|voor)\b[\s,:]*)*/i, "").replace(/[\s,:;.!-]+$/, "").trim();
  // haalt een kloktijd uit de zin -> { min, loose, ap } | { bad } | null. dated: er stond al een dag bij; bare: een los getal telt ook (wekker om 7)
  function clock(find, cut, dated, bare) {
    let m = find(`\\s(?:${ANY_PRE}\\s+)?(noon|midday|midnight|middernacht)${END}`); if (m) { cut(m); return { min: /mid(?:night|dernacht)/i.test(m[1]) ? 1440 : 720 }; }
    const hour = (w, half) => { const h = num(w); return h >= 1 && h <= 12 ? half ? (h % 12 || 12) * 60 - 30 : h * 60 : null; }, out = (m, min, ap, digital) => { cut(m); return min == null || min < 0 ? { bad: 1 } : { min, loose: !digital && !/[ap]\.?m/i.test(ap || "") && min <= 780, ap: /p\.?m/i.test(ap || "") ? "p" : /a\.?m/i.test(ap || "") ? "a" : "" }; };
    // tien over 5, kwart voor zes, vijf voor half 6, a quarter past five, ten to six
    m = find(`\\s(${ANY_PRE}\\s+)?(?:a |een )?(kwart|quarter|${NUM.slice(1, -1)})(?:\\s*(?:minuten|minuut|minutes?|min))?\\s+(over|voor|past|after|to|before)\\s+(half\\s+)?${HR}(?:\\s*${AP})?${MONEY}${END}`);
    if (m) { const q = /^k|^q/i.test(m[2]), n = q ? 15 : num(m[2]), nl = /over|voor/i.test(m[3]), h = hour(m[5], !!m[4]); if (n % 1 === 0 && n < 30 && h != null && (m[1] || q || nl && [5, 10, 20].includes(n))) return out(m, h + (/over|past|after/i.test(m[3]) ? n : -n), m[6]); }
    m = find(`\\s(?:${ANY_PRE}\\s+)?half\\s+(past\\s+)?(\\d{1,2}|${HR.slice(1, -1)})(?:\\s*${AP})?${MONEY}${END}`); if (m) { const h = hour(m[2], !m[1]); return out(m, h == null ? null : m[1] ? h + 30 : h, m[3]); }
    m = find(`\\s(?:${ANY_PRE}\\s+)?(\\d{1,2})(?:[:.](\\d\\d)|[uh](\\d\\d)|\\s+uur\\s+(\\d\\d))\\s*${AP}?${MONEY}${END}`) || find(`\\s${SURE_PRE}\\s+([012]\\d)([0-5]\\d)()()\\s*${AP}?${MONEY}${END}`); if (m) { const h = +m[1], k = +(m[2] || m[3] || m[4]); return out(m, h > 24 || k > 59 ? null : h % 24 * 60 + k, m[5], 1); }
    m = find(`\\s${SURE_PRE}\\s+(\\d{1,2}|${HR.slice(1, -1)})(?:\\s*${AP})?${MONEY}${END}`) || find(`\\s${dated ? `(?:${ANY_PRE}\\s+)?` : `${ANY_PRE}\\s+`}(\\d{1,2}|${HR.slice(1, -1)})\\s*${AP}${MONEY}${END}`) || find(`\\s(\\d{1,2})\\s*(am|pm|a\\.m\\.|p\\.m\\.|o'?clock)${END}`) || bare && find(`^\\s*(?:${ANY_PRE}\\s+)?(\\d{1,2}|${HR.slice(1, -1)})${MONEY}${END}`);
    if (m) { const h = num(m[1]); return out(m, h > 24 ? null : h % 24 * 60, m[2]); }
    return null;
  }
  // people: [{ id, names: [..] }] -> { kind: "time", at, every, text } | { kind: "person", pid, text } | { kind: "me", text } | { err, ask?: "when" | "what" }
  // o.wake: een wekker (7 uur is dan 's ochtends, en 7 is een tijd), o.bare: een timer (10 minuten zonder over)
  function parse(raw, now, people, o) {
    o = o || {}; let s = " " + String(raw).replace(/^\s*(?:please\s+)?(?:remind me|herinner (?:me|mij)(?: er ?aan)?|onthoud)\b/i, "").replace(/[?!.\s]+$/, "").trim() + " ", r = null;
    const cut = m => { s = s.slice(0, m.index) + ` ${GAP} ` + s.slice(m.index + m[0].length); }, find = re => new RegExp(re, "i").exec(s), take = re => { const m = find(re); if (m) cut(m); return m; };
    let m = find(`\\s${WHEN}\\s+${ME}(?=[\\s,:])`);
    if (m) { cut(m); r = { kind: "me" }; }
    if (!r) {
      const all = people.flatMap(p => p.names.filter(Boolean).map(n => [String(n), p.id])).sort((a, b) => b[0].length - a[0].length);
      for (const [n, id] of all) if ((m = find(`\\s${WHEN}\\s+(?:i see\\s+|ik\\s+)?${esc(n)}(?:\\s+(?:zie|${HERE}))?(?=[\\s,:])`)) || (m = find(`^\\s*${esc(n)}\\s*:`))) { cut(m); r = { kind: "person", pid: id }; break; }
      if (!r && (m = find(`\\s${WHEN}\\s+(\\S+)\\s+${HERE}(?=[\\s,:])`))) return { err: `I DO NOT KNOW "${m[1].toUpperCase()}"` };
    }
    if (!r && (m = find(`\\s(?:in|over|binnen)\\s+${SPAN}${END}`) || o.bare && find(`\\s(?:van\\s+|voor\\s+|op\\s+|for\\s+|of\\s+)?${SPAN}${END}`))) { const ms = span(m, 1); if (ms > 0) { cut(m); r = { kind: "time", at: now + ms, every: 0 }; } }
    if (!r) {
      let days = null, every = 0, wd = 0, part = "", step = 1, van = false, date = null; const today = new Date(now).getDay(), P = w => w ? PART[w.toLowerCase()] : "", to = (i, week) => week ? 7 - (today + 6) % 7 + (i + 6) % 7 : (i - today + 7) % 7;
      if (find(HOURLY)) return { err: "EVERY DAY OR EVERY WEEK I CAN DO, NOT EVERY HOUR" };
      if ((m = take(`\\s(?:${EVERY}\\s+(?:werkdag|weekday|doordeweekse dag)|doordeweeks|on weekdays|op werkdagen)${END}`))) { every = 1; wd = 1; }
      else if ((m = take(`\\s(?:${EVERY}\\s+(?:dag|day)|daily|dagelijks)${END}`))) every = 1;
      else if ((m = take(`\\s${EVERY}\\s+(ochtend|morgen|middag|avond|nacht|morning|afternoon|evening|night)${END}`))) { every = 1; part = P(m[1]); }
      else if ((m = take(`\\s(?:the day after tomorrow|overmorgen)${TAIL}${END}`))) { days = 2; part = P(m[1]); }
      else if ((m = take(`\\s(?:tomorrow|morgen)${TAIL}${END}`))) { days = 1; part = P(m[1]); }
      else if ((m = take(`\\s(?:today|vandaag)${END}`))) days = 0;
      else if ((m = take(`\\s(?:(vanochtend|vanmorgen|this morning)|(vanmiddag|this afternoon)|(vanavond|tonight|this evening)|(vannacht))${END}`))) { days = 0; part = m[1] ? "m" : m[2] ? "a" : m[3] ? "e" : "n"; van = true; }
      else {
        const i = w => DAYS.findIndex(d => d.includes(w.toLowerCase()));
        if ((m = take(`\\s(?:(?:on|op)\\s+)?(?:next week|volgende week)\\s+(?:on\\s+|op\\s+)?(${DAYW})${TAIL}${END}`)) || (m = take(`\\s(?:on\\s+|op\\s+)?(${DAYW})${TAIL}\\s+(?:next week|volgende week)${END}`))) { days = to(i(m[1]), true); part = P(m[2]); step = 7; }
        else if ((m = take(`\\s(?:next week|volgende week)${END}`))) days = 7;
        else if ((m = take(`\\s(?:on |op )?(${EVERY} |next |volgende |komende |aankomende |aanstaande |this |deze )?(${DAYW})${TAIL}${END}`))) { const w = (m[1] || "").trim(); days = to(i(m[2]), /^(?:next|volgende)$/i.test(w)); part = P(m[3]); step = 7; if (new RegExp(`^${EVERY}$`, "i").test(w)) every = 7; }
        else {
          const mon = w => MONTHS.findIndex(l => l.includes(w.toLowerCase())); let a = null;
          if ((m = find(`\\s(?:(?:on|op)\\s+)?(?:de |the )?(\\d{1,2})(?:e|de|ste|st|nd|rd|th)?\\s+(?:of\\s+)?(${MONW})\\.?(?:\\s+(20\\d\\d))?${END}`))) a = [+m[1], mon(m[2]), +m[3]]; else if ((m = find(`\\s(?:on\\s+)?(${MONW})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(20\\d\\d))?${END}`))) a = [+m[2], mon(m[1]), +m[3]];
          else if ((m = find(`\\s((?:on|op)\\s+)?(\\d{1,2})[-/](\\d{1,2})(?:[-/](20\\d\\d|\\d\\d))?${END}`)) && (m[1] || +m[2] > 12 || m[4]) && +m[3] >= 1 && +m[3] <= 12) a = [+m[2], +m[3] - 1, m[4] ? +m[4] % 100 + 2000 : 0];
          if (a) { const d = new Date(now), y = a[2] || d.getFullYear(); let x = new Date(y, a[1], a[0], 12); if (x.getMonth() !== a[1] || x.getDate() !== a[0]) return { err: "THAT IS NOT A DATE" }; if (!a[2] && x.getTime() < U.startOfDay(now)) x = new Date(y + 1, a[1], a[0], 12); cut(m); days = Math.round((U.startOfDay(x.getTime()) - U.startOfDay(now)) / U.DAY); date = 1; }
        }
      }
      const sp = take(`\\s(?:('?s ochtends|'?s morgens|in the morning)|('?s middags|in the afternoon)|('?s avonds|in the evening|at night)|('?s nachts))${END}`); if (sp) part = sp[1] ? "m" : sp[2] ? "a" : sp[3] ? "e" : "n";
      const c = clock(find, cut, days != null || every || !!part, o.wake); if (c && c.bad) return { err: "THAT IS NOT A TIME" };
      // straks, zo meteen: alleen aan het begin of eind van de zin, anders hoort het bij wat je wilt onthouden
      if (!c && days == null && !every && !part) { const l = "(?:(zo ?meteen|zo ?dadelijk|dadelijk|in a (?:bit|moment|minute)|shortly|soon)|(straks|later(?: vandaag| today)?))"; if ((m = find(`^\\s*(?:${l}|zo)${END}`) || find(`\\s${l}\\s*$`))) { cut(m); r = { kind: "time", at: now + (m[2] ? 60 : 15) * U.MIN, every: 0 }; } else { const text = clean(s); return { err: text ? "WHEN? // FOR EXAMPLE: at 17:00, in 20 min, when kade arrives, when i am back" : "WHAT SHOULD I REMIND YOU OF, AND WHEN?", ask: "when", text }; } }
      if (!r) {
        let min = c ? c.min : null, h12 = c && c.loose; if (c && c.ap === "p" && min < 720) min += 720; if (c && c.ap === "a" && min >= 720) min -= 720;
        if (part && h12 && min != null) { if (part === "e" && min < 720 || part === "a" && min < 420 || part === "n" && min >= 360 && min < 720) min += 720; else if (part === "n" && min >= 720 && min < 780) min -= 720; h12 = false; }
        if (h12 && (days || every) && min < 420 && !o.wake && !WAKEY.test(s)) min += 720;                                                               // "morgen om 5 uur" is 's middags, "morgen om 7 uur" 's ochtends
        const free = min == null; if (free) min = part ? FIRST[part] : 540; let at = on(now, days || 0, min); if (part === "n" && !free && min < 360 && van) at = on(now, 1, min);
        if (at <= now && van && free && now < on(now, 0, LAST[part])) at = Math.min(now + U.HOUR, on(now, 0, 1439));                       // vanavond, en het is al half tien: over een uur
        if (at <= now && days == null && !every && h12 && !o.wake && min < 720 && on(now, 0, min + 720) > now) at = on(now, 0, min + 720);                   // "om 5" in de middag is vanmiddag
        if (at <= now && days === 0 && h12 && min < 720 && on(now, 0, min + 720) > now) at = on(now, 0, min + 720);
        if (at <= now) { if (days != null && step !== 7) return { err: "THAT MOMENT HAS ALREADY PASSED" }; at = on(now, (days || 0) + step, min + (days == null && !every && h12 && min < 420 && !o.wake && !WAKEY.test(s) ? 720 : 0)); }      // "om 1 uur", en het is al half drie: morgenmiddag
        r = { kind: "time", at, every }; if (wd) { r.wd = 1; if (off(at)) r.at = next(at, 1, now, 1); }
      }
    }
    r.text = clean(s); return r.text ? r : { ...r, err: "WHAT SHOULD I REMIND YOU OF?", ask: "what" };
  }
  const off = t => [0, 6].includes(new Date(t).getDay());               // weekend
  function next(at, every, now, wd) { const d = new Date(at); do d.setDate(d.getDate() + every); while (d.getTime() <= now || wd && off(d.getTime())); return d.getTime(); }

  /* ---------- wat wil je met je herinneringen? ---------- */
  const flat = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019`]/g, "'").toLowerCase().replace(/["()!?]+/g, " ").replace(/[.,;:]+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
  const NOUN = "(?:herinnering(?:en)?|reminders?|wekkers?|timers?|alarm(?:en|s)?)", bell = n => /^w|^a/.test(n || "") ? "wake" : /^t/.test(n || "") ? "timer" : "", isBell = (x, b) => x.bell === b || !!x.bell && x.bell !== "timer" && (b === "wake" ? /wake|wekker|opstaan/i.test(x.text) : /timer/i.test(x.text));
  const X = "xxq", only = (t, now, people) => { for (const pre of ["", "om "]) { const r = parse(`${pre}${t} ${X}`, now, people); if (!r.err && r.text === X && r.kind === "time") return r; } return null; };
  const LIST = /^(?:(?:laat|toon|show|list|geef)(?: (?:me|mij|al|alle|all|mijn|my|de|the|eens|even))* (?:herinneringen|reminders|wekkers|timers)(?: zien)?|(?:welke|wat voor|what|which) (?:herinneringen|reminders|wekkers|timers|alarms).*|wat (?:zijn|waren) (?:mijn|de|al mijn) (?:herinneringen|wekkers|timers)|what are (?:my|the) (?:reminders|timers|alarms)|(?:heb ik|staan er|zijn er)(?: (?:nog|ook|al))* (?:herinneringen|wekkers|timers|een (?:wekker|timer|herinnering)).*|(?:staat|is) er(?: (?:nog|al))* een (?:wekker|timer|herinnering)(?: (?:aan|gezet))?|do i have (?:any |a )?(?:reminders?|timers?|alarms?).*|(?:mijn |my |alle |all )?(?:herinneringen|reminders)|(?:waar|waaraan) moet je (?:me|mij)(?: (?:nog|allemaal|aan|er))* herinneren|what (?:do|should) you (?:have to )?remind me (?:of|about))$/;
  const DONE = /^(?:(?:ik ben|dat is|het is|is|al|ja|i'm|it's|that's|all) )?(?:klaar|gedaan|afgerond|done|finished)$|^(?:(?:dat |het )?heb ik (?:al |net )?gedaan|ik heb (?:het|dat) (?:al |net )?gedaan|(?:i )?(?:already |just )?did (?:it|that|already)|i have done (?:it|that)|vink (?:het|hem|dat|die) (?:maar )?af|check it off)$/, ACK = /^(?:ja|j|yes|y|yep|ok|oke|okay|prima)$/;
  const LATER = /^(?:nog niet|(?:nu )?even niet|niet nu|nu niet|(?:doe maar )?(?:even )?later|even wachten|wacht(?: even)?|snooze|not (?:now|yet)|(?:herinner (?:me|mij)(?: er)?|remind me)(?: (?:later|nog een keer|nog eens|weer|again|aan))+|nog een keer|nog eens|again|(?:vraag|zeg) (?:het )?(?:(?:me|mij) )?(?:(?:straks|later|zo) )?(?:nog een keer|nog eens|opnieuw|weer))$/, FILL = /\b(?:nog een keer|nog eens|opnieuw|weer|again|once more|herinner (?:me|mij)|remind me|snooze|er ?aan|er|aan|dan|maar|liever|doe|pas|only|instead|of it|about it|it)\b/g;
  const TALKY = /(?:^|\s)(?:ik|je|jij|we|wij|hij|zij|ze|er|het|is|zijn|was|komt|komen|heb|hebt|heeft|hebben|ga|gaat|gaan|moet|i|you|he|she|they|it|there|am|are|will|have|has|i'm|i'll)(?=\s|$)/i, TOLD = /^(?:zet|schakel|moet je|mag je|kan je|kun je|wil je|doe je|start|stop|verberg|sluit|turn|switch|hide|close|you)\b/i;
  const words = s => flat(s).split(" ").filter(w => w.length > 2 && !/^(?:de|het|een|the|aan|voor|over|van|met|about|for|naar|mijn|herinnering|reminder|nummer|timer|wekker|alarm|die|dat|that)$/.test(w));
  const about = (list, s) => { const w = words(s); return w.length ? list.filter(x => { const t = flat(x.text); return w.every(y => t.includes(y)); }) : []; };
  // om welke gaat het? -> [nummers]; leeg = dat moet ze nog vragen; none = dat nummer bestaat niet
  function target(rest, noun, o) {
    const l = o.list || [], n = /(?:^|\s)(?:nummer |nr |number |#)?(\d{1,4})(?=\s|$)/.exec(rest); if (n) return l.some(x => x.nr === +n[1]) ? { nrs: [+n[1]] } : { nrs: [], none: +n[1] };
    if (/(?:^|\s)(?:alle|al|all|every|alles)(?=\s|$)/.test(rest)) return { nrs: l.map(x => x.nr), sure: 1 }; if (/(?:^|\s)(?:laatste|last|nieuwste|latest)(?=\s|$)/.test(rest) && l.length) return { nrs: [Math.max(...l.map(x => x.nr))] };
    const a = about(l, rest); if (a.length) return { nrs: a.length === 1 ? [a[0].nr] : [], some: a.map(x => x.nr) }; if (words(rest).length) return { nrs: [], text: words(rest).join(" ") };
    const b = bell(noun), bl = b ? l.filter(x => isBell(x, b)) : []; if (b) return { nrs: bl.length === 1 ? [bl[0].nr] : [], some: bl.map(x => x.nr) };
    if (o.last && l.some(x => x.nr === o.last)) return { nrs: [o.last] }; if (o.open) return { nrs: [o.open.nr] }; return { nrs: l.length === 1 ? [l[0].nr] : [] };
  }
  // o: { now, people, list, open: de herinnering die openstaat (kaart in beeld), last: nummer van de laatste die je net zette }
  // -> { do: "add", r, sure? } | { do: "list" } | { do: "drop", nrs, sure? } | { do: "move", nrs, at } | { do: "done", nr } | { do: "later", nr, at } | null = dit gaat niet over herinneringen
  function intent(raw, o) {
    const src = String(raw).trim(), t = flat(src), asks = /\?\s*$/.test(src), { now, people } = o, list = o.list || []; let m; if (!t || src.length > 260) return null;
    if (o.open) {
      const nr = o.open.nr, fresh = now - o.open.due < 60000; if (DONE.test(t) || fresh && ACK.test(t)) return { do: "done", nr }; if ((m = /^(?:ik ben )?(?:klaar|done|finished) (?:met|with) (.+)$/.exec(t) || /^(.+?) (?:is )?(?:gedaan|klaar|done)$/.exec(t)) && about([o.open], m[1]).length) return { do: "done", nr };
      if (LATER.test(t) || fresh && /^(?:nee|n|no|nope)$/.test(t)) return { do: "later", nr, at: now + 10 * U.MIN }; let w = t.replace(FILL, " ").replace(/\s+/g, " ").trim(); if (new RegExp(`^${SPAN}$`).test(w)) w = "over " + w; const r = !asks && w && w.split(" ").length <= 7 && only(w, now, people); if (r && !r.every) return { do: "later", nr, at: r.at };
    }
    if (LIST.test(t)) return { do: "list" };
    // weghalen
    if ((m = new RegExp(`^(?:verwijder|wis|schrap|annuleer|stop|cancel|delete|remove|clear|erase|dismiss|turn off)\\s+(.*?)\\b(${NOUN})\\b(.*)$`).exec(t) || new RegExp(`^haal\\s+(.*?)\\b(${NOUN})\\b(.*?)\\s+weg$`).exec(t) || new RegExp(`^(?:zet|doe)\\s+(.*?)\\b(${NOUN})\\b(.*?)\\s+uit$`).exec(t))) {
      const b = bell(m[2]); if (b && !list.some(x => isBell(x, b)) && !/\d|all/.test(m[1] + m[3])) return words(m[1] + m[3]).length ? null : { do: "drop", nrs: [], empty: b }; const x = target(`${m[1]} ${m[3]}`.trim(), m[2], o); return b === "timer" && x.text ? null : { do: "drop", ...x };
    }
    // verzetten
    const fresh = o.last && list.find(x => x.nr === o.last); let v = null, when = "";
    if ((m = new RegExp(`^(?:zet|verzet|verplaats|verschuif|schuif|doe|move|change|reschedule|set|push|postpone|put)\\s+(?!(?:een|a|an|nieuwe|new)\\s)(.*?)\\b(${NOUN})\\b(.*)$`).exec(t))) { const b = bell(m[2]), k = new RegExp(`^(.*?)\\s*(?:\\b(?:op|naar|om|to|at|for|tot|until)\\s+(?!de |het |the )(.+)|\\b((?:nog )?${SPAN}\\s+(?:later|eerder|vroeger|earlier)))$`).exec(m[3]); if (k && !(b && !list.some(x => isBell(x, b)))) { v = target(`${m[1]} ${k[1]}`.trim(), m[2], o); when = k[2] || k[3]; } }
    else if (fresh && (m = /^(?:(?:nee|toch|no|oh|liever),? )*(?:zet|verzet|verplaats|doe|move|set|put|change) (?:hem|het|dat|die|it|that)(?: (?:maar|toch|liever))* (?:op |naar |om |to |at |for )?(.+)$/.exec(t) || /^(?:(?:nee|toch|no|oh),? )*(?:maak er (.+) van|make it (.+)|(?:nee|no|toch),? (?:om |at )(.+))$/.exec(t))) { v = { nrs: [o.last] }; when = m[1] || m[2] || m[3]; }
    else if ((m = /^(?:verzet|verplaats|verschuif|move|reschedule|postpone)\s+(.+?)\s+(?:naar|op|to|until|tot)\s+(.+)$/.exec(t)) && about(list, m[1]).length === 1 || (m = new RegExp(`^(?:verzet|verplaats|verschuif|move|reschedule|postpone)\\s+(.+?)\\s+((?:nog )?${SPAN}\\s+(?:later|eerder|vroeger|earlier))$`).exec(t)) && about(list, m[1]).length === 1) { v = { nrs: [about(list, m[1])[0].nr] }; when = m[2]; }
    if (v && when) {
      const x = v.nrs.length === 1 && list.find(x => x.nr === v.nrs[0]), rel = new RegExp(`^(?:nog )?${SPAN}\\s+(later|eerder|vroeger|earlier)$`, "i").exec(when); let at = null;
      if (rel) { if (x || !v.nrs.length) at = x && x.kind === "time" && !x.due ? x.at + (/later/i.test(rel[SPANS + 1]) ? 1 : -1) * span(rel, 1) : now + span(rel, 1); } else { const r = only(when, now, people); if (r) at = r.at; }
      if (at != null) return at <= now ? { do: "move", ...v, bad: 1 } : { do: "move", ...v, at };
    }
    // een nieuwe
    const add = (rest, p, extra) => ({ do: "add", r: { ...parse(rest, now, people, p), ...extra } });
    if ((m = /^(?:please\s+)?(?:kan|kun|wil|zou)\s+(?:je|jij|u)\s+(?:me|mij)\s+(.*?)\s*(?:helpen\s+)?(?:er ?aan\s+)?herinneren(?:\s+(?:aan|dat|om))?\b(.*)$/i.exec(src))) return add(`${m[1]} ${m[2]}`);
    if ((m = /^(?:please\s+|(?:can|could|will|would)\s+you\s+(?:please\s+)?|alsjeblieft\s+)?(?:remind me|herinner (?:me|mij)(?: er ?aan)?|laat (?:me|mij) niet vergeten|don'?t let me forget|help (?:me|mij) onthouden|help me (?:to )?remember)\b(.*)$/i.exec(src))) return add(m[1]);
    // een wekker of een timer: zonder tekst is dat ook genoeg
    const ring = (rest, b, loose) => { let r = parse(rest, now, people, { wake: b === "wake", bare: b === "timer" && !loose }); if (r.ask === "what") { r = { ...r, text: b === "wake" ? "WAKE UP" : "TIMER" }; delete r.err; delete r.ask; } return { do: "add", r: { ...r, bell: b } }; };
    if ((m = new RegExp(`^(?:zet|maak|stel|start|voeg|set|make|create|add|nieuwe|new)\\s+(?:(?:even|maar|een|de|mijn|a|an|the|my|nieuwe|new)\\s+)*(${NOUN})(?:\\s+(?:toe|in|aan))?\\b(.*)$`, "i").exec(src) || /^(timer|wekker|alarm|herinnering|reminder)\b[:\s]+(.+)$/i.exec(src)) && !asks) { const b = bell(m[1].toLowerCase()); if (b) { const x = ring(m[2], b); return x.r.err && !/\d/.test(m[2]) && x.r.text ? null : x; } return add(m[2]); }
    if ((m = /^(?:wek|maak)\s+(?:me|mij)\s+(.+?)(?:\s+wakker)?$/i.exec(src) || /^wake\s+me(?:\s+up)?\s+(.+)$/i.exec(src)) && (!/^maak/i.test(src) || /wakker$/i.test(t))) { const x = ring(m[1], "wake"); return x.r.err ? null : x; }
    if ((m = /^(?:waarschuw|roep)\s+(?:me|mij)\s+(.+)$/i.exec(src) || /^geef\s+(?:(?:me|mij)\s+)?(?:een\s+)?(?:seintje|signaal|melding)\s+(.+)$/i.exec(src) || /^geef\s+(?:(?:me|mij)\s+)?(.+?)\s+een\s+(?:seintje|signaal|melding)\b(.*)$/i.exec(src) || /^(?:vergeet niet|don'?t forget|ik mag niet vergeten|ik moet niet vergeten)\s+(.+)$/i.exec(src) || /^(?:zeg|vertel)\s+(?:het\s+)?(?:(?:tegen|aan)\s+)?(?:me|mij|het)\s+(.+)$/i.exec(src) || /^(?:tell|alert|warn|ping)\s+me\s+(.+)$/i.exec(src) || /^laat\s+(?:het\s+)?(?:me|mij)\s+(.+?)\s+weten\b(.*)$/i.exec(src))) { const x = ring(m[2] ? `${m[1]} ${m[2]}` : m[1], "timer", true); if (x.r.err || x.r.kind !== "time") return null; if (x.r.text !== "TIMER") delete x.r.bell; return x; }
    if (asks) return null;
    if (new RegExp(`^${WHEN}\\s`, "i").test(src)) { const r = parse(src, now, people); return r.err || r.kind === "time" ? null : { do: "add", r, ...(TOLD.test(r.text) ? { sure: 1 } : {}) }; }
    const start = new RegExp(`^(?:${ANY_PRE}\\s+)?(?:half|kwart|quarter|\\d|over\\s|in\\s+\\d|at\\s|om\\s|morgen|overmorgen|tomorrow|vanavond|vanmiddag|tonight|${DAYW}|${EVERY}\\s)`, "i").test(src) && !TALKY.test(src); if (!start || t.split(" ").length > 14) return null;
    const r = parse(src, now, people); if (r.err || r.kind !== "time") return null; if (r.every) return new RegExp(`\\d|half|kwart|${PARTW}`, "i").test(src) ? { do: "add", r } : null; return { do: "add", r, sure: 1 };
  }
  // antwoord op "wanneer?" of "waaraan?" -> de hele herinnering | "stop" | null = dat ging ergens anders over
  function complete(p, line, now, people) {
    const t = flat(line); if (/^(?:laat maar|niks|niets|nee|stop|cancel|annuleer|never ?mind|nothing|no)$/.test(t)) return "stop"; if (/\?\s*$/.test(line)) return null;
    if (p.ask === "when" && !p.text) { const r = parse(line, now, people); return r.err && !r.text && !r.at ? null : r; }                    // "zet een herinnering": eerst wat, dan wanneer
    if (p.ask === "when") { let r = parse(`${line} ${p.text}`, now, people); if (r.err) r = parse(`om ${line} ${p.text}`, now, people); return r.err || r.text !== p.text ? null : { ...r, ...(p.bell ? { bell: p.bell } : {}) }; }
    const text = clean(" " + line + " "); if (!text || text.length > 160) return null; const r = { ...p, text }; delete r.err; delete r.ask; return r;
  }

  /* ---------- afgaan, klaar, later ---------- */
  // due = sinds wanneer hij openstaat, was = voor wanneer hij bedoeld was
  const open = list => list.filter(x => x.due).sort((a, b) => a.due - b.due), ready = (x, now, here) => !!x.armed && (x.kind === "time" ? now >= x.at && (!x.due || x.every > 0) : !x.due && (x.kind === "me" || here.has(x.pid)));
  function fire(x, now) { if (x.kind === "time") x.was = x.at; x.due = now; if (x.every) x.at = next(x.at, x.every, now, x.wd); return x; }
  const shut = x => { delete x.due; delete x.was; };
  function done(db, x) { if (x.every) shut(x); else db.list = db.list.filter(y => y !== x); }
  // later: een herhalende blijft zoals hij was, met een losse ernaast
  function later(db, x, at) { let y = x; if (x.every) { y = { ...x, nr: ++db.seq, every: 0 }; db.list.push(y); } shut(x); shut(y); y.kind = "time"; y.at = at; y.armed = true; delete y.pid; return y; }
  C.remind = { parse, next, intent, complete, open, ready, fire, done, later };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
