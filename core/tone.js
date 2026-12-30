// THE MACHINE // TOON (feature 124): tekst als geluid. Elke 80 ms klinken twee tonen tegelijk (samen één byte). Vooraf een herkenningsdeuntje om op gelijk te lopen,
// achteraf een controlegetal. Alles gaat twee keer; mislukken beide keren net, dan telt ze ze bij elkaar op. Twee toonhoogtes: hoorbaar, en zo hoog dat je het bijna niet hoort.
(function (g) {
  if (typeof registerProcessor === "function") { registerProcessor("tone-in", class extends AudioWorkletProcessor { process(i) { const c = i[0] && i[0][0]; if (c) this.port.postMessage(c.slice()); return true; } }); return; }
  const C = g.MachineCore = g.MachineCore || {};
  const SYM = .08, USE = .06, STEP = 50, BAND = { loud: 1600, quiet: 17600 }, PRE = [0, 0, 1, 1, 0, 1, 1, 0], MAX = 200, enc = new TextEncoder(), dec = new TextDecoder("utf-8", { fatal: true });
  const mark = (b, i) => BAND[b] + (i ? 34 : -2) * STEP, tone = (b, i) => BAND[b] + i * STEP;
  function crc(l) { let c = 0xffff; for (const x of l) { c ^= x << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? (c << 1 ^ 0x1021) & 0xffff : c << 1 & 0xffff; } return c; }
  // een bericht: soort (0 = tekst, 1 = versleuteld), lengte, inhoud, controlegetal
  function frame(bytes, kind = 0) { if (!bytes.length || bytes.length > MAX) throw new Error("TOO LONG"); const l = [bytes.length, (bytes.length ^ 0x5a) & 255, kind, ...bytes], c = crc(l); return [...l, c >> 8, c & 255]; }
  function render(bytes, fs, { band = "loud", kind = 0, times = 2 } = {}) {
    const f = frame(bytes, kind), one = [...PRE.map(p => [mark(band, p)]), ...f.map(b => [tone(band, b >> 4), tone(band, 16 + (b & 15))])], all = []; for (let i = 0; i < times; i++) { if (i) all.push([], [], []); all.push(...one); }
    const n = Math.round(SYM * fs), out = new Float32Array(Math.round(.1 * fs) * 2 + n * all.length), o0 = Math.round(.1 * fs), fade = Math.round(.006 * fs);
    all.forEach((l, k) => { const at = o0 + Math.round(k * SYM * fs); for (const hz of l) { const a = .7 / l.length, w = 2 * Math.PI * hz / fs; for (let i = 0; i < n; i++) out[at + i] += a * Math.sin(w * i) * Math.min(1, i / fade, (n - 1 - i) / fade); } }); return out;
  }
  // sterkte van één toon in een venster (Goertzel, met zachte randen)
  const HANN = new Map(), hann = n => { let h = HANN.get(n); if (!h) HANN.set(n, h = Float32Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (n - 1)))); return h; };
  function power(x, at, n, hz, fs) { const c = 2 * Math.cos(2 * Math.PI * hz / fs), h = hann(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { const s = x[at + i] * h[i] + c * a - b; b = a; a = s; } return a * a + b * b - c * a * b; }
  // luisteraar: stukjes geluid erin, gebeurtenissen eruit. { sync } | { got, of } | { bytes, kind } | { failed }
  function listener(fs, band = "loud") {
    const n = Math.round(USE * fs), skip = Math.round((SYM - USE) * fs * .6), hop = Math.round(.01 * fs), T = i => i * SYM * fs; let buf = new Float32Array(Math.round(fs * 8)), len = 0, scan = 0, hit = null, old = null; const cache = new Map();
    const marks = at => { let c = cache.get(at); if (!c) cache.set(at, c = [power(buf, at, n, mark(band, 0), fs), power(buf, at, n, mark(band, 1), fs), [4, 13, 22, 30].reduce((s, i) => s + power(buf, at, n, tone(band, i), fs), 0) / 4]); return c; };
    const score = at => PRE.reduce((s, p, i) => { const [a, b, r] = marks(Math.round(at + T(i) / hop) === 0 ? 0 : Math.round((at + T(i)) / hop) * hop); return s + (p ? b - a : a - b) / (a + b + r * 6 + 1e-9); }, 0) / PRE.length;
    const exact = at => PRE.reduce((s, p, i) => { const q = Math.round(at + T(i)), a = power(buf, q, n, mark(band, p), fs), b = power(buf, q, n, mark(band, 1 - p), fs); return s + a - b; }, 0);
    const read = (at, k) => { const q = Math.round(at + T(PRE.length + k)) + skip; return Array.from({ length: 32 }, (_, i) => power(buf, q, n, tone(band, i), fs)); };
    const top = (e, o) => { let m = o; for (let i = o; i < o + 16; i++) if (e[i] > e[m]) m = i; return m - o; }, byte = e => top(e, 0) << 4 | top(e, 16);
    const good = l => { const b = l.slice(0, -2), c = crc(b); return l[l.length - 2] === c >> 8 && l[l.length - 1] === (c & 255) ? { bytes: Uint8Array.from(b.slice(3)), kind: b[2] } : null; };
    function push(chunk) {
      const ev = []; if (len + chunk.length > buf.length) { const keep = hit ? hit.at : Math.max(0, scan - 2 * hop); if (keep > 0) { const k = Math.floor(keep / hop) * hop; buf.copyWithin(0, k, len); len -= k; scan -= k; if (hit) hit.at -= k; cache.clear(); } if (len + chunk.length > buf.length) { const b = new Float32Array((len + chunk.length) * 2); b.set(buf.subarray(0, len)); buf = b; } } buf.set(chunk, len); len += chunk.length;
      for (;;) {
        if (!hit) {
          let found = false; while (scan + T(PRE.length) + n + 4 * hop < len) {
            if (score(scan) > .62) { let best = -1, at = scan; for (let q = scan - 2 * hop; q <= scan + 8 * hop; q += Math.round(hop / 4)) { if (q < 0 || q + T(PRE.length) + n >= len) continue; const s = exact(q); if (s > best) { best = s; at = q; } } hit = { at: at - Math.round((SYM - USE) * fs / 2), rows: [], n: 0 }; found = true; ev.push({ sync: true }); break; }
            cache.delete(scan); scan += hop;
          } if (!found) break; if (hit.at < 0) hit.at = 0;
        }
        const h = hit; let stop = false;
        while (Math.round(h.at + T(PRE.length + h.rows.length + 1)) + n < len) {
          h.rows.push(read(h.at, h.rows.length)); if (h.rows.length === 2) { let a = byte(h.rows[0]), b = byte(h.rows[1]) ^ 0x5a; if (a !== b && old) a = b = old.n; if (a !== b || !a || a > MAX) { stop = true; break; } h.n = a; }
          if (h.n) { ev.push({ got: h.rows.length, of: h.n + 5 }); if (h.rows.length === h.n + 5) { stop = true; break; } }
        }
        if (!stop) break; const full = h.n && h.rows.length === h.n + 5; let r = full && good(h.rows.map(byte));
        if (full && !r && old && old.n === h.n) { const nrm = e => { const s = Math.max(...e) || 1; return e.map(v => v / s); }; r = good(h.rows.map((e, i) => { const a = nrm(e), b = nrm(old.rows[i]); return byte(a.map((v, j) => v + b[j])); })); }
        if (r) { ev.push(r); old = null; } else if (full) { ev.push({ failed: true }); old = h; }
        scan = Math.max(scan + hop, Math.round((h.at + (full ? T(PRE.length + h.rows.length) : T(1))) / hop) * hop); hit = null; cache.clear();
      }
      return ev;
    }
    return { push };
  }
  // hele opname in één keer
  function read(samples, fs) { for (const band of ["loud", "quiet"]) { if (band === "quiet" && fs < 40000) continue; const l = listener(fs, band), x = new Float32Array(samples.length + Math.round(fs * .5)); x.set(samples); for (let i = 0; i < x.length; i += 4096) for (const e of l.push(x.subarray(i, i + 4096))) if (e.bytes) return { ...e, band }; } return null; }
  function wav(x, fs) { const b = new DataView(new ArrayBuffer(44 + x.length * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); s(0, "RIFF"); b.setUint32(4, 36 + x.length * 2, true); s(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, fs, true); b.setUint32(28, fs * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, "data"); b.setUint32(40, x.length * 2, true); for (let i = 0; i < x.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); return new Uint8Array(b.buffer); }
  C.tone = { MAX, render, listener, read, wav, enc: t => enc.encode(t), dec: b => { try { return dec.decode(b); } catch { return null; } }, secs: n => ((n + 5 + PRE.length) * 2 + 3) * SYM };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
