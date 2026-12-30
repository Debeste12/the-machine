// THE MACHINE // SLEUTEL IN STUKKEN (feature 113): een geheim verdelen in bijvoorbeeld 5 stukken waarvan er 3 nodig zijn (Shamir, rekenen in GF(256)).
// Met te weinig stukken weet je echt niets, ook niet met een supercomputer: elk ander geheim past er dan nog even goed bij.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  // staat helemaal op zichzelf, want de herstelpagina krijgt deze functie letterlijk mee
  function lib() {
    const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x ^= x << 1; if (x > 255) x ^= 0x11b; }
    const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0, div = (a, b) => a ? EXP[LOG[a] + 255 - LOG[b]] : 0;
    const fnv = b => { let h = 0x811c9dc5; for (const x of b) h = Math.imul(h ^ x, 0x01000193) >>> 0; return h; }, bytes = s => [...s].map(c => c.charCodeAt(0));
    const to32 = b => { let o = "", v = 0, n = 0; for (const x of b) { v = v << 8 | x; n += 8; while (n >= 5) { n -= 5; o += B[v >> n & 31]; } v &= (1 << n) - 1; } return n ? o + B[v << 5 - n & 31] : o; };
    const un32 = s => { const o = []; let v = 0, n = 0; for (const c of s) { v = v << 5 | B.indexOf(c); n += 5; if (n >= 8) { n -= 8; o.push(v >> n & 255); } v &= (1 << n) - 1; } return o; }, sum = s => { let h = fnv(bytes(s)), o = ""; for (let i = 0; i < 4; i++) { o += B[h & 31]; h >>>= 5; } return o; };
    // geheim (tekst) -> n stukken, k nodig. rnd(aantal) geeft willekeurige bytes
    function split(text, n, k, rnd) {
      const s = [...new TextEncoder().encode(text)], h = fnv(s); s.push(h >>> 24, h >>> 16 & 255, h >>> 8 & 255, h & 255); const id = to32(rnd(5)).slice(0, 4), out = Array.from({ length: n }, () => []);
      for (const b of s) { const c = [b, ...rnd(k - 1)]; for (let x = 1; x <= n; x++) { let y = 0; for (let i = k - 1; i >= 0; i--) y = mul(y, x) ^ c[i]; out[x - 1].push(y); } }
      return out.map((d, i) => { const t = `TM-${id}-${k}-${i + 1}-${to32(d)}`; return `${t}-${sum(t)}`; });
    }
    // overgetypt stuk -> { id, k, x, d } of { err }
    function read(t) { t = String(t).toUpperCase().replace(/[^A-Z0-9-]/g, "").replace(/0/g, "O").replace(/8/g, "B"); const m = /^TM-([A-Z2-7]{4})-([0-9IOB]+)-([0-9IOB]+)-([A-Z2-7]+)-([A-Z2-7]{4})$/.exec(t); if (!m) return { err: "form" }; const num = s => +s.replace(/O/g, "0").replace(/I/g, "1").replace(/B/g, "8"), k = num(m[2]), x = num(m[3]); if (sum(`TM-${m[1]}-${k}-${x}-${m[4]}`) !== m[5] || k < 2 || x < 1 || x > 255) return { err: "typo" }; return { id: m[1], k, x, d: un32(m[4]) }; }
    // stukken -> { text } of { need, have } of { err }
    function join(list) {
      const p = [], seen = new Set(); for (const r of list) { if (r.err) return { err: "typo" }; if (p.length && (r.id !== p[0].id || r.k !== p[0].k || r.d.length !== p[0].d.length)) return { err: "mixed" }; if (!seen.has(r.x)) { seen.add(r.x); p.push(r); } }
      if (!p.length || p.length < p[0].k) return { need: p.length ? p[0].k : 0, have: p.length }; const u = p.slice(0, p[0].k), w = u.map(a => u.reduce((v, b) => b === a ? v : mul(v, div(b.x, b.x ^ a.x)), 1));
      const s = u[0].d.map((_, i) => u.reduce((v, a, j) => v ^ mul(a.d[i], w[j]), 0)), h = s.splice(-4), f = fnv(s); if ((h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0 !== f) return { err: "wrong" }; try { return { text: new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(s)) }; } catch { return { err: "wrong" }; }
    }
    return { split, read, join };
  }
  const L = lib(), MAX = 120;
  const make = (text, n, k) => L.split(text, n, k, c => [...crypto.getRandomValues(new Uint8Array(c))]);
  // plaktekst met stukken onder elkaar; een los overgetypt stuk mag over meer regels lopen
  const pieces = text => (String(text).toUpperCase().match(/TM-[\s\S]*?(?=TM-|$)/g) || []).map(L.read);
  // werkt zonder The Machine en zonder internet: voor als deze pc er niet meer is
  const page = () => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><title>Recovery</title>
<style>body{background:#000;color:#eee;font:15px/1.5 Consolas,Menlo,monospace;margin:0;padding:32px 16px}main{max-width:680px;margin:0 auto}h1{font-size:16px;font-weight:400;letter-spacing:.15em;color:#f2d911}textarea{width:100%;box-sizing:border-box;min-height:220px;background:#0a0a0a;color:#eee;border:1px solid #666;font:inherit;padding:10px}#r{font-size:20px;white-space:pre-wrap;overflow-wrap:anywhere;margin-top:16px;color:#4f8}#r.b{color:#aaa;font-size:15px}</style></head>
<body><main><h1>PUT THE PIECES TOGETHER</h1><p>Scan the codes with a phone, or type what is printed under them. One piece below the other. This page works without internet and sends nothing.</p><textarea id="t" autofocus spellcheck="false" placeholder="TM-..."></textarea><div id="r" class="b" role="status"></div></main>
<script>const L=(${lib})(),t=document.getElementById("t"),r=document.getElementById("r");t.oninput=()=>{const p=(t.value.toUpperCase().match(/TM-[\\s\\S]*?(?=TM-|$)/g)||[]).map(L.read),b=p.findIndex(x=>x.err),j=L.join(p.filter(x=>!x.err));r.className=j.text!=null?"":"b";r.textContent=j.text!=null?j.text:j.err==="mixed"?"These pieces do not belong together.":j.err?"These pieces do not fit.":(b>=0?"Piece "+(b+1)+" is not complete or has a typing mistake. ":"")+(j.have?j.have+" of "+j.need+" pieces.":"");};</script></body></html>`;
  C.split = { MAX, lib, make, read: L.read, join: L.join, pieces, page };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
