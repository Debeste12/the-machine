// THE MACHINE // NIGHT VISION: in het donker het beeld ophelderen zodat de gezichtsherkenning blijft werken.
// - Per camera wordt een paar keer per seconde gemeten hoe licht het beeld is (op 32x18 pixels, kost bijna niets).
// - Onder een drempel gaat NIGHT aan (met marge en wachttijd, zie core/night.js).
// - In NIGHT krijgt de herkenning een opgehelderd beeld (UI.nightFrame / UI.nightSide, aangeroepen vanuit index.html);
//   op het scherm wordt het beeld groen met ruis en staat NIGHT VISION rechtsboven. Overdag verandert er niets.
// - Tegenlicht (v117): zit er een fel raam achter je, dan is het beeld gemiddeld licht genoeg maar je gezicht bijna zwart, en dan zag ze niemand.
//   Daarom zoekt ze in een kopie waarin elke donkere plek los is opgehelderd (UI.nightLook). Op het scherm staat dan alleen BACKLIGHT.
// - /night [on|off|auto]: status per camera, of de stand kiezen (auto = standaard).
// Let op: een gewone webcam ziet in een pikdonkere kamer niets. Dit helpt bij schemer en een lamp in de verte.
(function () {
  "use strict";
  const UI = window.MachineUI, NV = MachineCore.night;
  const KEY = "machine.night", MEASURE_MS = 400;
  let nvMode = NV.MODES.includes(store.get(KEY, "auto")) ? store.get(KEY, "auto") : "auto";
  const st = new WeakMap();             // feed -> { ema, night, since }
  const isNight = f => !!f && (nvMode === "on" || (nvMode === "auto" && !!(st.get(f) || {}).night));

  /* ---------- meten ---------- */
  const mc = document.createElement("canvas"); mc.width = 32; mc.height = 18;
  const mg = mc.getContext("2d", { willReadFrequently: true });
  function measure(f) {
    const v = f.vid;
    if (!v || v.readyState < 2 || !v.videoWidth) return null;
    mg.drawImage(v, 0, 0, 32, 18);
    return mg.getImageData(0, 0, 32, 18).data;
  }
  const note = (f, px, now) => st.set(f, { ...NV.step(st.get(f), NV.luma(px), now, nvMode), shade: NV.shaded(NV.cells(px)) });
  function tick() {
    const now = Date.now();
    for (const f of feeds) {
      const px = measure(f);
      if (!px || (UI.tampered && UI.tampered(f))) continue;   // sabotage (ui/tamper.js): afgedekt is geen donker
      const was = isNight(f);
      note(f, px, now);
      const is = isNight(f);
      if (is !== was && nvMode === "auto" && terminalReady) {
        const t = `${f.tag} // ${is ? "LOW LIGHT // NIGHT VISION ENGAGED" : "LIGHT RESTORED // NIGHT VISION OFF"}`;
        if (UI.emit) UI.emit("SYSTEM", 0, t, { kind: "NIGHT" });
        if (f === mainFeed) hudMessage(is ? "NIGHT VISION" : "DAY VISION", "var(--green)", 1800);
      }
    }
    paint();
  }

  /* ---------- ophelderen voor de herkenning ---------- */
  const ms = []; let msAt = 0;           // hoeveel ms het ophelderen kost (zichtbaar in /night)
  function brighten(cv) {
    const t0 = performance.now(), g = cv.getContext("2d", { willReadFrequently: true });
    const d = g.getImageData(0, 0, cv.width, cv.height);
    NV.enhance(d.data);
    g.putImageData(d, 0, 0);
    took(t0);
    return cv;
  }
  const took = t0 => { ms.push(performance.now() - t0); if (ms.length > 30) ms.shift(); msAt = Date.now(); };
  // echt donker. Met /night on kan het beeld gewoon licht zijn: het hele beeld ophelderen doet dan niets, dus dan is het hooguit tegenlicht
  const dim = f => isNight(f) && !(nvMode === "on" && (st.get(f) || {}).ema > NV.CFG.off);
  const shade = f => nvMode !== "off" && !dim(f) && !!(st.get(f) || {}).shade;
  // kopie van dit beeld waarin elke donkere plek los is opgehelderd: beeld / (1 - masker), met het masker klein uitgerekend en glad vergroot
  const lc = document.createElement("canvas"); lc.width = NV.LIFT.w; lc.height = NV.LIFT.h; const lg = lc.getContext("2d");
  function lift(cv, box) {
    const t0 = performance.now(), up = box.upCanvas || (box.upCanvas = document.createElement("canvas")), g = up.getContext("2d"), w = cv.width, h = cv.height;
    mg.drawImage(cv, 0, 0, 32, 18); const d = mg.getImageData(0, 0, 32, 18), m = NV.mask(box.light = NV.cells(d.data));
    for (let i = 0; i < m.length; i++) { d.data[4 * i] = d.data[4 * i + 1] = d.data[4 * i + 2] = m[i]; d.data[4 * i + 3] = 255; } lg.putImageData(d, 0, 0);
    if (up.width !== w || up.height !== h) { up.width = w; up.height = h; }
    g.globalCompositeOperation = "copy"; g.drawImage(cv, 0, 0); g.globalCompositeOperation = "color-dodge"; g.imageSmoothingQuality = "high"; g.drawImage(lc, 0, 0, w, h);
    took(t0); return up;
  }
  // grote beeld: snapshotMain() heeft het beeld net op een eigen canvas gezet; die wordt ter plekke opgehelderd
  UI.nightFrame = (cv, f) => { if (dim(f)) brighten(cv); };
  // tegenlicht: hierin zoekt ze gezichten; herkennen doet ze in het gewone beeld (cv), want daar komen de opgeslagen gezichten ook uit. null = niet nodig
  UI.nightLook = (cv, f) => f && shade(f) ? lift(cv, f) : null;
  // een los beeld, van de camera van je telefoon (ui/god.js): zelf kijken of er iets op te helderen valt. box bewaart de kopie en hoe licht elk vakje is
  UI.nightPhoto = (cv, box) => { if (nvMode === "off") return null; mg.drawImage(cv, 0, 0, 32, 18); return NV.shaded(NV.cells(mg.getImageData(0, 0, 32, 18).data)) ? lift(cv, box) : null; };
  // kleine feeds: { look: hierin zoeken, real: hierin herkennen }, of niets (dan gaat de video zelf naar de herkenning)
  UI.nightSide = f => {
    if (!st.has(f)) { const px = measure(f); if (px) note(f, px, Date.now()); }      // camera die er net bij is
    if (!(dim(f) || shade(f)) || !f.vid.videoWidth) return null;
    const cv = f.nvCanvas || (f.nvCanvas = document.createElement("canvas")), w = f.vid.videoWidth, h = f.vid.videoHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cv.getContext("2d", { willReadFrequently: true }).drawImage(f.vid, 0, 0, w, h);
    return { look: dim(f) ? brighten(cv) : lift(cv, f), real: cv };
  };
  // welke gevonden gezichten zijn zelf bijna zwart (r.dark)? Daarvan telt niet een los beeld maar het gemiddelde van een paar tellen
  UI.nightFound = (found, f, cv) => { for (const r of found) { const b = r.detection.box; r.dark = NV.lightAt(f.light, { x: b.x / cv.width, y: b.y / cv.height, w: b.width / cv.width, h: b.height / cv.height }) < NV.LIFT.dim; if (r.dark) f.darkAt = Date.now(); } };
  UI.nightSteady = (t, r, poor) => { if (!r.dark) { t.pool = null; return r.descriptor; } if (poor) return r.descriptor; t.pool = NV.pool(t.pool, r.descriptor, Date.now()); return NV.mean(t.pool); };
  const backlit = f => !!f && !isNight(f) && nvMode !== "off" && Date.now() - (f.darkAt || 0) < 2500;

  /* ---------- groene nachtkijker-look ---------- */
  const css = document.createElement("style");
  css.textContent = `
    body.nv #feed > #video, #feed .cam.nv video, #cFeeds .cf.nv video { filter: grayscale(1) brightness(var(--nvb, 1.9)) contrast(1.35) sepia(1) hue-rotate(58deg) saturate(2.2); }
    #nvNoise { position: absolute; inset: -64px; pointer-events: none; display: none; opacity: .16; mix-blend-mode: screen; animation: nvGrain .5s steps(6) infinite; }
    body.nv #nvNoise { display: block; }
    @keyframes nvGrain { 0% { transform: translate(0,0); } 20% { transform: translate(-37px,21px); } 40% { transform: translate(18px,-44px); }
                         60% { transform: translate(-52px,-9px); } 80% { transform: translate(29px,40px); } 100% { transform: translate(-11px,-27px); } }
    #nvTag { display: none; margin-top: 4px; padding: 1px 8px; border: 1px solid var(--green); color: var(--green); background: rgba(0,0,0,.5);
             font-size: 12px; letter-spacing: .2em; text-shadow: 0 0 6px var(--green); }
    body.nv #nvTag, body.bl #nvTag { display: inline-block; }
    .cam .nvb, #cFeeds .nvb { display: none; position: absolute; right: 6px; top: 5px; z-index: 3; font-size: 10px; letter-spacing: .14em;
             color: #000; background: var(--green); padding: 0 5px; }
    .cam.nv .nvb, #cFeeds .cf.nv .nvb { display: block; }
    .cam.nv .why { display: none; }
  `;
  document.head.appendChild(css);
  // ruis: één keer een tegel met willekeurige pixels maken, daarna alleen verschuiven (geen werk per beeld)
  const nc = document.createElement("canvas"); nc.width = nc.height = 128;
  const ng = nc.getContext("2d"), nd = ng.createImageData(128, 128);
  for (let i = 0; i < nd.data.length; i += 4) { const v = Math.random() * 255 | 0; nd.data[i] = v * .55 | 0; nd.data[i + 1] = v; nd.data[i + 2] = v * .45 | 0; nd.data[i + 3] = 255; }
  ng.putImageData(nd, 0, 0);
  const noise = document.createElement("div"); noise.id = "nvNoise";
  noise.style.backgroundImage = `url(${nc.toDataURL()})`;
  $("feed").insertBefore(noise, $("overlay"));
  const tag = document.createElement("span"); tag.id = "nvTag"; tag.textContent = "NIGHT VISION";
  $("camTag").append(document.createElement("br"), tag);

  function badge(el) {
    if (!el || el.querySelector(".nvb")) return;
    const b = document.createElement("span"); b.className = "nvb"; b.textContent = "NIGHT";
    el.appendChild(b);
  }
  // zichtbare beeld: hoe donkerder de camera, hoe meer de weergave opgelicht wordt (alleen CSS, de GPU doet het werk)
  const boost = f => { const s = f && st.get(f); return (s && s.ema != null ? Math.min(6, Math.max(1.3, 95 / Math.max(1, s.ema))) : 1.9).toFixed(2); };
  function look(el, f) {
    const on = isNight(f);
    el.classList.toggle("nv", on);
    if (on) el.style.setProperty("--nvb", boost(f)); else el.style.removeProperty("--nvb");
  }
  function paint() {
    const night = isNight(mainFeed), bl = backlit(mainFeed); document.body.classList.toggle("nv", night); document.body.classList.toggle("bl", bl); if (night || bl) tag.textContent = night ? "NIGHT VISION" : "BACKLIGHT";
    look($("feed"), mainFeed); $("feed").classList.remove("nv");
    for (const f of feeds) { badge(f.el); look(f.el, f); }
    const grid = $("cFeeds");
    if (grid) for (const d of grid.children) { badge(d); look(d, feeds.find(x => x.num === +d.dataset.feed)); }
  }
  setInterval(tick, MEASURE_MS);

  /* ---------- /night ---------- */
  UI.commands["/night"] = async args => {
    const nl = lang === "nl", v = (args[0] || "").toLowerCase();
    const want = { __proto__: null, on: "on", aan: "on", off: "off", uit: "off", auto: "auto" }[v];
    if (v && !want) { print(nl ? "GEBRUIK: /night [on|off|auto]" : "USAGE: /night [on|off|auto]", "warn"); return; }
    if (want) {
      const role = currentRole();
      if (!mayRun(role, "/night")) { print(`ACCESS DENIED // ${role}`, "err"); return; }
      nvMode = want; store.set(KEY, nvMode);
      for (const f of feeds) st.set(f, NV.step(st.get(f), (st.get(f) || {}).ema ?? 128, Date.now(), nvMode));
      paint();
      if (UI.emit) UI.emit("SYSTEM", 0, `NIGHT VISION ${nvMode.toUpperCase()} // ${role}`, { kind: "NIGHT" });
    }
    print(`NIGHT VISION: ${nvMode.toUpperCase()}  (/night on|off|auto)`, "ok");
    for (const f of feeds) {
      const s = st.get(f), pct = s && s.ema != null ? Math.round(s.ema / 2.55) + "%" : "--";
      print(`  ${f.tag.padEnd(18)} ${(isNight(f) ? "NIGHT" : backlit(f) ? "BACKLIGHT" : "DAY").padEnd(9)}  ${nl ? "LICHT" : "LIGHT"} ${pct}`, "sys");
    }
    if (feeds.some(backlit)) print(nl ? "BACKLIGHT: er zit fel licht achter iemand. Ik zoek gezichten in een kopie waarin de donkere plekken zijn opgehelderd; aan het beeld zie je niets."
                                      : "BACKLIGHT: there is bright light behind someone. I look for faces in a copy with the dark parts brightened; the picture itself stays the same.", "sys");
    const avg = ms.length && Date.now() - msAt < 10000 ? ms.reduce((a, b) => a + b, 0) / ms.length : null;
    if (avg != null) print(nl ? `ophelderen kost ${avg.toFixed(1)} ms per beeld` : `brightening costs ${avg.toFixed(1)} ms per frame`, "sys");
    print(nl ? `AUTO: aan onder ${Math.round(NV.CFG.on / 2.55)}% licht, uit boven ${Math.round(NV.CFG.off / 2.55)}%. Een gewone webcam ziet in het pikdonker niets.`
             : `AUTO: on below ${Math.round(NV.CFG.on / 2.55)}% light, off above ${Math.round(NV.CFG.off / 2.55)}%. A normal webcam sees nothing in total darkness.`, "sys");
  };
  UI.nightMode = () => nvMode;
  UI.isNight = isNight; UI.backlit = backlit;
})();
