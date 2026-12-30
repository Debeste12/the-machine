// THE MACHINE // VERSLEUTELEN: echte versleuteling (AES-256-GCM, sleutel via PBKDF2) voor de kluis (74) en de onzichtbare inkt (75).
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const enc = new TextEncoder(), dec = new TextDecoder("utf-8", { fatal: true }), ITER = 250000, SALT = 16, IV = 12;
  async function derive(pw, salt, bits, iter) {
    const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter || ITER }, k, bits));
  }
  const aes = async (pw, salt, iter) => crypto.subtle.importKey("raw", await derive(pw, salt, 256, iter), "AES-GCM", false, ["encrypt", "decrypt"]);
  // -> bytes: zout + iv + versleutelde tekst met controlegetal
  async function seal(text, pw, iter) {
    const salt = crypto.getRandomValues(new Uint8Array(SALT)), iv = crypto.getRandomValues(new Uint8Array(IV));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(pw, salt, iter), enc.encode(text)));
    const out = new Uint8Array(SALT + IV + ct.length); out.set(salt); out.set(iv, SALT); out.set(ct, SALT + IV); return out;
  }
  // verkeerd wachtwoord of beschadigd = null
  async function open(b, pw, iter) {
    if (!b || b.length < SALT + IV + 16) return null;
    try { return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(SALT, SALT + IV) }, await aes(pw, b.slice(0, SALT), iter), b.slice(SALT + IV))); } catch { return null; }
  }
  const b64 = b => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
  const unb64 = s => { try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { return null; } };
  // twee codes samen één sleutel: de volgorde ligt vast en "ab"+"c" is iets anders dan "a"+"bc"
  const both = (a, b) => JSON.stringify([String(a), String(b)]);
  C.crypt = { ITER, OVERHEAD: SALT + IV + 16, derive, seal, open, b64, unb64, both };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
