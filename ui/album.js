// THE MACHINE // STAPEL FOTO'S (feature 110): /album, kies zoveel foto's als je wilt. Ze zoekt uit wie waarop staat; klik op een of meer mensen en je ziet
// de foto's waar ze samen op staan. Alles blijft op deze pc en wordt niet bewaard.
(function () {
  "use strict";
  const UI = window.MachineUI, A = MachineCore.album, X = MachineCore.exif, N = UI.north, E = N.E, MAX = 500, TH = 200;
  const small = (src, x, y, w, h, H) => { const c = document.createElement("canvas"); c.height = H; c.width = Math.max(1, Math.round(H * w / h)); c.getContext("2d").drawImage(src, x, y, w, h, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .7); };
  async function run(files) {
    const role = currentRole(), cut = files.length > MAX; files = files.slice(0, MAX); const m = N.modal("ALBUM", `<div class="ax" id="alS">LOOKING...</div><div class="alB"><i></i></div><div class="rowb"><button data-a="stop">STOP HERE</button></div>`), photos = [], faces = []; let bad = 0, stop = false; m.act = a => { if (a === "stop") stop = true; };
    for (let i = 0; i < files.length && !stop; i++) {
      if (!m.open()) return; m.el.querySelector("#alS").textContent = `LOOKING AT PHOTO ${i + 1} OF ${files.length} // ${faces.length} FACES`; m.el.querySelector(".alB i").style.width = i / files.length * 100 + "%";
      try {
        const f = files[i], r = await UI.identify.scan(f), n = photos.length; let at = ""; try { const x = X.read(await f.slice(0, 262144).arrayBuffer()); at = String(x.taken || x.time || "").replace(/^(\d{4}):(\d\d):(\d\d \d\d:\d\d).*/, "$1-$2-$3"); } catch {}
        photos.push({ f, at, src: small(r.c, 0, 0, r.c.width, r.c.height, TH) });
        for (const x of r.found) { const w = UI.identify.who(x.descriptor, role), b = x.detection.box, q = b.width * .3; faces.push({ photo: n, id: w.p ? w.p.id : null, name: w.name, color: w.color, d: x.descriptor, src: small(r.c, Math.max(0, b.x - q), Math.max(0, b.y - q), b.width + 2 * q, b.height + 2 * q, 72) }); }
      } catch (e) { bad++; console.warn("ALBUM", e); }
      await new Promise(r => setTimeout(r, 0));
    }
    if (!m.open()) return; if (!photos.length) { m.close(); print("NONE OF THESE FILES CAN BE READ AS A PHOTO", "err"); return; }
    const groups = A.sort(faces), on = new Set(), none = A.filter(photos.length, groups, ["none"]).length, bd = m.el.querySelector(".bd"); let cur = [];
    const draw = () => {
      cur = A.filter(photos.length, groups, [...on]); const nm = [...on].map(k => k === "none" ? "NOBODY" : groups.find(g => g.key === k).name).join(" + ");
      bd.innerHTML = `<div class="al"><div class="alG">${groups.map(g => `<button data-a="g" data-k="${E(g.key)}" class="${on.has(g.key) ? "on" : ""}" aria-pressed="${on.has(g.key)}"><img src="${g.faces[0].src}" alt=""><b style="color:${g.color || "var(--white)"}">${E(g.name)}</b><span>${g.photos.size}</span></button>`).join("")}${none ? `<button data-a="g" data-k="none" class="${on.has("none") ? "on" : ""}" aria-pressed="${on.has("none")}"><b>NOBODY</b><span>${none}</span></button>` : ""}</div><div><div class="ax">${on.size ? `${E(nm)} // ${cur.length} OF ${photos.length} PHOTOS` : `${photos.length} PHOTOS // CLICK SOMEONE, OR SEVERAL PEOPLE TO SEE WHO WAS TOGETHER`}${bad ? ` // ${bad} ${bad === 1 ? "FILE" : "FILES"} COULD NOT BE READ` : ""}${cut ? ` // ONLY THE FIRST ${MAX}` : ""} // NOTHING IS SAVED</div>${on.size && cur.length ? `<button data-a="save">SAVE ${cur.length === 1 ? "THIS PHOTO" : `THESE ${cur.length}`} IN A FOLDER</button>` : ""}<div class="msg" id="alM"></div><div class="alP">${cur.map(i => `<figure data-a="p" data-i="${i}"><img src="${photos[i].src}" alt="${E(photos[i].f.name)}"><figcaption>${E(photos[i].at || photos[i].f.name)}</figcaption></figure>`).join("")}</div></div></div>`;
    };
    m.act = async (a, b) => {
      if (a === "g") { const k = b.dataset.k; if (on.has(k)) on.delete(k); else { if (k === "none") on.clear(); else on.delete("none"); on.add(k); } const y = bd.querySelector(".alG").scrollTop; draw(); bd.querySelector(".alG").scrollTop = y; const n = bd.querySelector(`[data-k="${CSS.escape(k)}"]`); if (n) n.focus(); }
      if (a === "p") UI.identify.run(photos[+b.dataset.i].f, () => reopen());
      if (a === "save") {
        const l = cur.map(i => photos[i].f), msg = (t, e) => { const x = bd.querySelector("#alM"); if (x) { x.textContent = t; x.className = "msg " + (e ? "err" : "ok"); } };
        if (!window.showDirectoryPicker) return msg("THIS BROWSER CANNOT WRITE TO A FOLDER // USE CHROME OR EDGE", 1);
        let d; try { d = await showDirectoryPicker({ mode: "readwrite" }); } catch { return; }
        let n = 0; for (const f of l) try { let name = f.name; for (let k = 2; ; k++) { try { await d.getFileHandle(name); } catch { break; } name = f.name.replace(/(\.[^.]*)?$/, ` (${k})$1`); }   /* nooit iets overschrijven */ const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(f); await w.close(); n++; } catch (e) { console.warn("ALBUM", e); }
        msg(n === l.length ? `${n} ${n === 1 ? "PHOTO" : "PHOTOS"} COPIED TO "${d.name}" // THE ORIGINALS STAY WHERE THEY ARE` : `ONLY ${n} OF ${l.length} COPIED`, n !== l.length);
      }
    };
    const act = m.act, reopen = () => { const k = N.modal("ALBUM", ""); k.el.querySelector(".bd").replaceWith(bd); k.act = act; }; draw();
  }
  UI.commands["/album"] = async () => { const l = await N.pick("image/*", true); if (l.length) await run(l); };
  UI.album = { run };
})();
