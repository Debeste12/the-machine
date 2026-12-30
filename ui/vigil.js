// THE MACHINE // WACHTSTAND (feature 130): /vigil on. Is er een minuut niemand, dan gaat het scherm op zwart en kijkt ze rustiger. Rekenwerk: core/vigil.js.
// - Ze houdt de laptop zelf wakker (Wake Lock van de browser, geen Windows-instellingen). Op de accu onder 15% laat ze hem los.
// - Beweegt er iets, dan kijkt ze meteen op volle snelheid. Is er iemand, dan gaat het scherm aan; met /vigil dark pas als jij het bent.
// - Kom je terug, dan vertelt ze wie er was, en ook eerlijk wanneer ze zelf niet keek.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, U = C.util, V = C.vigil, R = C.recall, N = UI.north, KEY = "machine.vigil";
  if (simActive || decoyActive) return;
  let cfg = store.get(KEY, null); if (!cfg || typeof cfg !== "object") cfg = { on: false, dark: false, w: null, r: null, beat: 0 };
  const save = () => store.set(KEY, cfg), people1 = ids => ids.map(personById).filter(Boolean);
  let st = V.fresh(Date.now()), touch = Date.now(), last = 0, el = null, lock = null, asking = false, bat = null, why = "", lowTold = false, saved = 0;

  /* ---------- laptop wakker houden ---------- */
  const power = () => V.power(bat && { charging: bat.charging, level: bat.level });
  async function keep() {
    const want = cfg.on && mode !== "STANDBY" && !document.hidden && power();
    if (!want) { if (lock) { const l = lock; lock = null; l.release().catch(() => {}); } why = !cfg.on ? "" : !power() ? "BATTERY LOW" : document.hidden ? "MY WINDOW IS NOT VISIBLE" : mode === "STANDBY" ? "STANDBY" : ""; }
    else if (!lock && !asking) {
      asking = true; try { if (!navigator.wakeLock) throw new Error("x"); const l = await navigator.wakeLock.request("screen"); lock = l; why = ""; l.addEventListener("release", () => { if (lock === l) lock = null; }); } catch { why = navigator.wakeLock ? "THE BROWSER REFUSED" : "THIS BROWSER CANNOT DO THAT"; } finally { asking = false; }
    }
    if (cfg.on && !power() && !lowTold) { lowTold = true; UI.emit("SYSTEM", 1, `VIGIL // BATTERY ${Math.round(bat.level * 100)}% // I LET THE LAPTOP SLEEP`); } if (power()) lowTold = false;
  }
  if (navigator.getBattery) navigator.getBattery().then(b => { bat = b; b.onchargingchange = b.onlevelchange = keep; keep(); }).catch(() => {});
  document.addEventListener("visibilitychange", keep);

  /* ---------- zwart scherm ---------- */
  let mx = null, moved = 0;
  function paint() {
    const on = V.black(st);
    if (on && !el) { el = document.createElement("div"); el.id = "vigilBox"; el.innerHTML = "<i>VIGIL</i>"; document.body.appendChild(el); drift(); mx = null; if (document.activeElement) document.activeElement.blur(); }
    else if (!on && el) { el.remove(); el = null; if (terminalReady && !N.open) $("in").focus(); }
    document.body.classList.toggle("vigil", on);                              // wat onder het zwart zit hoeft ook niet te knipperen
    if (el) el.classList.toggle("dark", !!cfg.dark);
  }
  // het vage woordje schuift elke minuut op, zodat het nergens inbrandt
  function drift() { if (el) { el.firstChild.style.left = 5 + Math.random() * 80 + "%"; el.firstChild.style.top = 5 + Math.random() * 85 + "%"; } }
  setInterval(drift, 60000);
  const input = () => { touch = Date.now(); if (el && touch > st.slept) { V.step(st, { n: 0, touch, dark: cfg.dark }, touch); paint(); } };
  // de toets of klik die haar wekt doet verder niets
  for (const t of ["keydown", "pointerdown", "wheel", "touchstart"]) addEventListener(t, e => { const was = !!el; input(); if (was) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
  addEventListener("pointermove", e => { if (!el) { touch = Date.now(); return; } if (!mx || Date.now() - mx[2] > 1000) { mx = [e.clientX, e.clientY, Date.now()]; return; } if (Math.hypot(e.clientX - mx[0], e.clientY - mx[1]) > 12) input(); }, true);

  /* ---------- kijken ---------- */
  const cv = document.createElement("canvas"); cv.width = R.W; cv.height = R.H; const gx = cv.getContext("2d", { willReadFrequently: true }), old = new Map();
  function motion() {
    let m = false, top = 0; for (const f of feeds) { const v = f.vid; if (!v || v.readyState < 2 || !v.videoWidth) continue; try { gx.drawImage(v, 0, 0, R.W, R.H); const d = gx.getImageData(0, 0, R.W, R.H).data, px = new Uint8Array(R.W * R.H); for (let i = 0; i < px.length; i++) px[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; top = Math.max(top, px.reduce((a, b) => a + b, 0) / px.length); const p = old.get(f); if (p) { const x = R.diff(p, px); if (x.part >= V.PART || x.light > 25) m = true; } old.set(f, px); } catch {} }
    for (const f of old.keys()) if (!feeds.includes(f)) old.delete(f); if (cfg.w) { cfg.w.k = (cfg.w.k || 0) + 1; if (top < 14) cfg.w.d = (cfg.w.d || 0) + 1; } return m;
  }
  // wie is er nu, per camera. null = nog bezig met herkennen
  function view() {
    const out = []; let n = 0, admin = false;
    for (const f of feeds) {
      const main = f === mainFeed; if (!main && !(f.hitsAt && Date.now() - f.hitsAt < 5000)) continue; const l = main ? faces.filter(x => !x.ghost && x.detection) : f.hits || [];
      const b = main ? bodies.filter(b => performance.now() - b.seen < 1500).length : 0, me = l.some(x => x.type === "ADMIN"), rest = l.filter(x => x.type !== "ADMIN"); n += Math.max(l.length, b); if (me) admin = f;
      if (!l.some(x => x.pending)) out.push({ cam: camKey(f.tag), n: Math.max(rest.length, b - (me ? 1 : 0)), who: [...new Set(rest.map(x => x.person && x.person.id).filter(Boolean))] });
    }
    return { n, admin, out };
  }
  const hold = () => mode === "STANDBY" || document.hidden || !terminalReady || busy || !!pendingSecret || !!N.open || !feeds.length || UI.cover && UI.cover.up() || UI.focus && UI.focus.busy() || !people.some(p => p.type === "ADMIN");
  let lastTick = Date.now(), slow = 0, dark = 0;
  function tick() {
    const now = Date.now(); if (cfg.w && V.gap(cfg.w, lastTick, now)) save(); lastTick = now; if (!cfg.on) return;
    // camera weg: dan keek ze niet, en dat zegt ze straks ook (149)
    if (!feeds.length) dark = dark || now; else if (dark) { if (cfg.w && now - dark > 5000) { cfg.w.out.push({ s: dark, e: now, cam: 1 }); save(); } dark = 0; }
    // wakker: om de twee tellen is genoeg om te weten of er iets beweegt
    if (st.s === "AWAKE" && ++slow % 4) return; const v = view(), was = st.s, s = V.step(st, { n: v.n, admin: !!v.admin, moved: motion(), touch, hold: hold(), dark: cfg.dark }, now);
    if (s !== was) { if (s === "DOZE" && was === "AWAKE") begin(now); if (s === "DARK") UI.emit("SYSTEM", 0, "VIGIL // SOMEONE IS HERE // SCREEN STAYS DARK"); paint(); }
    if (cfg.w) { for (const o of v.out) { const x = V.note(cfg.w, o, now); if (x && !x.p && now - x.s >= 1000) { x.p = 1; if (UI.recall) UI.recall.snap(o.cam, x.s); } } if (s === "AWAKE" && v.admin) end(camKey(v.admin.tag), now); else if (now - saved > 60000) { saved = now; cfg.beat = now; save(); } }
  }
  function begin(now) { if (!cfg.w) cfg.w = { from: now, seen: [], out: [] }; cfg.beat = saved = now; save(); closeConsole(); closeDossier(); }
  function end(cam, now) { const r = V.finish(cfg.w, cam, now); cfg.w = null; if (V.worth(r)) cfg.r = r; save(); }
  setInterval(tick, 500); setInterval(keep, 10000);

  /* ---------- wat er gebeurde ---------- */
  const when = t => (U.dayKey(t) === U.dayKey(Date.now()) ? "" : N.day(t) + " ") + N.hm(t);
  function tell(r) {
    // wie intussen vergeten is, staat er niet meer bij
    const l = r.seen.filter(v => !v.who.length || people1(v.who).length), name = v => people1(v.who).map(pName).join(" + ") || (v.n > 1 ? `${v.n} UNKNOWN PEOPLE` : "UNKNOWN");
    print(`I KEPT WATCH // ${when(r.from)} - ${when(r.to)} // ${l.length ? `${l.length}X SOMEONE WAS HERE` : "NOBODY CAME BY"}`, l.length ? "warn" : "ok");
    for (const v of l.slice(-10)) print(`  ${when(v.s)} // ${N.cam(v.cam)} // ${name(v)} // ${V.dur(v.e - v.s)}`, "machine"); if (l.length > 10) print(`  AND ${l.length - 10} MORE BEFORE THAT`, "machine");
    for (const o of r.out.slice(-5)) print(`  NOT WATCHING ${when(o.s)} - ${when(o.e)} // ${o.cam ? "MY CAMERA WAS OFFLINE" : "THE LAPTOP SLEPT OR I WAS CLOSED"}`, "warn");
    if (r.blind) print("  IT WAS TOO DARK TO SEE MUCH // LEAVE A SMALL LIGHT ON NEXT TIME", "warn");
    if (l.length && UI.recall) UI.recall.during(l.map(v => [v.s - 5000, v.e + 5000, v.cam]));
  }
  setInterval(() => { if (!cfg.r || V.black(st) || !terminalReady || busy || pendingSecret || N.open || HOOK("covertOn") || !N.adminAlone() || UI.today && UI.today.due()) return; const r = cfg.r; cfg.r = null; save(); tell(r); }, 1500);

  function status() {
    print(cfg.on ? `VIGIL ON // ${cfg.dark ? "SCREEN STAYS DARK FOR EVERYONE BUT YOU" : "SCREEN COMES ON WHEN SOMEONE IS THERE"}` : "VIGIL OFF // /vigil on = BLACK SCREEN AND CALM WHEN NOBODY IS HERE", cfg.on ? "ok" : "sys"); if (!cfg.on) return;
    print(lock ? "  I KEEP THE LAPTOP AWAKE // LEAVE THE LID OPEN AND MY WINDOW VISIBLE" : `  I CANNOT KEEP THE LAPTOP AWAKE${why ? ` // ${why}` : ""}`, lock ? "machine" : "warn"); if (bat && !bat.charging) print(`  ON BATTERY // ${Math.round(bat.level * 100)}% // BELOW 15% I LET IT SLEEP`, "warn");
  }
  UI.commands["/vigil"] = async args => {
    const a = (args[0] || "").toLowerCase(), on = /^(on|aan)$/.test(a), off = /^(off|uit)$/.test(a), now = /^(now|nu)$/.test(a), dark = /^(dark|donker)$/.test(a), light = /^(light|licht)$/.test(a);
    if (a && !(on || off || now || dark || light)) { print("Usage: /vigil on|off|now|dark|light", "warn"); return; }
    if (off) { cfg.on = false; cfg.w = null; save(); st = V.fresh(Date.now()); paint(); await keep(); return status(); }
    if (on || now || dark || light) { if (dark || light) cfg.dark = dark; if (!cfg.on) st = V.fresh(Date.now()); cfg.on = true; save(); await keep(); }
    status(); if (now) setTimeout(() => { if (!cfg.on || hold()) return; const t = Date.now(); V.sleep(st, view().n, t, V.LEAVE); begin(t); paint(); }, 1500);
  };
  UI.calm = () => cfg.on && V.calm(st);
  // was ze aan het waken toen de pagina dichtging, dan hoort die tijd bij "ik keek niet"
  if (cfg.on && cfg.w) { V.gap(cfg.w, cfg.beat, Date.now()); save(); } keep();
  UI.vigil = { take: () => { const r = cfg.r || null; cfg.r = null; save(); return r; }, tell, state: () => st, cfg: () => cfg, locked: () => !!lock, quiet: () => { touch = st.at = st.seen = Date.now() - V.QUIET - 1000; }, tick, back: ms => { lastTick -= ms; } };
})();
