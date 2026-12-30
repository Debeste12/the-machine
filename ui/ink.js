// THE MACHINE // ONZICHTBARE INKT (feature 75): /ink opent een venster om een bericht in een foto te verstoppen of eruit te halen.
// De foto wordt een PNG. Versturen als bestand: WhatsApp en Instagram persen foto's opnieuw in elkaar en wissen het bericht. Rekenwerk: core/ink.js.
(function () {
  "use strict";
  const UI = window.MachineUI, I = MachineCore.ink, N = UI.north, MAX = 1600;
  const px = c => c.getContext("2d", { willReadFrequently: true });
  async function load(src) {
    const bmp = src instanceof HTMLVideoElement ? src : await createImageBitmap(src), w = bmp.videoWidth || bmp.width, h = bmp.videoHeight || bmp.height, k = Math.min(1, MAX / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.round(w * k); c.height = Math.round(h * k); const g = px(c); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); return c;
  }
  async function raw(file) { const b = await createImageBitmap(file, { colorSpaceConversion: "none", premultiplyAlpha: "none" }), c = document.createElement("canvas"); c.width = b.width; c.height = b.height; px(c).drawImage(b, 0, 0); return px(c).getImageData(0, 0, c.width, c.height).data; }
  N.spy("/ink", "hide an encrypted message inside an ordinary photo, or read one", async () => {
    const m = N.modal("INVISIBLE INK", `<div class="two"><div><div class="ax">HIDE A MESSAGE</div>
      <div class="rowb"><button data-a="file">CHOOSE PHOTO</button><button data-a="cam">USE CAMERA</button></div><div class="pv" id="ikPv"></div>
      <textarea id="ikText" placeholder="your message" rows="4"></textarea><input id="ikPw" ${N.hush} placeholder="password you both know"><button data-a="save">HIDE AND SAVE</button></div>
      <div><div class="ax">READ A MESSAGE</div><div class="rowb"><button data-a="open">CHOOSE PHOTO</button></div><div class="pv" id="ikPv2"></div>
      <input id="ikPw2" ${N.hush} placeholder="password"><button data-a="read">READ</button><div class="big" id="ikOut"></div></div></div>
      <div class="msg" id="ikMsg">SEND THE PHOTO AS A FILE (MAIL, USB, DRIVE). WHATSAPP AND INSTAGRAM COMPRESS PHOTOS AND DESTROY THE MESSAGE.</div>`, { keep: N.nobodyElse, draft: { id: "ink", cmd: "/cipher photo", f: ["#ikText"], get: () => $m("#ikText").value.trim() ? img : null, set: c => { img = c; if (c) show($m("#ikPv"), c); else $m("#ikPv").innerHTML = ""; } } });
    const $m = id => m.el.querySelector(id), say = (t, bad) => { $m("#ikMsg").textContent = t; $m("#ikMsg").className = "msg" + (bad ? " err" : " ok"); }; let img = null, file = null, work = false;
    const show = (el, c) => { el.innerHTML = ""; const t = document.createElement("canvas"), k = 150 / c.height; t.height = 150; t.width = Math.max(1, Math.round(c.width * k)); t.getContext("2d").drawImage(c, 0, 0, t.width, t.height); el.appendChild(t); };
    m.act = async a => {
      if (work) return; work = true;
      try {
        if (a === "file") { const f = await N.pick("image/*"); if (f) { img = await load(f); show($m("#ikPv"), img); } }
        else if (a === "cam") { const f = deskFeed(); if (!f || !f.vid.videoWidth) return say("NO CAMERA", true); img = await load(f.vid); show($m("#ikPv"), img); }
        else if (a === "open") { file = await N.pick("image/png"); if (file) show($m("#ikPv2"), await load(file)); $m("#ikOut").textContent = ""; }
        else if (a === "save") {
          const text = $m("#ikText").value.trim(), pw = $m("#ikPw").value; if (!img || !text || pw.length < 4) return say(!img ? "CHOOSE A PHOTO FIRST" : !text ? "NO MESSAGE" : "PASSWORD: AT LEAST 4 CHARACTERS", true);
          if (new TextEncoder().encode(text).length > I.capacity(img.width, img.height)) return say("MESSAGE TOO LONG FOR THIS PHOTO", true);
          say("WORKING..."); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = px(c); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height);
          if (!(await I.hide(d.data, text, pw))) return say("MESSAGE TOO LONG FOR THIS PHOTO", true); g.putImageData(d, 0, 0);
          const blob = await new Promise(r => c.toBlob(r, "image/png")); if ((await I.reveal(await raw(blob), pw)) !== text) return say("THIS BROWSER CHANGES THE COLOURS OF PHOTOS // NOT SAVED", true);     // eerst zelf teruglezen, dan pas opslaan
          N.download(`IMG_${1000 + Math.floor(Math.random() * 9000)}.png`, blob); $m("#ikText").value = ""; m.done(); say("SAVED AND CHECKED // NOBODY SEES THE DIFFERENCE");
        } else if (a === "read") {
          if (!file) return say("CHOOSE A PHOTO FIRST", true); say("WORKING..."); const t = await I.reveal(await raw(file), $m("#ikPw2").value); $m("#ikOut").textContent = t || ""; say(t ? "MESSAGE FOUND" : "NOTHING FOUND // NO MESSAGE, WRONG PASSWORD, OR THE PHOTO WAS COMPRESSED", !t);
        }
      } catch (e) { console.warn("INK", e); say("THIS FILE CANNOT BE READ AS A PHOTO", true); } finally { work = false; }
    };
  });
})();
