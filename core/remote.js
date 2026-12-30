// THE MACHINE // AFSTANDSBEDIENING (feature 118): welke telefoon mag iets, en wat mag er gevraagd worden. De telefoon stuurt nooit losse commando's, alleen deze woorden.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const DO = ["status", "look", "ask", "say", "cover", "standby", "wake"], MAX_TEXT = 200, WIN = 10000, MANY = 25;
  const token = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join("");
  // alleen de vingerafdruk wordt bewaard: wie de opslag leest kan zich niet als jouw telefoon voordoen
  const hash = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("machine-remote:" + t)))].map(b => b.toString(16).padStart(2, "0")).join("");
  // bericht van de telefoon nakijken -> { hello } | { ask: code } | { do, text } | null
  function read(m) {
    if (!m || typeof m !== "object") return null; if (typeof m.hello === "string") return /^[0-9a-f]{48}$/.test(m.hello) ? { hello: m.hello } : { hello: "" }; if (typeof m.pair === "string") return /^\d{4}$/.test(m.pair) ? { pair: m.pair } : null;
    if (!DO.includes(m.do)) return null; const text = typeof m.text === "string" ? m.text.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_TEXT) : ""; if ((m.do === "ask" || m.do === "say") && !text) return null; return { do: m.do, text };
  }
  // te veel berichten achter elkaar = even niets
  function limiter() { let l = []; return now => { l = l.filter(t => now - t < WIN); if (l.length >= MANY) return false; l.push(now); return true; }; }
  C.remote = { DO, token, hash, read, limiter };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
