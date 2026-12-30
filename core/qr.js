// THE MACHINE // QR-CODE (feature 96): tekst -> zwart-witte puntjes. Zelf gemaakt (ISO 18004, bytes, foutcorrectie M), dus er gaat niets naar een website.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  // niveau M, versie 1 t/m 20: [foutcorrectie per blok, blokken groep 1, databytes, blokken groep 2, databytes]
  const M = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44], [30, 1, 50, 4, 51], [22, 6, 36, 2, 37], [22, 8, 37, 1, 38], [24, 4, 40, 5, 41], [24, 5, 41, 5, 42], [28, 7, 45, 3, 46], [28, 10, 46, 1, 47], [26, 9, 43, 4, 44], [26, 3, 44, 11, 45], [26, 3, 41, 13, 42]];
  const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90]];
  const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; } const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
  function ecc(data, n) { let gen = [1]; for (let i = 0; i < n; i++) { const r = new Array(gen.length + 1).fill(0); gen.forEach((v, j) => { r[j] ^= v; r[j + 1] ^= mul(v, EXP[i]); }); gen = r; } const r = [...data, ...new Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) gen.forEach((v, j) => { r[i + j] ^= mul(v, f); }); } return r.slice(data.length); }
  const room = v => { const [, a, b, c = 0, d = 0] = M[v - 1]; return a * b + c * d; }, need = (n, v) => Math.ceil((4 + (v < 10 ? 8 : 16) + n * 8) / 8);
  const MAX = room(20) - 3;
  const MASK = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];
  const bch = (v, poly, n) => { let d = v << n; const top = x => 31 - Math.clz32(x); while (d && top(d) >= n) d ^= poly << top(d) - n; return v << n | d; };
  function words(bytes, v) {
    const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); }; put(4, 4); put(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) put(b, 8);
    const cap = room(v) * 8; put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0); const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let p = 0; data.length < cap / 8; p++) data.push(p % 2 ? 17 : 236);
    const [n, a, b, c = 0, d = 0] = M[v - 1], D = [], E = []; let at = 0; for (let i = 0; i < a + c; i++) { const len = i < a ? b : d, x = data.slice(at, at + len); at += len; D.push(x); E.push(ecc(x, n)); }
    const out = []; for (let i = 0; i < Math.max(b, d); i++) for (const x of D) if (i < x.length) out.push(x[i]); for (let i = 0; i < n; i++) for (const x of E) out.push(x[i]); return out;
  }
  function build(cw, v, mask) {
    const N = 17 + 4 * v, m = Array.from({ length: N }, () => new Array(N).fill(null)), set = (r, c, x) => { if (r >= 0 && c >= 0 && r < N && c < N) m[r][c] = x ? 1 : 0; };
    for (const [R, K] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) set(R + r, K + c, r >= 0 && r < 7 && c >= 0 && c < 7 && (r === 0 || r === 6 || c === 0 || c === 6 || r > 1 && r < 5 && c > 1 && c < 5));
    for (const r of ALIGN[v - 1]) for (const c of ALIGN[v - 1]) if (m[r][c] == null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
    for (let i = 8; i < N - 8; i++) { if (m[i][6] == null) m[i][6] = 1 - i % 2; if (m[6][i] == null) m[6][i] = 1 - i % 2; }
    const f = bch(mask, 0x537, 10) ^ 0x5412;                       // 00 = niveau M
    for (let i = 0; i < 15; i++) { const b = f >> i & 1; set(i < 6 ? i : i < 8 ? i + 1 : N - 15 + i, 8, b); set(8, i < 8 ? N - 1 - i : i < 9 ? 7 : 14 - i, b); } set(N - 8, 8, 1);
    if (v > 6) { const x = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = x >> i & 1, r = Math.floor(i / 3), c = i % 3 + N - 11; set(r, c, b); set(c, r, b); } }
    let k = 0, up = true;
    for (let c = N - 1; c > 0; c -= 2) { if (c === 6) c--; for (let i = 0; i < N; i++) { const r = up ? N - 1 - i : i; for (const cc of [c, c - 1]) if (m[r][cc] == null) { const b = k < cw.length * 8 ? cw[k >> 3] >> 7 - (k & 7) & 1 : 0; k++; m[r][cc] = b ^ (MASK[mask](r, cc) === 0 ? 1 : 0); } } up = !up; }
    return m;
  }
  function score(m) {
    const N = m.length; let s = 0, dark = 0;
    for (const get of [(r, c) => m[r][c], (r, c) => m[c][r]]) for (let r = 0; r < N; r++) { let run = 0, prev = -1, line = ""; for (let c = 0; c < N; c++) { const x = get(r, c); line += x; if (x === prev) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { run = 1; prev = x; } } for (let i = 0; i + 11 <= N; i++) { const p = line.substr(i, 11); if (p === "10111010000" || p === "00001011101") s += 40; } }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { dark += m[r][c]; if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) s += 3; }
    return s + 10 * Math.floor(Math.abs(dark * 100 / N / N - 50) / 5);
  }
  // -> rijen met 0/1, of null als de tekst te lang is
  function make(text, mask) {
    const bytes = new TextEncoder().encode(text); let v = 1; while (v <= 20 && need(bytes.length, v) > room(v)) v++; if (v > 20) return null;
    const cw = words(bytes, v); if (mask != null) return build(cw, v, mask); let best = null, low = 1e9; for (let i = 0; i < 8; i++) { const m = build(cw, v, i), s = score(m); if (s < low) { low = s; best = m; } } return best;
  }
  const esc = s => String(s).replace(/([\\;,:"])/g, "\\$1"), wifi = (name, pw) => `WIFI:T:${pw ? "WPA" : "nopass"};S:${esc(name)};${pw ? `P:${esc(pw)};` : ""};`;
  C.qr = { MAX, make, wifi };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
