// THE MACHINE // HERKENNINGSWOORD (feature 91): elke dag een andere vraag en een ander antwoord, voor jou en één ander.
// Belt er iemand die klinkt als KADE? Een stem is na te maken, het antwoord van vandaag niet. De ander heeft de lijst op papier.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const DAYS = 60, U = C.util;
  const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(16)));
  // -> { ask, answer }: jij vraagt het eerste woord, de ander antwoordt met de twee andere. Uit de sleutel is alles te maken, uit de woorden niet de sleutel.
  async function pair(key, day) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array([...key, ...new TextEncoder().encode("|" + day)]))), W = C.words.LIST;
    let b = 1; while (h[b] === h[0]) b++; let c = b + 1; while (h[c] === h[0] || h[c] === h[b]) c++; return { ask: W[h[0]], answer: `${W[h[b]]} ${W[h[c]]}` };
  }
  // beide kanten op: jij controleert de ander, en de ander kan jou controleren
  const day = async (s, k) => ({ ...await pair(s.key, k), back: await pair(s.key, k + "|back") });
  async function sheet(s) { const out = []; const d = new Date(s.from); d.setHours(12, 0, 0, 0); for (let i = 0; i < DAYS; i++) { const k = U.dayKey(d.getTime()); out.push({ day: k, ts: d.getTime(), ...await day(s, k) }); d.setDate(d.getDate() + 1); } return out; }
  const left = (s, now) => DAYS - Math.round((U.startOfDay(now) - U.startOfDay(s.from)) / U.DAY);
  C.sign = { DAYS, fresh, pair, day, sheet, left };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
