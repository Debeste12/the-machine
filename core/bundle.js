// THE MACHINE // BUNDELEN: commando's die op elkaar lijken zitten samen onder één naam. De functies zelf zijn niet veranderd en de oude namen blijven werken.
// "/cipher photo" is dus gewoon het oude "/ink". - expand(): nieuw -> oud, voor het uitvoeren. - rename(): oud -> nieuw, voor alles wat ze op het scherm noemt.
// Moet na core/complete.js laden: de aanvulling met Tab komt uit de grammatica van de oude commando's.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  // commando -> [woord, Nederlands woord, oud commando, wat het doet (en), (nl)]
  const B = { __proto__: null,
    "/briefing": [["missed", "gemist", "/recap", "what happened while you were away", "wat er gebeurde toen je weg was"], ["today", "vandaag", "/today", "what is on today: reminders, last night (on|off = every morning)", "wat er vandaag is: herinneringen, afgelopen nacht (on|off = elke ochtend)"]],
    "/systemcheck": [["faces", "gezichten", "/diagnostics", "how well are faces recognized, and which camera is bad", "hoe goed herkent ze gezichten, en welke camera is slecht"], ["laptop", "laptop", "/fieldtest", "walks you past camera, nodding, microphone and phone, with a report", "loopt met je langs camera, knikken, microfoon en telefoon, met een verslag"]],
    "/cipher": [["letter", "brief", "/letter", "sealed letter: one file, a friend only needs a browser and the password", "verzegelde brief: één bestand, je vriend heeft alleen een browser en het wachtwoord nodig"], ["photo", "foto", "/ink", "hide the message inside an ordinary photo, or read one", "verstop het bericht in een gewone foto, of lees er een"], ["sound", "geluid", "/tone", "send a short message as sound to another laptop", "stuur een kort bericht als geluid naar een andere laptop"], ["paper", "papier", "/pad", "code book on paper: numbers that nobody can break", "codeboek op papier: cijfers die niemand kan kraken"]],
    "/signal": [["sentence", "zin", "/phrase", "an ordinary sentence that secretly runs a command", "een gewone zin die stil een commando uitvoert"], ["tilt", "hoofd", "/tilt", "tilt your head to secretly run a command", "hou je hoofd schuin en ze voert stil een commando uit"], ["knock", "klop", "/knock", "knock on your desk = standby on or off", "klop op je bureau = standby aan of uit"]],
    "/shadow": [["", "", "/avoid"], ["", "", "/shift"], ["", "", "/meetings"]],
  };
  const NEW = new Map(), low = s => s.toLowerCase(); for (const [c, l] of Object.entries(B)) for (const [w, , old] of l) NEW.set(old, w ? `${c} ${w}` : c);
  const hidden = c => NEW.has(c);              // staan niet meer los in lijsten
  // "/cipher foto lees" -> "/ink lees"; alles wat geen bundel is blijft precies zoals het was
  function expand(text, alias) {
    const s = String(text), m = /^\s*(\/\S+)\s+(\S+)([\s\S]*)$/.exec(s); if (!m) return s; const c = low(m[1]), l = B[(alias || {})[c] || c]; if (!l) return s;
    const x = l.find(x => x[0] && (x[0] === low(m[2]) || x[1] === low(m[2]))); return x ? x[2] + m[3] : s;
  }
  // hoe een tekst met een oud commando nu heet: "USE /ink" -> "USE /cipher photo"
  const RE = new RegExp(`(^|[\\s("'>|])(${[...NEW.keys()].join("|")})(?![\\w/.:\\\\])`, "g"), rename = t => String(t).replace(RE, (_, a, c) => a + NEW.get(c));
  // Tab: "/cipher " + de grammatica van het oude commando
  const G = C.complete.GRAMMAR; G["/shadow"] = "";
  for (const [c, l] of Object.entries(B)) if (l[0][0]) G[c] = [l.map(x => x[0]).join("/"), ...l.flatMap(x => G[x[2]] ? G[x[2]].split(" | ").map(a => `${x[0]} ${a}`) : [])].join(" | ");
  // [{ name, old, what }] onder een commando, voor de lijsten
  const parts = (c, nl) => (B[c] || []).filter(x => x[0]).map(x => ({ name: `${c} ${x[0]}`, old: x[2], what: x[nl ? 4 : 3] }));
  C.bundle = { MAP: B, hidden, expand, rename, parts, label: old => NEW.get(old) || old };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
