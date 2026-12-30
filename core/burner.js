// THE MACHINE // AGENTENTELEFOON (feature 126): wat mag de geheime telefoon zeggen, en welke adressen kunnen er in de QR-code. De telefoonkant is calc.html.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const DO = ["look", "stop", "msg", "cover", "standby", "wake", "seal", "burn"], MAX = 400, OPEN = 10 * 60000, KEEP = 50, KEY = /^[0-9a-f]{48}$/;
  // bericht van de telefoon nakijken -> { hi, burn } | { saved } | { do, text, cam } | null
  function read(m) {
    if (!m || typeof m !== "object") return null; if ("hi" in m) return typeof m.hi === "string" && KEY.test(m.hi) ? { hi: m.hi, burn: m.burn === true } : { hi: "" }; if (m.saved === true) return { saved: true };
    if (!DO.includes(m.do)) return null; const text = typeof m.text === "string" ? m.text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, MAX) : "", cam = typeof m.cam === "string" ? m.cam.slice(0, 40) : ""; if (m.do === "msg" && !text || m.do === "look" && !cam) return null; return { do: m.do, text, cam };
  }
  const name = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 16);
  // i = antwoord van signal/info -> adressen, de beste eerst: de tunnel werkt overal zonder certificaat, maar krijgt bij elke start een nieuw adres
  function places(i) { const l = []; if (i && i.tunnel) l.push({ url: i.tunnel, label: "ANYWHERE", fixed: false }); for (const ip of i && i.ips || []) l.push({ url: `https://${ip}:${i.port}`, label: /^100\./.test(ip) ? "TAILSCALE" : "HOME WIFI", fixed: true }); return l; }
  const link = (p, key, code, n, nl) => `${p.url}/calc.html${nl ? "?nl" : ""}#${key}.${code}.${n}`;
  C.burner = { DO, OPEN, KEEP, read, name, places, link };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
