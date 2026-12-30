// THE MACHINE // VRIJGEGEVEN DOSSIER (feature 78): /declassify viktor. Maakt van een dossier een officieel document met zwarte balken.
// Klik op een regel om hem zwart te maken of juist te tonen en bewaar het als afbeelding. Rekenwerk: core/paper.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, P = C.paper, U = C.util, N = UI.north, E = N.E, W = 1000, H = 1400, FONT = '"Courier New", Courier, monospace';
  function facts(p, role) {
    const l = sightings.filter(s => s.pid === p.id), cams = {}, hr = {}; for (const s of l) { cams[N.cam(s.cam)] = (cams[N.cam(s.cam)] || 0) + 1; const h = new Date(s.s).getHours(); hr[h] = (hr[h] || 0) + 1; }
    const top = o => Object.keys(o).sort((a, b) => o[b] - o[a]), h = +top(hr)[0], a = UI.assess().byId[p.id];
    return { name: pName(p), type: p.type, m: mem(p), a, reasons: a && a.factors ? a.factors.map(f => f.text || f.label).filter(Boolean) : [], cams: top(cams).slice(0, 4), people: linksOf(p).filter(x => mayViewFile(role, x.other)).slice(0, 5).map(x => pName(x.other)), hours: l.length >= 5 ? `${U.pad2(h)}:00-${U.pad2((h + 1) % 24)}:00` : "",
             cases: cases.filter(c => c.pids.includes(p.id)).length, weapons: (mem(p).weapons || []).map(w => w.label).slice(-2).join(", "), notes: (mem(p).notes || []).map(n => n.text) };
  }
  async function draw(c, p, list, photo) {
    const g = c.getContext("2d"), r = Math.random; c.width = W; c.height = H; g.fillStyle = "#ece7d8"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(90,70,40,${(r() * .07).toFixed(3)})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
    const t = (s, x, y, f, col, al) => { g.font = f; g.fillStyle = col || "#1b1a17"; g.textAlign = al || "left"; g.fillText(s, x, y); };
    t("NORTHERN LIGHTS", W / 2, 84, `bold 34px ${FONT}`, "", "center"); t("SUBJECT FILE // RELEASED IN PART", W / 2, 116, `18px ${FONT}`, "", "center"); g.fillRect(70, 140, W - 140, 3);
    t(`FILE NO. ${U.ssnFor(p.id).slice(0, 3)}-${String(p.nr || 0).padStart(4, "0")}`, 70, 176, `18px ${FONT}`); t(new Date().toISOString().slice(0, 10), W - 70, 176, `18px ${FONT}`, "", "right"); g.textAlign = "left";
    const px = W - 70 - 190, py = 206; g.strokeStyle = "#1b1a17"; g.lineWidth = 2; g.strokeRect(px, py, 190, 220);
    const src = photo && mem(p).photo; let ok = false;
    if (src) try { const im = new Image(); im.src = src; await im.decode(); const k = Math.max(190 / im.width, 220 / im.height), sw = 190 / k, sh = 220 / k; g.save(); g.filter = "grayscale(1) contrast(1.3)"; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, px, py, 190, 220); g.restore(); ok = true; } catch {}
    if (!ok) { g.fillStyle = "#111"; g.fillRect(px, py, 190, 220); t("WITHHELD", px + 95, py + 116, `16px ${FONT}`, "#ece7d8", "center"); g.textAlign = "left"; }
    let y = 240; const cw = 12.1;
    for (const l of P.layout(list, 38)) { if (y > H - 190) break; const wide = y > 450; t(l.k, 70, y, `bold 18px ${FONT}`); if (l.v) t(l.v, 330, y, `20px ${FONT}`); else { let x = 330; for (const b of l.bars) { const w = Math.min(b * cw, (wide ? W - 70 : px - 24) - x); if (w < 12) break; g.fillStyle = "#0b0b0b"; g.fillRect(x, y - 18 + r() * 2, w, 25); x += w + 12; } } y += 38; }
    g.save(); g.translate(W * .7, H - 230); g.rotate(-.16); g.globalAlpha = .78; g.strokeStyle = g.fillStyle = "#a01818"; g.lineWidth = 6; g.strokeRect(-205, -44, 410, 78); t("DECLASSIFIED", 0, 17, `bold 50px ${FONT}`, "#a01818", "center"); g.restore();
    t("PARTS OF THIS DOCUMENT REMAIN CLASSIFIED", W / 2, H - 60, `16px ${FONT}`, "", "center");
  }
  UI.commands["/declassify"] = async args => {
    const role = currentRole(), { p } = resolvePerson(args); if (!p) { print("USAGE: /declassify <name>", "warn"); return; } if (!mayViewFile(role, p)) { print(L().dossierDenied(role, p.type), "err"); return; }
    const list = P.lines(facts(p, role)); let photo = false;
    const m = N.modal(`DECLASSIFY // ${pName(p)}`, `<div class="doc"><canvas id="ppC"></canvas><div><div class="ax">CLICK A LINE TO BLACK IT OUT OR SHOW IT</div><div id="ppL"></div><button data-a="photo">PHOTO: WITHHELD</button> <button data-a="save">SAVE AS IMAGE</button><div class="msg" id="ppM">WHAT IS BLACK IS NOT IN THE IMAGE</div></div></div>`, {});
    const c = m.el.querySelector("#ppC"), rows = () => { m.el.querySelector("#ppL").innerHTML = list.map((l, i) => `<div class="ln${l.black ? " bl" : ""}" data-a="line" data-v="${i}"><span>${E(l.k)}</span><b>${E(l.v)}</b></div>`).join(""); };
    rows(); await draw(c, p, list, photo);
    m.act = async (a, b) => {
      if (a === "line") { const l = list[+b.dataset.v]; l.black = !l.black; rows(); await draw(c, p, list, photo); }
      else if (a === "photo") { photo = !photo; b.textContent = `PHOTO: ${photo ? "SHOWN" : "WITHHELD"}`; await draw(c, p, list, photo); }
      else if (a === "save") { N.download(`file-${U.ssnFor(p.id).slice(0, 3)}-${p.nr || 0}.png`, await new Promise(r => c.toBlob(r, "image/png"))); m.el.querySelector("#ppM").textContent = "SAVED"; }
    };
  };
})();
