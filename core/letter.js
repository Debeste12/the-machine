// THE MACHINE // VERZEGELDE BRIEF (feature 95): één HTML-bestand dat in elke browser opengaat, ook zonder The Machine en zonder internet.
// De inhoud is versleuteld (AES-256-GCM, sleutel via PBKDF2 met 600.000 rondes). De ontvanger kan met hetzelfde wachtwoord terugschrijven.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const ITER = 600000, MAX = 15 * 1048576;
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  // dit draait in de brief zelf, los van The Machine. De brief houdt de taal waarin zij hem maakte (/lang)
  function reader() {
    const $ = id => document.getElementById(id), D = $("d"), nl = document.documentElement.lang === "nl", T = (e, n) => nl ? n : e, enc = new TextEncoder(), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const b64 = b => { let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }; let key = "", file = null;
    const say = (id, t) => { $(id).textContent = t; }; say("t", T("THIS LETTER IS SEALED", "DEZE BRIEF IS VERZEGELD")); say("go", T("OPEN", "OPENEN")); say("w", T("Password", "Wachtwoord")); say("re", T("WRITE BACK", "TERUGSCHRIJVEN")); say("mk", T("SEAL AND SAVE", "VERZEGELEN EN BEWAREN")); say("cl", T("CLOSE", "SLUITEN"));
    const aes = async (pw, salt, use) => crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: +D.dataset.i }, await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, [use]);
    if (!window.crypto || !crypto.subtle) { say("m", T("This browser cannot open it. Save the file and open it in Chrome, Edge or Firefox on a computer.", "Deze browser kan hem niet openen. Bewaar het bestand en open het in Chrome, Edge of Firefox op een computer.")); return; }
    const shut = () => { say("t", T("THIS LETTER IS SEALED", "DEZE BRIEF IS VERZEGELD")); key = ""; file = null; $("x").textContent = ""; $("a").replaceChildren(); $("rt").value = ""; $("r").hidden = $("o").hidden = true; $("f").hidden = false; $("p").value = ""; $("p").focus(); };
    $("f").onsubmit = async e => {
      e.preventDefault(); say("m", "..."); $("go").disabled = true;
      try {
        const b = un(D.textContent.trim()), x = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(16, 28) }, await aes($("p").value.trim(), b.slice(0, 16), "decrypt"), b.slice(28)))); key = $("p").value.trim();
        say("m", ""); $("p").value = ""; $("f").hidden = true; $("o").hidden = false; say("t", T("LETTER", "BRIEF")); $("x").textContent = x.text;
        for (const F of x.files || []) { const u = URL.createObjectURL(new Blob([un(F.data)], { type: "application/octet-stream" })), a = document.createElement("a"); a.href = u; a.download = F.name; a.textContent = "\u2193 " + F.name; if (/^image\/(png|jpeg|gif|webp)$/.test(F.type)) { const i = new Image(); i.src = URL.createObjectURL(new Blob([un(F.data)], { type: F.type })); $("a").append(i); } $("a").append(a); }
      } catch { say("m", T("Wrong password.", "Verkeerd wachtwoord.")); }
      $("go").disabled = false;
    };
    $("cl").onclick = shut; $("re").onclick = () => { $("r").hidden = false; $("rt").focus(); };
    $("mk").onclick = async () => {
      const t = $("rt").value.trim(); if (!t) return; $("mk").disabled = true; const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(key, salt, "encrypt"), enc.encode(JSON.stringify({ text: t })))), all = new Uint8Array(28 + c.length); all.set(salt); all.set(iv, 16); all.set(c, 28);
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([PAGE.replace(/(<script id="d"[^>]*>)[^<]*/, (_, h) => h + b64(all))], { type: "text/html" })); a.download = "letter.html"; a.click(); $("mk").disabled = false; shut(); say("m", T("Sealed with the same password. Send the new file back.", "Verzegeld met hetzelfde wachtwoord. Stuur het nieuwe bestand terug."));
    };
    $("p").focus();
  }
  // data = base64 van versleutelde { text, files? }
  function page(data, hint, nl) {
    return `<!DOCTYPE html>
<html lang="${nl ? "nl" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src blob:"><title>Letter</title>
<style>[hidden]{display:none!important}body{background:#000;color:#eee;font:15px Consolas,Menlo,monospace;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center}main{width:min(680px,calc(100vw - 72px));border:1px solid #f2d911;padding:20px 24px;margin:16px 0}h1{font-size:14px;font-weight:400;letter-spacing:.2em;color:#f2d911;margin:0 0 18px}label{color:#aaa;font-size:13px}input,textarea{display:block;width:100%;box-sizing:border-box;background:#0a0a0a;color:#eee;border:1px solid #666;font:inherit;padding:10px;margin:6px 0 12px}textarea{min-height:140px}button{background:none;border:1px solid #f2d911;color:#f2d911;font:inherit;font-size:13px;padding:8px 16px;margin:0 8px 8px 0;cursor:pointer}button:hover,button:focus-visible{background:#f2d911;color:#000}#x{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;margin-bottom:18px}#a img{display:block;max-width:100%;margin-bottom:8px}#a a{color:#f2d911;display:inline-block;margin-bottom:18px;overflow-wrap:anywhere}#m,.h{color:#aaa;font-size:13px;line-height:1.5}</style></head>
<body><main><h1 id="t"></h1><form id="f">${hint ? `<p class="h">${esc(hint)}</p>` : ""}<label for="p" id="w"></label><input id="p" type="password" autocomplete="off"><button id="go"></button></form><div id="o" hidden><div id="x"></div><div id="a"></div><button id="re"></button><button id="cl"></button><div id="r" hidden><textarea id="rt"></textarea><button id="mk"></button></div></div><div id="m" role="status"></div></main>
<script id="d" type="text/plain" data-i="${ITER}">${data}</script>
<script>const PAGE = "<!DOCTYPE html>\\n" + document.documentElement.outerHTML;(${reader})();</script></body></html>`;
  }
  async function make(o, pw) { return page(C.crypt.b64(await C.crypt.seal(JSON.stringify({ text: o.text, ...(o.files && o.files.length ? { files: o.files } : {}) }), pw, ITER)), o.hint, o.nl); }
  // sterk en toch over te typen: vijf woorden van 256 = 40 bits, met de 600.000 rondes erbij ruim genoeg
  const password = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => C.words.LIST[b]).join(" ");
  C.letter = { ITER, MAX, page, make, password };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
