// THE MACHINE // FOTO HERKENNEN (feature 88): /identify, kies een foto (of sleep hem op het scherm) en ze zegt wie erop staan.
// De foto blijft op deze pc en wordt niet bewaard.
(function () {
  "use strict";
  const UI = window.MachineUI, N = UI.north, E = N.E, MAX = 1600;
  // beste twee kandidaten voor één gezicht; de grens is dezelfde als bij de camera's
  function who(d, role) {
    const l = people.map(p => ({ p, d: Math.min(9, ...allScans(p).map(x => faceapi.euclideanDistance(x, d))) })).sort((a, b) => a.d - b.d), a = l[0], b = l[1]; if (!a) return { name: "UNKNOWN" };
    const ok = a.d < matchLimit(a.p) && (!b || b.d - a.d > .03 || b.d > matchLimit(b.p)), may = mayViewFile(role, a.p), pc = x => Math.round(Math.max(0, Math.min(1, 1 - x / 1.24)) * 100);
    return ok ? { p: may ? a.p : null, name: may ? pName(a.p) : "RESTRICTED", color: TYPES[a.p.type].color, sure: pc(a.d) } : { name: "UNKNOWN", near: a.d < .62 && may ? `LOOKS A LITTLE LIKE ${pName(a.p)}` : "" };
  }
  async function scan(src) { const bmp = await createImageBitmap(src), k = Math.min(1, MAX / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); return { c, found: await faceapi.detectAllFaces(c, new faceapi.SsdMobilenetv1Options({ minConfidence: .5, maxResults: 40 })).withFaceLandmarks().withFaceDescriptors() }; }
  async function run(file, back) {
    const role = currentRole(), m = N.modal("IDENTIFY", `<div class="ax">SCANNING...</div>`, {}); let r;
    try { r = await scan(file); } catch (e) { console.warn("IDENTIFY", e); m.close(); print("THIS FILE CANNOT BE READ AS A PHOTO", "err"); return null; } if (!m.open()) return null;
    const list = r.found.map(f => ({ b: f.detection.box, ...who(f.descriptor, role) })).sort((a, b) => a.b.x - b.b.x); const g = r.c.getContext("2d"), fs = Math.max(13, Math.round(r.c.width / 55)); g.font = `${fs}px Consolas, monospace`; g.lineWidth = Math.max(2, fs / 7);
    list.forEach((x, i) => { const col = x.p || x.color ? getComputedStyle(document.body).getPropertyValue((/--[\w-]+/.exec(x.color) || [""])[0]).trim() || x.color : "#fff", t = `${i + 1} ${x.name}`, w = g.measureText(t).width + 8; g.strokeStyle = col; g.strokeRect(x.b.x, x.b.y, x.b.width, x.b.height); const y = Math.max(0, x.b.y - fs - 6); g.fillStyle = "#000"; g.fillRect(x.b.x, y, w, fs + 5); g.fillStyle = col; g.fillText(t, x.b.x + 4, y + fs); });
    m.el.querySelector(".bd").innerHTML = `<div class="idp"><div id="idC"></div><div><div class="ax">${list.length} FACE${list.length === 1 ? "" : "S"} // NOTHING IS SAVED</div>${list.map((x, i) => `<div class="ln idl" ${x.p ? `data-a="file" data-v="${x.p.id}"` : ""}><span>${i + 1}</span><b style="color:${x.color || "var(--white)"}">${E(x.name)}</b><em>${x.sure ? `${x.sure}% ALIKE` : E(x.near || "")}</em></div>${x.p ? `<div class="ax">${E(x.p.type)}${mem(x.p).lastSeen ? ` // LAST SEEN ${N.day(mem(x.p).lastSeen)} ${N.hm(mem(x.p).lastSeen)}` : ""}</div>` : ""}`).join("") || `<div class="msg">NO FACES FOUND // FACES THAT ARE SMALL OR TURNED AWAY DO NOT WORK</div>`}<button data-a="more">${back ? "BACK TO THE ALBUM" : "ANOTHER PHOTO"}</button></div></div>`;
    m.el.querySelector("#idC").appendChild(r.c); m.act = async (a, b) => { if (a === "file") { const p = personById(b.dataset.v); m.close(); if (p) openDossier(p); } else if (a === "more" && back) back(); else if (a === "more") { const f = await N.pick("image/*"); if (f) run(f); } }; return list;
  }
  UI.commands["/identify"] = async () => { const f = await N.pick("image/*"); if (f) await run(f); };
  // foto op het scherm slepen: zelfde rechten als het commando. Een andere sleepactie (bijvoorbeeld de plattegrond) blijft werken
  addEventListener("dragover", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
  addEventListener("drop", e => { if (e.defaultPrevented) return; const f = e.dataTransfer && [...e.dataTransfer.files].find(x => /^image\//.test(x.type)); if (!f) return; e.preventDefault(); if (terminalReady && !decoyActive && !busy && !pendingSecret && !cOpen && mode !== "STANDBY" && mayRun(currentRole(), "/identify") && !(UI.cover && UI.cover.up())) run(f); });
  UI.identify = { run, scan, who };
})();
