// THE MACHINE // SLEUTELS (feature 109): 2FA-codes (TOTP, RFC 6238), wachtwoorden maken en nakijken. Versleutelen gebeurt met core/crypt.js.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", ALGO = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };
  // geheim zoals een website het laat zien ("jbsw y3dp ...") -> bytes, of null als het er geen is
  function unb32(s) {
    const t = String(s).toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, ""); if (!t || /[^A-Z2-7]/.test(t)) return null;
    const out = []; let v = 0, bits = 0;
    for (const c of t) { v = (v << 5 | B32.indexOf(c)) & 0xfff; bits += 5; if (bits >= 8) { bits -= 8; out.push(v >> bits & 255); } }
    return out.length ? Uint8Array.from(out) : null;
  }
  // los geheim of een hele otpauth://-link -> { s, digits, period, algo, name, user }, of null
  function readOtp(text) {
    const t = String(text).trim();
    if (!/^otpauth:/i.test(t)) return unb32(t) ? { s: t.toUpperCase().replace(/[\s=-]/g, ""), digits: 6, period: 30, algo: "SHA1" } : null;
    let u; try { u = new URL(t); } catch { return null; }
    if (!/^otpauth:\/\/totp\//i.test(t)) return null;                 // codes met een teller (hotp) kan ze niet
    const q = u.searchParams, s = q.get("secret") || "", digits = +(q.get("digits") || 6), period = +(q.get("period") || 30), algo = (q.get("algorithm") || "SHA1").toUpperCase().replace("-", "");
    if (!unb32(s) || digits < 6 || digits > 8 || !Number.isInteger(digits) || !(period >= 10 && period <= 300) || !ALGO[algo]) return null;
    let label; try { label = decodeURIComponent(t.replace(/^otpauth:\/\/totp\//i, "").split("?")[0]); } catch { return null; }
    const i = label.indexOf(":"), name = (q.get("issuer") || (i > 0 ? label.slice(0, i) : "")).trim(), user = label.slice(i + 1).trim();
    return { s: s.toUpperCase().replace(/[\s=-]/g, ""), digits, period, algo, name: name || user, user };
  }
  async function totp(o, now) {
    const n = Math.floor(now / 1000 / o.period), msg = new Uint8Array(8); new DataView(msg.buffer).setUint32(0, Math.floor(n / 2 ** 32)); new DataView(msg.buffer).setUint32(4, n >>> 0);
    const k = await crypto.subtle.importKey("raw", unb32(o.s), { name: "HMAC", hash: ALGO[o.algo] }, false, ["sign"]), h = new Uint8Array(await crypto.subtle.sign("HMAC", k, msg)), i = h[h.length - 1] & 15;
    return String(((h[i] & 127) * 2 ** 24 + (h[i + 1] << 16) + (h[i + 2] << 8) + h[i + 3]) % 10 ** o.digits).padStart(o.digits, "0");
  }
  const left = (o, now) => o.period - Math.floor(now / 1000) % o.period;
  // wachtwoord zonder tekens die op elkaar lijken (0/O, 1/l/I), met van elke soort minstens één
  const SETS = ["abcdefghijkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!#%+-=?@_"];
  function pick(n) { const max = 256 - 256 % n, b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] >= max); return b[0] % n; }   // elk teken even vaak
  function make(len = 20) { const all = SETS.join(""); for (;;) { let s = ""; while (s.length < len) s += all[pick(all.length)]; if (SETS.every(x => [...s].some(c => x.includes(c)))) return s; } }
  // wat is er zwak? -> per plek in de lijst "", "SHORT" of "SAME AS ..."
  const audit = list => list.map((e, i) => { if (!e.pass) return ""; const o = list.find((x, j) => j !== i && x.pass === e.pass); return o ? `SAME PASSWORD AS ${o.name.toUpperCase()}` : e.pass.length < 10 ? "SHORT PASSWORD" : ""; });
  // gecontroleerde inhoud van de kluis na het openen
  function parse(text) { let v; try { v = JSON.parse(text); } catch { return null; } if (!Array.isArray(v)) return null; return v.filter(e => e && typeof e.name === "string" && e.name).map(e => ({ name: e.name.slice(0, 60), user: String(e.user || "").slice(0, 120), pass: String(e.pass || ""), otp: e.otp && ALGO[e.otp.algo] && unb32(e.otp.s) ? { s: e.otp.s, digits: +e.otp.digits || 6, period: +e.otp.period || 30, algo: e.otp.algo } : null })); }
  C.keys = { unb32, readOtp, totp, left, make, audit, parse };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
