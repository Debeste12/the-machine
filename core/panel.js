// THE MACHINE // RUSTIG BEGIN (feature 143): een handvol dingen in gewone taal, de rest per onderwerp en pas als je erom vraagt.
// SCHAKELPANEEL EN ONTDEKKEN (features 103 en 104): welke functie hoort waarbij, en wat heb je al geprobeerd. Geen DOM.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const GROUPS = {
    "EVERY DAY": "/video /remind /focus /screen /qr /capsule /where /recall /week /briefing /nod /cards /note /talk",
    "WHO IS WHO": "/admin /tag /people /dossier /identify /album /whois /rename /changetag /rescan /review /watch /follow /link /unlink /voiceprint /train /scan /forget",
    "FIND OUT": "/alibi /shadow /trace /expect /board /declassify /rewind /numbers /number /threat /cases /case /pov",
    "WATCH THE ROOM": "/nearby /wire /guard /noise /approach /tamper /night /cams /autodefense /protocol",
    "KEEP IT SECRET": "/burner /keys /split /eyes /cipher /vault /canary /drop /secret /sign /scrub /signal /cover /covert /decode /inquiries",
    "WHILE YOU ARE AWAY": "/contact /witness /bait /offline /vigil /contingency /pass /typist /duress /lock /seal",
    "THE MACHINE ITSELF": "/overview /remote /console /map /timeline /network /log /mode /style /lang /voice /connect /memory /backup /restore /export /import /verify /tune /performance /systemcheck /status /password /sudo_admin",
  };
  const AT = new Map(Object.entries(GROUPS).flatMap(([n, l]) => l.split(" ").map((c, i) => [c, [n, i]])));
  // list: [{ name, more }] van wat deze persoon mag -> [{ title, items }], met NEW voor wat nog nooit gebruikt is
  function groups(list, tried) {
    const by = {}; for (const x of list) { const g = AT.get(x.name.split(" ")[0]); (by[g ? g[0] : "MORE"] = by[g ? g[0] : "MORE"] || []).push({ ...x, fresh: !tried[x.name], o: g ? g[1] : 99 }); }
    return [...Object.keys(GROUPS), "MORE"].filter(n => by[n]).map(title => ({ title, items: by[title].sort((a, b) => a.o - b.o || (a.name < b.name ? -1 : 1)) }));
  }
  const TOPICS = { "EVERY DAY": "ELKE DAG", "WHO IS WHO": "WIE IS WIE", "FIND OUT": "UITZOEKEN", "WATCH THE ROOM": "OP DE KAMER LETTEN", "KEEP IT SECRET": "GEHEIM HOUDEN", "WHILE YOU ARE AWAY": "ALS JE WEG BENT", "THE MACHINE ITSELF": "THE MACHINE ZELF", MORE: "OVERIG" };
  // wat je ermee doet, in gewone woorden. go = dit uitvoeren, fill = dit klaarzetten om af te maken; anders gewoon het commando
  const MAIN = {
    "/briefing today": ["What is on today?", "Wat is er vandaag?"], "/remind": ["Remind me of something", "Herinner me ergens aan", { fill: ["remind me ", "herinner me "] }], "/focus": ["Work without distractions", "Werken zonder afleiding", { go: "/focus 25" }], "/where": ["Where did I leave it?", "Waar heb ik het gelaten?", { fill: ["where is my ", "waar is mijn "] }], "/recall": ["What did you see?", "Wat heb je gezien?"], "/vigil": ["Keep watch when I am away", "Hou de wacht als ik weg ben", { go: "/vigil on" }], "/overview": ["Is everything safe?", "Is alles veilig?"],
    "/map": ["Who is where?", "Wie is waar?"], "/week": ["How was my week?", "Hoe was mijn week?"], "/people": ["Who do you know?", "Wie ken je allemaal?"], "/drop": ["Leave someone a message", "Laat een bericht achter", { fill: ["tell ", "zeg tegen "] }], "/screen": ["Watch part of my screen", "Let op een stuk van mijn scherm"], "/briefing missed": ["What did I miss?", "Wat heb ik gemist?"], "/cams": ["Show the cameras", "Laat de camera's zien"], "/qr": ["Send a link to my phone", "Stuur een link naar mijn telefoon"], "/capsule": ["Write to my future self", "Schrijf aan mezelf later"], "/album": ["Sort photos by person", "Foto's sorteren op persoon"], "/identify": ["Who is in this photo?", "Wie staat er op deze foto?"], "/nearby": ["Cameras around here", "Camera's in de buurt"], "/briefing": ["Give me an update", "Praat me bij"], "/timeline": ["Who was here today?", "Wie was er vandaag?"], "/expect": ["Who do you expect today?", "Wie verwacht je vandaag?"],
  }, FIRST = ["/briefing today", "/remind", "/focus", "/where", "/recall", "/vigil", "/overview", "/people"], OFTEN = 3;
  // de acht voor bovenaan: wat jij vaak gebruikt eerst, aangevuld met de vaste. used = { commando: aantal keer }, may = welke mogen
  function top(tried, may, n = 8) { const used = {}; for (const [c, k] of Object.entries(tried)) { const x = C.bundle ? C.bundle.label(c) : c; used[x] = (used[x] || 0) + (+k || 0); } const ok = c => may.includes(c.split(" ")[0]) && MAIN[c]; return [...new Set([...Object.keys(used).filter(c => ok(c) && used[c] >= OFTEN).sort((a, b) => used[b] - used[a]), ...FIRST.filter(ok)])].slice(0, n); }
  // onderwerp bij "/help 3" of "/help who"
  function topic(q) { const t = Object.keys(GROUPS), s = String(q).trim().toUpperCase(); return /^\d$/.test(s) ? t[+s - 1] || null : s.length > 2 && t.find(x => x.startsWith(s) || TOPICS[x].startsWith(s) || x.split(" ").includes(s) || TOPICS[x].split(" ").includes(s)) || null; }
  // het korte /help: [tekst, soort] per regel
  function short(nl) {
    const y = (e, n) => nl ? n : e, say = nl ? ["ik ga slapen, let op mijn tas", "herinner me om 17:00 aan het eten", "waar is mijn telefoon?", "wie was er gisteren?", "ik ga 45 minuten wiskunde leren"] : ["i'm going to bed, watch my bag", "remind me to eat at 17:00", "where is my phone?", "who was here yesterday?", "i'm going to study math for 45 minutes"];
    return [[y("YOU DO NOT NEED COMMANDS. JUST SAY WHAT YOU WANT:", "JE HEBT GEEN COMMANDO'S NODIG. ZEG GEWOON WAT JE WILT:"), "ok"], ...say.map(s => ["  " + s, "machine"]), [y("RATHER CLICK? PRESS F1.", "LIEVER KLIKKEN? DRUK OP F1."), "ok"], [y("EVERYTHING ABOUT ONE SUBJECT:", "ALLES OVER \u00c9\u00c9N ONDERWERP:"), "ok"], ...Object.keys(GROUPS).map((t, i) => [`  /help ${i + 1}   ${nl ? TOPICS[t] : t}`, "machine"]), [y("  /help all  THE FULL LIST", "  /help all  DE HELE LIJST"), "sys"]];
  }
  C.panel = { GROUPS, AT, groups, TOPICS, MAIN, FIRST, top, topic, short };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
