// THE MACHINE // ONZICHTBARE INKT (feature 75): een versleuteld bericht in de kleuren van een gewone foto.
// Per bit verandert één kleurwaarde hooguit 1 stapje van de 256: dat ziet niemand. Welke pixels het zijn, volgt uit het wachtwoord.
// Zonder het wachtwoord is niet te zien of er iets in zit: ook de lengte staat er door elkaar gehusseld in.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const K = C.crypt, FILL = 0.1;                                    // hooguit een tiende van de kleurwaarden aanraken
  const capacity = (w, h) => Math.max(0, Math.floor(w * h * 3 * FILL / 8) - 4 - K.OVERHEAD);
  async function keys(pw, iter) { const b = await K.derive(pw, new TextEncoder().encode("the-machine-ink"), 256, iter); return new Uint32Array(b.buffer); }
  function rng(k) {                                                 // sfc32
    let [a, b, c, d] = k; const f = () => { const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0; return t >>> 0; };
    for (let i = 0; i < 20; i++) f(); return f;
  }
  // loopt door de pixels in de geheime volgorde; elke kleurwaarde hooguit één keer
  function walker(px, k) { const r = rng(k.slice(0, 4)), used = new Set(), n = px / 4; return () => { for (;;) { const i = (r() % n) * 4 + r() % 3; if (!used.has(i)) { used.add(i); return i; } } }; }
  const maxLen = data => Math.min(65535, Math.floor(data.length / 4 * 3 * FILL / 8) - 4);
  function write(data, bytes, k) {
    if (bytes.length > maxLen(data)) return false;
    const at = walker(data.length, k), mask = rng(k.slice(4, 8)), len = [bytes.length >> 8, bytes.length & 255];
    for (const b of [...len, ...bytes]) { const m = (b ^ mask()) & 255; for (let j = 7; j >= 0; j--) { const i = at(), v = data[i]; if ((v & 1) !== (m >> j & 1)) data[i] = v === 0 ? 1 : v === 255 ? 254 : v + (Math.random() < .5 ? 1 : -1); } }
    return true;
  }
  function read(data, k) {
    if (data.length < 1600) return null;
    const at = walker(data.length, k), mask = rng(k.slice(4, 8)), byte = () => { let b = 0; for (let j = 0; j < 8; j++) b = b << 1 | data[at()] & 1; return (b ^ mask()) & 255; };
    const n = byte() << 8 | byte(); if (n < K.OVERHEAD || n > maxLen(data)) return null;
    return Uint8Array.from({ length: n }, byte);
  }
  async function hide(data, text, pw, iter) { return write(data, await K.seal(text, pw, iter), await keys(pw, iter)); }
  async function reveal(data, pw, iter) { return K.open(read(data, await keys(pw, iter)), pw, iter); }
  C.ink = { capacity, hide, reveal };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
