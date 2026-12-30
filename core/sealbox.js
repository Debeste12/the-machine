// THE MACHINE // OP SLOT (feature 122): een brievenbus. Iedereen die de open sleutel heeft kan er iets in doen, alleen het wachtwoord haalt het er weer uit.
// Daardoor kan ze bij het noodwachtwoord alles versleutelen zonder dat ze je gewone wachtwoord op dat moment kent. RSA-OAEP 3072 + AES-256-GCM.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const RSA = { name: "RSA-OAEP", hash: "SHA-256" }, FORMAT = "the-machine-memory", X = () => C.crypt, enc = new TextEncoder(), dec = new TextDecoder("utf-8", { fatal: true }), S = () => crypto.subtle;
  // sleutelpaar; de geheime helft is meteen versleuteld met het wachtwoord
  async function make(pw) { const k = await S().generateKey({ ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]), out = async (f, x) => X().b64(new Uint8Array(await S().exportKey(f, x))); return { pub: await out("spki", k.publicKey), priv: X().b64(await X().seal(await out("pkcs8", k.privateKey), pw)) }; }
  // tekst -> { k, iv, b }. Controleert zelf of het er weer hetzelfde uit komt, want daarna wordt het origineel gewist
  async function close(pub, text) {
    const p = await S().importKey("spki", X().unb64(pub), RSA, false, ["encrypt"]), raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12)), a = await S().importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    const b = X().b64(new Uint8Array(await S().encrypt({ name: "AES-GCM", iv }, a, enc.encode(text)))); if (dec.decode(await S().decrypt({ name: "AES-GCM", iv }, a, X().unb64(b))) !== text) throw new Error("SEAL CHECK FAILED");
    return { k: X().b64(new Uint8Array(await S().encrypt(RSA, p, raw))), iv: X().b64(iv), b };
  }
  // verkeerd wachtwoord = null
  async function key(priv, pw) { const t = await X().open(X().unb64(priv), pw); if (!t) return null; try { return await S().importKey("pkcs8", X().unb64(t), RSA, false, ["decrypt"]); } catch { return null; } }
  async function open(key, box) { try { const raw = await S().decrypt(RSA, key, X().unb64(box.k)), a = await S().importKey("raw", raw, "AES-GCM", false, ["decrypt"]); return dec.decode(await S().decrypt({ name: "AES-GCM", iv: X().unb64(box.iv) }, a, X().unb64(box.b))); } catch { return null; } }
  // een geheugenbestand op schijf op slot; de versleutelde sleutel gaat mee, dus het bestand alleen is genoeg om het met je wachtwoord te openen
  const sealed = o => !!(o && o.format === FORMAT && o.sealed && o.priv), file = async (pub, priv, text) => JSON.stringify({ format: FORMAT, version: 1, created: Date.now(), priv, sealed: await close(pub, text) });
  C.sealbox = { make, close, key, open, sealed, file };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
