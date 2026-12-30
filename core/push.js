// THE MACHINE // BERICHT NAAR JE TELEFOON (feature 153): versleutelt een bericht zo dat alleen jouw telefoon het kan lezen (web push, RFC 8291) en zet er
// een handtekening bij (VAPID, RFC 8292). Apple, Google of Mozilla brengt het rond maar ziet alleen een onleesbaar blokje. Versturen doet push.ps1.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const S = () => crypto.subtle, enc = new TextEncoder(), EC = { name: "ECDH", namedCurve: "P-256" }, SIG = { name: "ECDSA", namedCurve: "P-256" }, RS = 4096, MAX = 4096 - 86 - 16, HOURS = 12;      // de diensten nemen hooguit 4096 bytes aan: 86 voor de kop, 16 voor het controlegetal
  const HOSTS = /^(?:[a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
  const b64 = b => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); }, url = b => b64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const un = s => { try { return Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); } catch { return new Uint8Array(0); } };
  const join = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
  const hkdf = async (ikm, salt, info, n) => new Uint8Array(await S().deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await S().importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
  // klopt het abonnement dat de telefoon stuurt? Alleen de berichtendiensten zelf, nooit een ander adres
  function valid(sub) {
    if (!sub || typeof sub !== "object" || typeof sub.endpoint !== "string" || sub.endpoint.length > 1500) return false; let u; try { u = new URL(sub.endpoint); } catch { return false; }
    const p = un(sub.p256dh); return u.protocol === "https:" && !u.port && !u.username && !u.password && HOSTS.test(u.hostname) && p.length === 65 && p[0] === 4 && un(sub.auth).length === 16;
  }
  // sleutelpaar waarmee de dienst ziet dat het van deze laptop komt. pub gaat ook naar de telefoon
  async function keys() { const k = await S().generateKey(SIG, true, ["sign", "verify"]), { kty, crv, x, y, d } = await S().exportKey("jwk", k.privateKey); return { pub: url(new Uint8Array(await S().exportKey("raw", k.publicKey))), jwk: { kty, crv, x, y, d } }; }
  // sub: de dienst wil een contactadres. Een verzonnen adres (example.com bestaat daarvoor), want wie de gebruiker is gaat ze niets aan
  async function jwt(aud, now, k) {
    const t = [{ typ: "JWT", alg: "ES256" }, { aud, exp: Math.floor(now / 1000) + HOURS * 3600, sub: "mailto:machine@example.com" }].map(o => url(enc.encode(JSON.stringify(o)))).join(".");
    return t + "." + url(new Uint8Array(await S().sign({ name: "ECDSA", hash: "SHA-256" }, await S().importKey("jwk", k.jwk, SIG, false, ["sign"]), enc.encode(t))));
  }
  // -> bytes: zout, blokgrootte, eigen open sleutel, versleutelde tekst. pad: aanvullen tot een veelvoud, dan zegt de lengte niets. fixed: alleen voor het voorbeeld uit de RFC
  async function encrypt(text, sub, { pad = 0, salt = crypto.getRandomValues(new Uint8Array(16)), key = null } = {}) {
    const t = enc.encode(text), fill = pad ? Math.min(MAX, Math.ceil((t.length + 1) / pad) * pad) : t.length + 1; if (t.length + 1 > MAX) throw new Error("MESSAGE TOO LONG");
    const k = key || await S().generateKey(EC, true, ["deriveBits"]), mine = new Uint8Array(await S().exportKey("raw", k.publicKey)), theirs = un(sub.p256dh);
    const secret = new Uint8Array(await S().deriveBits({ name: "ECDH", public: await S().importKey("raw", theirs, EC, false, []) }, k.privateKey, 256)), ikm = await hkdf(secret, un(sub.auth), join(enc.encode("WebPush: info\0"), theirs, mine), 32);
    const aes = await S().importKey("raw", await hkdf(ikm, salt, enc.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]), iv = await hkdf(ikm, salt, enc.encode("Content-Encoding: nonce\0"), 12), p = new Uint8Array(fill); p.set(t); p[t.length] = 2;
    return join(salt, new Uint8Array([0, 0, RS >> 8, RS & 255, mine.length]), mine, new Uint8Array(await S().encrypt({ name: "AES-GCM", iv }, aes, p)));
  }
  // alles wat push.ps1 nodig heeft
  async function request(sub, text, k, now, { urgent = false, ttl = 14400 } = {}) {
    const b = await encrypt(text, sub, { pad: 512 }); return { url: sub.endpoint, headers: { Authorization: `vapid t=${await jwt(new URL(sub.endpoint).origin, now, k)}, k=${k.pub}`, TTL: String(ttl), Urgency: urgent ? "high" : "normal", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" }, body: b64(b) };
  }
  C.push = { HOSTS, valid, keys, jwt, encrypt, request };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
