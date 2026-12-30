// THE MACHINE // DE LIJN (feature 153): wat telefoon en laptop tegen elkaar zeggen gaat via de tunnel, en die is van een ander. Daarom is elk bericht zelf versleuteld
// (AES-256-GCM) met een sleutel die alleen op die twee staat. Elke lijn heeft eigen sleutels, elke kant ook, en elk bericht telt één keer. De telefoon doet hetzelfde in contact.html.
// Het nummer van een bericht is de tijd in milliseconden: start de laptop opnieuw terwijl de telefoon openstaat, dan wordt geen nummer (en dus geen iv) twee keer gebruikt.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const S = () => crypto.subtle, X = () => C.crypt, enc = new TextEncoder(), dec = new TextDecoder("utf-8", { fatal: true }), BACK = 64;
  async function key(k, id, from) { const h = await S().importKey("raw", X().unb64(k), "HKDF", false, ["deriveKey"]); return S().deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode(id), info: enc.encode("machine-line " + from) }, h, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
  const iv = n => { const b = new Uint8Array(12), v = new DataView(b.buffer); v.setUint32(4, Math.floor(n / 2 ** 32)); v.setUint32(8, n % 2 ** 32); return b; };
  // k: sleutel (base64), id: naam van deze lijn, me: "phone" of "laptop"
  async function open(k, id, me) {
    const out = await key(k, id, me), inn = await key(k, id, me === "phone" ? "laptop" : "phone"), seen = new Set(); let n = 0, low = 0;
    return {
      id, async write(o) { const m = n = Math.max(n + 1, Date.now()); return m + "." + X().b64(new Uint8Array(await S().encrypt({ name: "AES-GCM", iv: iv(m) }, out, enc.encode(JSON.stringify(o))))); },
      // null = niet van de ander, beschadigd, of al gehad
      async read(s) {
        const m = typeof s === "string" && /^(\d{1,15})\.([A-Za-z0-9+/=]+)$/.exec(s), b = m && X().unb64(m[2]); if (!b) return null; const i = +m[1], old = () => i <= low || seen.has(i); if (old()) return null;
        let o; try { o = JSON.parse(dec.decode(await S().decrypt({ name: "AES-GCM", iv: iv(i) }, inn, b))); } catch { return null; } if (old()) return null; seen.add(i); if (seen.size > BACK) { low = Math.max(low, Math.min(...seen)); seen.delete(low); } return o;
      },
    };
  }
  const hash = async t => X().b64(new Uint8Array(await S().digest("SHA-256", enc.encode(t))));
  // code om over te typen: tien tekens zonder 0/O, 1/I/L en U. Expres langzaam (PBKDF2), want zo'n korte code moet ook achteraf niet te raden zijn
  const ABC = "23456789ABCDEFGHJKMNPQRSTVWXYZ", code = () => { let s = ""; while (s.length < 10) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 240) s += ABC[b % 30]; } return s; };
  async function fromCode(t) { const p = await S().importKey("raw", enc.encode(String(t).toUpperCase().replace(/[^0-9A-Z]/g, "")), "PBKDF2", false, ["deriveBits"]); return X().b64(new Uint8Array(await S().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("machine-contact code"), iterations: 200000 }, p, 256))); }
  C.line = { open, fresh: () => X().b64(crypto.getRandomValues(new Uint8Array(32))), fromLink: t => hash("machine-contact link " + t), code, fromCode };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
