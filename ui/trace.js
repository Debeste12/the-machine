// THE MACHINE // SPOOR (feature 65): onbekenden die steeds terugkomen. Rekenwerk: core/trace.js. Staat uit tot /trace on.
// Bewaart per onbekende een gezichtsafdruk en één klein fotootje, alleen in deze browser en hooguit 14 dagen na de laatste keer.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, T = C.trace, N = UI.north, KEY = "machine.trace", K_ON = "machine.traceon";
  let on = store.get(K_ON, false) === true, st = T.sanitize(store.get(KEY, null)), dirty = false;
  const mine = new WeakMap();                                     // subject -> { d, at }: elke afdruk telt één keer
  const sc = document.createElement("canvas");
  function shot(s, f) {
    try {
      const o = (f === mainFeed ? tracks : f.hits || []).find(x => x.subj === s), b = o && (o.box || o.detection && o.detection.box), v = f.vid;
      if (!b || !v.videoWidth) return null;
      const m = b.width * .3, x = Math.max(0, b.x - m), y = Math.max(0, b.y - m), w = Math.min(v.videoWidth - x, b.width + 2 * m), h = Math.min(v.videoHeight - y, b.height + 2 * m);
      sc.width = sc.height = 64; sc.getContext("2d").drawImage(v, x, y, w, h, 0, 0, 64, 64); return sc.toDataURL("image/jpeg", .6);
    } catch { return null; }
  }
  function check(t, cam) {
    const v = T.verdict(t); if (v.step <= (t.told || 0)) return;
    t.told = v.step;
    UI.emit("ANOMALY", v.step + 1, `RECURRING UNKNOWN T${t.nr} // ${v.why}`, { cam, kind: "TRACE" });
    if (v.step === 2) { hudMessage(`RECURRING UNKNOWN // T${t.nr}`, "var(--red)", 4000); print(`RECURRING UNKNOWN T${t.nr} // ${v.why} // /trace ${t.nr}`, "err"); }
  }
  const prev = UI.unknown;
  UI.unknown = (s, f, now) => {
    if (prev) prev(s, f, now);
    if (!on || now - s.born < 3000 || !s.descs || !s.descs.length) return;
    const d = s.descs[s.descs.length - 1], m = mine.get(s);
    if (m && (m.d === d || now - m.at < 2000)) return;
    mine.set(s, { d, at: now });
    const scans = people.map(p => allScans(p)).filter(l => l.length);
    if (T.matches({ d: Array.from(d) }, scans)) return;            // lijkt te veel op iemand met een profiel: geen spoor
    const r = T.see(st, d, f.tag, now); s.trace = r.t.nr;
    if (!r.t.img) r.t.img = shot(s, f);
    if (r.visit && !r.fresh || r.fresh) check(r.t, f.tag);
    dirty = true;
  };
  setInterval(() => { if (dirty) { dirty = false; T.prune(st, Date.now()); store.set(KEY, st); } }, 5000);
  addEventListener("pagehide", () => { if (dirty) store.set(KEY, st); });
  UI.hourly.push(now => { if (T.prune(st, now)) dirty = true; });
  // heeft een spoor inmiddels een profiel gekregen, dan is het spoor niet meer nodig
  setInterval(() => {
    if (!st.list.length) return;
    const scans = people.map(p => allScans(p)).filter(l => l.length), n = st.list.length;
    st.list = st.list.filter(t => !T.matches(t, scans)); if (st.list.length !== n) dirty = true;
  }, 30000);
  const line = t => { const v = T.verdict(t), l = T.last(t); return `  T${String(t.nr).padEnd(4)} ${["PASSER-BY", "RETURNS", "PATTERN"][v.step].padEnd(10)} ${v.why} // LAST ${N.day(l.e)} ${N.hm(l.e)}`; };
  UI.commands["/trace"] = async args => {
    const a = (args[0] || "").toLowerCase(), nr = +a.replace(/^[t#]/, ""), r = currentRole();
    if (["on", "aan", "off", "uit", "clear", "wis"].includes(a)) {
      if (r !== "ADMIN" && r !== "TEMP ADMIN") { print("ONLY ADMIN CAN CHANGE THIS", "err"); return; }
      if (a === "clear" || a === "wis") { st = T.empty(); store.del(KEY); print("ALL TRACES ERASED", "ok"); }
      else { on = a === "on" || a === "aan"; store.set(K_ON, on); print(on ? "TRACE ON // UNKNOWN FACES ARE REMEMBERED FOR 14 DAYS, ONLY ON THIS PC   (/trace off, /trace clear)" : "TRACE OFF // EXISTING TRACES STAY UNTIL /trace clear", "ok"); }
      return;
    }
    const t = nr && st.list.find(x => x.nr === nr);
    if (t) { print(line(t).trim(), "ok"); if (t.img) N.photos([t.img]); for (const v of t.visits.slice(-12).reverse()) print(`  ${N.day(v.s).padEnd(6)} ${N.hm(v.s)}-${N.hm(v.e)}  ${N.cam(v.cam)}`, "machine"); return; }
    if (nr) { print("NO SUCH TRACE", "err"); return; }
    const l = st.list.slice().sort((x, y) => T.verdict(y).score - T.verdict(x).score);
    print(`TRACE ${on ? "ON" : "OFF"} // ${l.length} UNKNOWN FACE${l.length === 1 ? "" : "S"}   (/trace on | off | clear | <nr>)`, "ok");
    l.slice(0, 10).forEach(t => print(line(t), T.verdict(t).step === 2 ? "err" : T.verdict(t).step ? "warn" : "machine"));
  };
  UI.trace = { state: () => st, on: v => { on = v; }, set: x => { st = x; } };
})();
