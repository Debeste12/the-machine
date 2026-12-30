// THE MACHINE // CORE: aanvullen met Tab. Per commando staat hier wat erachter mag komen, woord voor woord, zodat je de hele regel met Tab kunt maken.
// - GRAMMAR: mogelijkheden gescheiden door " | ", woorden door een spatie, keuzes op dezelfde plek door "/", en "_" is een spatie binnen een keuze.
// - <naam> = een lijst uit ctx.src (personen, camera's, nummers) of, als die lijst niet bestaat, iets wat je zelf typt (dan alleen een hint).
// - links(): welke stukjes van een regel zijn een commando dat je kunt aanklikken. Geen DOM.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const ONOFF = "on/off";
  const GRAMMAR = { __proto__: null,
    "/help": "all/1/2/3/4/5/6/7", "/console": "<page>", "/overview": "", "/numbers": "", "/timeline": "", "/network": "", "/map": "", "/cases": "", "/clear": "", "/status": "", "/scan": "", "/systemcheck": "", "/briefing": "", "/memory": "", "/backup": "", "/export": "", "/import": "", "/connect": "", "/style": "", "/lock": "", "/exit": "", "/reboot": "", "/password": "", "/sudo_admin": "", "/seal": "", "/admin": "", "/people": "", "/identify": "", "/album": "", "/scrub": "", "/week": "", "/fieldtest": "", "/expect": "<name>", "/avoid": "", "/shift": "", "/shadow": "", "/diagnostics": "", "/decode": "",
    "/tag": "<type> <their_name>", "/changetag": "<name> <newtype>", "/rename": "<name> <new_name>", "/rescan": "<name>", "/train": "clear", "/forget": "<name>/backups/all", "/dossier": "<name> clear", "/note": "<name> <text> | <name> clear", "/secret": "<other> <text> | <other> clear", "/voiceprint": "<name> clear", "/watch": "<name> off | clear", "/follow": "me/off/<name>", "/link": "<name> + <name> <relation>", "/unlink": "<name> + <name>", "/declassify": "<name>", "/board": "<name>", "/threat": "<name>", "/review": "clear", "/tune": "reset <name>",
    "/case": "<case> close/open | <case> note <text>", "/number": "<number> right/wrong | <number> close <reason>", "/alibi": "<name>/all <camera> <clock> | <name>/all <camera> yesterday <clock>", "/rewind": "yesterday <clock> | <clock>", "/protocol": "add <example> | test/on/off/delete <protocol> | examples", "/trace": ONOFF + "/clear/<trace>", "/pass": "<other> friendly/indigo/asset/analog 30m/2h/1d/3d | <other> off | log", "/pov": "on/off | auto 5/10/30/off", "/verify": "seal",
    "/mode": "<mode>", "/lang": "en/nl", "/voice": "nl/en/auto", "/performance": "auto/full/lite", "/night": ONOFF + "/auto", "/autodefense": ONOFF, "/log": "clear", "/cams": "<feed>", "/tamper": ONOFF + "/log | accept <feed>", "/restore": "<snapshot>", "/offline": "3/5/10", "/recap": "1/8/24/72",
    "/witness": "clear", "/drop": "<name> <message> | <drop> off/proof | proof", "/video": "<name> | <video> off", "/knock": "learn/" + ONOFF + "/status/clear", "/approach": "on/cover/off", "/covert": ONOFF + "/test", "/cards": ONOFF, "/nod": "test/" + ONOFF, "/today": ONOFF, "/vigil": ONOFF + "/now/dark/light", "/contact": ONOFF, "/nearby": ONOFF + "/10/25/50/100/key | at <town> | add <link> | clear", "/talk": ONOFF + " | show on/off | forget <nr>",
    "/remind": "at <clock> <what> | in_20_min/in_1_hour/tomorrow_at_9:00/when_i_am_back: <what> | when <name> arrives: <what> | every_day_at <clock> <what> | done <reminder> | again", "/focus": "25/45/60/90 <what> | stop/stats", "/screen": "off/<name_for_it>", "/qr": "wifi <network> | <link_or_text>", "/capsule": "1_month/1_year/new_year/christmas/<date> | open/delete <capsule>", "/where": "<thing>/on/off/clear", "/recall": "yesterday/on/off/clear/<words>", "/remote": "allow <code> | remove <remote>",
    "/guard": "add <object> | off <guarded> | log/clear", "/bait": "add <file_name> | off <bait> | log/clear", "/typist": ONOFF + "/log/clear", "/contingency": "24h/48h/7d <other> <message> | off", "/vault": "add <other> <title> | open/delete <vault>", "/canary": "clear", "/pad": "new <their_name> | send <book> <message> | read <book> <sheet> <numbers> | delete <book>", "/phrase": "add <sentence> => <command> | delete <phrase>", "/sign": "<sign>/new <their_name> | delete <sign>", "/wire": "add <wire_name> | flip/off <wire> | log/clear", "/noise": ONOFF + "/clear", "/tilt": "left/right => <command> | left/right off | off", "/keys": "destroy", "/burner": "new <phone_name>", "/inquiries": "<inquiry> | numbers after/both/separate", "/cover": ONOFF + "/log/clear | signal learn", "/ink": "", "/letter": "", "/split": "", "/eyes": "", "/tone": "", "/meetings": "",
  };
  const parsed = new Map(), low = s => s.toLowerCase();
  // "a/<b> c | d" -> [[["a", "<b>"], ["c"]], [["d"]]]
  const alts = s => { if (!parsed.has(s)) parsed.set(s, s ? s.split(" | ").map(a => a.split(" ").map(t => t.split("/").map(w => w.replace(/_/g, " ")))) : []); return parsed.get(s); };
  const item = x => typeof x === "string" || typeof x === "number" ? { v: String(x), t: "" } : { v: String(x.v), t: x.t || "" };
  const glue = t => t && t.length === 1 && /^[+]$|^=>$/.test(t[0]) ? " " + t[0] : "";   // een + of => hoort er gewoon meteen achter

  // rest = wat er na het commando staat -> { opts: [{ at, v, t, more, loose, done }], holes }
  function walk(grammar, rest, src) {
    const opts = [], holes = new Set(), seen = new Set();
    const step = (alt, i, from) => {
      let pos = from; while (rest[pos] === " ") pos++; if (i >= alt.length) return;
      const key = `${alts(grammar).indexOf(alt)}|${i}|${pos}`; if (seen.has(key)) return; seen.add(key);
      const part = low(rest.slice(pos)), last = i === alt.length - 1; let known = false;
      for (const w of alt[i]) {
        const name = /^<(.+)>$/.exec(w), list = name && src[name[1]] ? src[name[1]]().map(item) : null;
        if (name && !list) {                                                                     // zelf typen
          if (!part) holes.add(w); else if (!last) { const free = alt[i + 1][0] === "=>" ? /\s(?==>)/g : /\s/g, m = free.exec(rest.slice(pos)); if (m && !known) step(alt, i + 1, pos + m.index); }
          continue;
        }
        if (name && !list.length && !part) holes.add(w);
        for (const o of list || [{ v: w, t: "" }]) {
          const v = low(o.v); if (i && name && name[1] === "name" && low(rest.slice(0, pos)).trim() === v + " +") continue;       // niet twee keer dezelfde persoon
          const c = { at: pos, v: o.v + glue(alt[i + 1]), t: o.t, more: !last };
          if (part.startsWith(v + " ")) { known = true; step(alt, i + 1, pos + v.length); }
          else if (v === part) opts.push({ ...c, done: true });
          else if (v.startsWith(part)) opts.push(c);
          else if (part.length > 1 && v.includes(" " + part)) opts.push({ ...c, loose: true });
        }
        const nr = name && !last && !known && /^[#a-z]?\d+(?=\s)/i.exec(rest.slice(pos)); if (nr) step(alt, i + 1, pos + nr[0].length);   // #3 of u5 in plaats van een naam
      }
    };
    for (const a of alts(grammar)) step(a, 0, 0);
    return { opts, holes: [...holes] };
  }
  // ctx: { commands: [in volgorde van voorkeur], alias: { "/kluis": "/vault" }, src: { name: () => [...] } }
  // -> { list: [{ line, show, more }], common, holes: ["<what>"], done } ; done = wat er staat klopt al, more = er kan nog iets achter
  function complete(text, ctx) {
    const s = String(text || "").replace(/^\s+/, ""), none = { list: [], common: s, holes: [], done: false, more: false }; if (!s.startsWith("/")) return none;
    const commands = [...new Set(ctx.commands || [])], alias = ctx.alias || {}, src = ctx.src || {}, m = /^(\S+)\s+/.exec(s); let list = [], holes = [], loose = false, done = false, more = false;
    if (!m) {
      const p = low(s), can = c => !!GRAMMAR[alias[c] || c];
      list = commands.filter(c => c.startsWith(p)); if (!list.length) list = Object.keys(alias).filter(a => a.startsWith(p) && commands.includes(alias[a])); if (!list.length && p.length > 3) { loose = true; list = commands.filter(c => c.includes(p.slice(1))); }
      done = list.includes(p); more = done && can(p); list = list.filter(c => c !== p).map(c => ({ line: c, show: c, more: can(c) }));
    } else {
      const c = low(m[1]), cmd = alias[c] || c; if (!commands.includes(cmd) || !GRAMMAR[cmd]) return none;
      const r = walk(GRAMMAR[cmd], s.slice(m[0].length), src); let o = r.opts.filter(x => !x.loose); if (!o.length) { o = r.opts; loose = true; } holes = r.holes;
      const by = new Map(); for (const x of o) { if (x.done) { done = true; more = more || x.more; continue; } const line = m[0].trimEnd() + " " + s.slice(m[0].length, m[0].length + x.at) + x.v, y = by.get(low(line)); if (y) y.more = y.more || x.more; else by.set(low(line), { line, show: x.v + (x.t ? `  ${x.t}` : ""), more: x.more }); }
      list = [...by.values()];
    }
    let common = loose || !list.length ? s : list[0].line; if (!loose) for (const { line } of done ? [{ line: s }, ...list] : list) { let i = 0; while (i < common.length && i < line.length && low(common[i]) === low(line[i])) i++; common = common.slice(0, i); }
    return { list, common: common.length > s.length ? common : s, holes, done, more };
  }

  // "NONE YET // /sign new <name>" -> [["NONE YET // "], ["/sign new", "/sign new "], [" <name>"]]: het tweede deel is wat je bij een klik in de regel krijgt
  function links(text, known) {
    const s = String(text), out = []; let i = 0; if (!s.includes("/")) return [[s]];
    for (const m of s.matchAll(/(^|[\s("'>|])(\/[a-z_]{2,})(?![\w/.:\\])/g)) {
      const at = m.index + m[1].length; if (at < i || !known(m[2])) continue; let end = at + m[2].length, w, open = false;
      const re = /( )([^\s()|<>[\],;="]+)/y; re.lastIndex = end;
      while ((w = re.exec(s))) { if (/^\/|^[A-Z][A-Z.!?']+$|^(or|and|to|for|shows?|alone|again|when|laat|toont|of|voor)$/.test(w[2]) || /^\.+$/.test(w[2])) break; if (s[re.lastIndex] === "|" || s[re.lastIndex] === "/" ) { open = true; break; } end = re.lastIndex; }
      const cmd = s.slice(at, end).replace(/[.,:!?]+$/, x => x === ":" ? x : ""), next = s.slice(at + cmd.length); if (/^ ?[<[|]/.test(next)) open = true;
      if (at > i) out.push([s.slice(i, at)]); out.push([cmd, cmd + (open ? " " : "")]); i = at + cmd.length;
    }
    if (i < s.length || !out.length) out.push([s.slice(i)]); return out;
  }
  C.complete = { GRAMMAR, alts, complete, links };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
