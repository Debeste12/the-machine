// THE MACHINE // WAT VERRAADT EEN FOTO (feature 101): leest wat telefoons en camera's ongezien in een JPEG, PNG of WebP zetten. Alleen lezen, eigen code.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8], IFD0 = { 0x10e: "caption", 0x10f: "make", 0x110: "model", 0x131: "software", 0x132: "time", 0x13b: "artist", 0x8298: "copyright", 0x9c9b: "xp", 0x9c9c: "xp", 0x9c9d: "artist" }, SUB = { 0x9003: "taken", 0x9011: "zone", 0xa430: "owner", 0xa431: "serial", 0xa434: "lens", 0x9286: "comment", 0xa420: "id" };
  function tiff(v, at, end) {
    const out = {}; if (at + 8 > end) return out; const le = v.getUint16(at) === 0x4949, u2 = o => v.getUint16(o, le), u4 = o => v.getUint32(o, le); if (u2(at + 2) !== 42) return out;
    const dir = (off, seen) => { const l = {}, p = at + off; if (off < 8 || p + 2 > end || seen.has(off)) return l; seen.add(off); const n = Math.min(u2(p), 300); for (let i = 0; i < n && p + 14 + i * 12 <= end; i++) { const e = p + 2 + i * 12, ty = u2(e + 2), c = u4(e + 4), len = (SIZE[ty] || 0) * c, o = len > 4 ? at + u4(e + 8) : e + 8; if (len && len < 70000 && o + len <= end) l[u2(e)] = { ty, c, o }; } l.next = p + 2 + n * 12 + 4 <= end ? u4(p + 2 + n * 12) : 0; return l; };
    const text = x => { const b = []; for (let i = 0; i < x.c * SIZE[x.ty]; i++) b.push(v.getUint8(x.o + i)); const wide = x.ty === 1; let s = wide ? "" : new TextDecoder().decode(new Uint8Array(b)); if (wide) for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode(b[i] | b[i + 1] << 8); return s.replace(/^(ASCII|UNICODE|JIS)\0+/, "").replace(/\0+/g, "").replace(/[^\x20-\uffff]/g, " ").trim().slice(0, 200); };
    const rat = (x, i) => { const n = u4(x.o + i * 8), d = u4(x.o + i * 8 + 4); return d ? n / d : 0; }, num = x => x.ty === 3 ? u2(x.o) : u4(x.o), seen = new Set(), take = (l, map) => { for (const k in map) if (l[k] && [1, 2, 7].includes(l[k].ty)) { const s = text(l[k]); if (s && !out[map[k]]) out[map[k]] = s; } };
    const a = dir(u4(at + 4), seen); take(a, IFD0); if (a[0x8769]) take(dir(num(a[0x8769]), seen), SUB); if (a.next && dir(a.next, seen)[0x201]) out.thumb = true;
    if (a[0x8825]) { const p = dir(num(a[0x8825]), seen), dms = x => x && x.ty === 5 && x.c >= 3 ? rat(x, 0) + rat(x, 1) / 60 + rat(x, 2) / 3600 : null, la = dms(p[2]), lo = dms(p[4]); if (la != null && lo != null && (la || lo)) { out.gps = [la * (p[1] && /S/i.test(text(p[1])) ? -1 : 1), lo * (p[3] && /W/i.test(text(p[3])) ? -1 : 1)].map(x => Math.round(x * 1e6) / 1e6); if (p[17] && p[17].ty === 5) out.dir = Math.round(rat(p[17], 0)); if (p[6] && p[6].ty === 5) out.alt = Math.round(rat(p[6], 0)); } }
    return out;
  }
  const str = (v, o, n) => { let s = ""; for (let i = 0; i < n && o + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(o + i)); return s; };
  function xmp(s, out) { const m = /exif:GPSLatitude(?:>|=")([\d.,]+)([NS])[\s\S]*?exif:GPSLongitude(?:>|=")([\d.,]+)([EW])/.exec(s), dm = t => { const p = t.split(",").map(Number); return p[0] + (p[1] || 0) / 60 + (p[2] || 0) / 3600; }; if (m && !out.gps) out.gps = [dm(m[1]) * (m[2] === "S" ? -1 : 1), dm(m[3]) * (m[4] === "W" ? -1 : 1)].map(x => Math.round(x * 1e6) / 1e6); const h = /xmp:CreatorTool(?:>|=")([^<"]{1,80})/.exec(s); if (h && !out.software) out.software = h[1]; }
  // bytes -> { kind, make, model, taken, gps, ... , extra: [wat er verder nog in zit] }
  function read(buf) {
    const v = new DataView(buf), n = v.byteLength, out = { kind: "", extra: [] }, put = o => { for (const k in o) if (out[k] == null || out[k] === "") out[k] = o[k]; }, more = t => { if (!out.extra.includes(t)) out.extra.push(t); };
    try {
      if (n > 4 && v.getUint16(0) === 0xffd8) {
        out.kind = "JPEG"; let o = 2; while (o + 4 < n && v.getUint8(o) === 255) { const m = v.getUint8(o + 1), len = v.getUint16(o + 2), b = o + 4, end = Math.min(n, o + 2 + len); if (m === 0xda || len < 2) break; if (m === 0xe1 && str(v, b, 6) === "Exif\0\0") put(tiff(v, b + 6, end)); else if (m === 0xe1 && /^http/.test(str(v, b, 4))) { more("XMP"); xmp(str(v, b, end - b), out); } else if (m === 0xed) more("PHOTOSHOP/IPTC"); else if (m === 0xfe) { more("COMMENT"); if (!out.comment) out.comment = str(v, b, Math.min(200, end - b)).trim(); } else if (m === 0xe2 && str(v, b, 3) === "MPF") more("SECOND HIDDEN IMAGE"); else if (m === 0xeb) more("CONTENT CREDENTIALS (C2PA)"); o = end; }
      } else if (n > 16 && str(v, 1, 3) === "PNG") {
        out.kind = "PNG"; let o = 8; while (o + 12 <= n) { const len = v.getUint32(o), t = str(v, o + 4, 4), b = o + 8; if (b + len > n) break; if (t === "eXIf") put(tiff(v, b, b + len)); else if (/^[iz]?TXt|^tEXt/.test(t)) { const s = str(v, b, Math.min(len, 60000)), k = s.split("\0")[0].slice(0, 40); more(`TEXT "${k}"`); if (/xmp/i.test(k)) xmp(s, out); if (k === "Software" && !out.software) out.software = s.slice(9, 80).trim(); } o = b + len + 4; }
      } else if (n > 16 && str(v, 0, 4) === "RIFF" && str(v, 8, 4) === "WEBP") { out.kind = "WEBP"; let o = 12; while (o + 8 <= n) { const t = str(v, o, 4), len = v.getUint32(o + 4, true), b = o + 8; if (b + len > n) break; if (t === "EXIF") put(tiff(v, str(v, b, 4) === "Exif" ? b + 6 : b, b + len)); else if (t === "XMP ") { more("XMP"); xmp(str(v, b, len), out); } o = b + len + len % 2; } }
      else if (/^ftyp(heic|heix|mif1|avif)/.test(str(v, 4, 8))) out.kind = "HEIC";
    } catch { more("DAMAGED DATA"); }
    return out;
  }
  // regels voor op het scherm: [wat, waarde, ernst]
  function lines(x) {
    const d = [], add = (k, t, s) => { if (t) d.push([k, String(t), s]); }, coord = x.gps && `${Math.abs(x.gps[0]).toFixed(5)}${x.gps[0] < 0 ? "S" : "N"} ${Math.abs(x.gps[1]).toFixed(5)}${x.gps[1] < 0 ? "W" : "E"}`;
    add("PLACE", coord && `${coord} // EXACT TO A FEW METERS${x.dir != null ? ` // CAMERA POINTED ${["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(x.dir / 45) % 8]}` : ""}`, 3); const t = x.taken || x.time; add("TIME", t && t.replace(/^(\d{4}):(\d\d):(\d\d)/, "$1-$2-$3") + (x.zone ? ` (UTC${x.zone})` : ""), 2); add("DEVICE", [x.make && !String(x.model || "").toLowerCase().startsWith(x.make.toLowerCase()) ? x.make : "", x.model].filter(Boolean).join(" "), 2);
    add("SERIAL NUMBER", x.serial, 3); add("OWNER", x.owner || x.artist, 3); add("COPYRIGHT", x.copyright, 2); add("LENS", x.lens, 1); add("SOFTWARE", x.software, 1); add("TEXT", [x.caption, x.comment, x.xp].filter(Boolean).join(" // "), 2); if (x.thumb) add("HIDDEN THUMBNAIL", "MAY STILL SHOW THE PHOTO FROM BEFORE CROPPING", 2); if (x.extra.length) add("ALSO INSIDE", x.extra.join(", "), 1); return d;
  }
  C.exif = { read, lines };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
