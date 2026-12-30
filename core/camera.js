// THE MACHINE // CAMERA WEG (149): waarom doet de camera het niet, wat kun je eraan doen, en wanneer mag ze het zelf opnieuw proberen? Geen DOM.
// - none: eruit of uitgezet. busy: een ander programma gebruikt hem. denied: de browser (of Windows) houdt hem tegen. stopped: viel zomaar uit. other: iets anders.
// - Opnieuw proberen mag alleen als de browser dan niet steeds om toestemming vraagt (state = "granted").
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const WAIT = [2000, 4000, 8000, 15000, 30000];
  const NAMES = { denied: /^(?:NotAllowed|PermissionDenied|Security)Error$/, none: /^(?:NotFound|DevicesNotFound|Overconstrained)Error$/, busy: /^(?:NotReadable|TrackStart|Abort)Error$/ };
  const why = e => Object.keys(NAMES).find(k => NAMES[k].test(e && e.name || "")) || "other";

  const SELF = ["I continue by myself.", "Ik ga vanzelf verder."], TRY = ["Then press TRY AGAIN.", "Druk daarna op OPNIEUW."];
  const TXT = {
    none: [["CAMERA UNPLUGGED OR TURNED OFF", "CAMERA ERUIT OF UITGEZET"], ["Plug it back in or switch it on.", "Doe hem er weer in of zet hem aan."]],
    busy: [["ANOTHER PROGRAM IS USING THE CAMERA", "EEN ANDER PROGRAMMA GEBRUIKT DE CAMERA"], ["Close it there (Teams, Discord, OBS, the Camera app).", "Zet hem daar uit (Teams, Discord, OBS, de Camera-app)."]],
    denied: [["THE BROWSER IS BLOCKING THE CAMERA", "DE BROWSER HOUDT DE CAMERA TEGEN"], ["Click the icon next to the address and allow the camera. Still nothing? Windows: Settings > Privacy & security > Camera.", "Klik op het icoontje naast het adres en sta de camera toe. Nog niets? Windows: Instellingen > Privacy en beveiliging > Camera."]],
    other: [["THE CAMERA DOES NOT START", "DE CAMERA START NIET"], ["Unplug it and plug it back in.", "Haal hem eruit en doe hem er weer in."]],
    stopped: [["THE CAMERA STOPPED", "DE CAMERA VIEL UIT"], ["I am switching it back on.", "Ik zet hem weer aan."]],
  };
  // o.start: bij het opstarten (hij zat er misschien nooit in). o.ask: ze kan niet zelf verder, jij moet klikken
  function say(w, nl, o = {}) {
    const i = nl ? 1 : 0, t = TXT[w] || TXT.other, title = w === "none" && o.start ? ["NO CAMERA FOUND", "GEEN CAMERA GEVONDEN"][i] : t[0][i];
    return { title, line: w === "stopped" && !o.ask ? t[1][i] : `${w === "stopped" ? "" : t[1][i] + " "}${(o.ask || w === "denied" ? TRY : SELF)[i]}`.trim() };
  }
  // o: { why, was: toestemming toen het misging, state: toestemming nu, there: zit er een camera in, n: keren geprobeerd, at: laatste keer }
  function retry(o, now) {
    if (!o.there) return false;
    if (o.why === "none") return true;                                                   // hij zit er weer in
    if (o.why === "denied") return o.state !== o.was && o.state !== "denied";            // jij hebt er iets aan veranderd
    if (o.why === "stopped") return o.state === "granted" || !o.state;
    return o.state === "granted" && now - o.at >= WAIT[Math.max(0, Math.min(o.n, WAIT.length) - 1)];
  }
  // hoort dit apparaat bij een camera die weg was? Een andere usb-poort geeft hem een ander nummer: dan telt de naam, zolang zijn oude nummer nergens meer staat
  function find(lost, dev, devs) {
    return lost.find(l => l.deviceId === dev.deviceId) || lost.find(l => l.label && l.label === dev.label && !devs.some(d => d.deviceId === l.deviceId)) || null;
  }
  C.camera = { why, say, retry, find };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
