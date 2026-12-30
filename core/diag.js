// THE MACHINE // ZELFTEST (feature 66): hoe goed herkent The Machine iedereen eigenlijk?
// - Laat-één-weg-proef: elke opgeslagen scan wordt even weggehaald en opnieuw herkend met de rest, met dezelfde regels als live.
// - Paren die op elkaar lijken komen eruit als "te verwarren".
// - Camera's krijgen een cijfer uit wat er echt gemeten is: licht, scherpte, grootte van de gezichten, zekerheid en snelheid.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
  const near = (list, d, k) => { const x = list.map(y => dist(y, d)).sort((a, b) => a - b).slice(0, k); return x.length ? x.reduce((s, v) => s + v, 0) / x.length : Infinity; };
  const letter = s => s >= 90 ? "A" : s >= 75 ? "B" : s >= 60 ? "C" : s >= 40 ? "D" : "F";

  // people: [{ id, name, scans: [128 getallen], limit }], o: { k, margin }
  function recognition(people, o) {
    const K = o && o.k || 2, M = o && o.margin || .04, rows = [], mix = {};
    for (const p of people) {
      const r = { id: p.id, name: p.name, scans: p.scans.length, ok: 0, wrong: 0, lost: 0, own: 0, gap: Infinity };
      p.scans.forEach((d, i) => {
        const own = near(p.scans.filter((_, j) => j !== i), d, K);
        let best = Infinity, who = null;
        for (const q of people) if (q !== p && q.scans.length) { const x = near(q.scans, d, K); if (x < best) { best = x; who = q; } }
        if (own < Infinity) r.own += own;
        r.gap = Math.min(r.gap, best - own);
        if (own < p.limit && best - own >= M) r.ok++;
        else if (who && best < who.limit && own - best >= M) { r.wrong++; const k = [p.id, who.id].sort().join("|"); mix[k] = (mix[k] || 0) + 1; }
        else r.lost++;                                            // niet zeker genoeg: blijft onbekend
      });
      r.testable = p.scans.length >= 2;
      r.own = p.scans.length > 1 ? r.own / p.scans.length : null;
      r.score = r.testable ? Math.round(100 * r.ok / r.scans * Math.min(1, .7 + r.scans / 20)) : 0;
      r.grade = r.testable ? letter(r.score) : "?";
      r.tip = !r.testable ? "TOO FEW SCANS // /train" : r.wrong ? "MIXED UP WITH SOMEONE ELSE // /rescan" : r.lost > r.scans * .2 ? "SCANS DIFFER A LOT // /train IN YOUR USUAL LIGHT" : r.scans < 6 ? "MORE SCANS HELP // /train" : "";
      rows.push(r);
    }
    // paren: kleinste afstand tussen de scans van twee mensen
    const pairs = [];
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      const a = people[i], b = people[j]; let m = Infinity;
      for (const x of a.scans) for (const y of b.scans) m = Math.min(m, dist(x, y));
      if (m < Math.max(a.limit, b.limit) + .08) pairs.push({ a: a.id, b: b.id, d: m, mixed: mix[[a.id, b.id].sort().join("|")] || 0 });
    }
    pairs.sort((x, y) => x.d - y.d);
    const t = rows.filter(r => r.testable), n = t.reduce((s, r) => s + r.scans, 0);
    return { rows: rows.sort((a, b) => a.score - b.score), pairs, tested: n, accuracy: n ? t.reduce((s, r) => s + r.ok, 0) / n : null, wrong: n ? t.reduce((s, r) => s + r.wrong, 0) / n : null };
  }
  // m: { luma 0-255, contrast 0-.., sharp, w, h, facePx, score, fps } ; wat niet gemeten is (null) telt niet mee
  function camera(m) {
    const parts = [], tips = [], add = (name, v, lo, hi, w, tip) => { if (v == null) return; const s = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); parts.push({ name, s, w }); if (s < .5 && tip) tips.push(tip); };
    if (m.luma != null) { const l = m.luma; parts.push({ name: "LIGHT", w: 3, s: l < 90 ? Math.max(0, (l - 15) / 75) : l > 190 ? Math.max(0, (250 - l) / 60) : 1 }); if (l < 55) tips.push("TOO DARK // ADD LIGHT OR /night auto"); else if (l > 220) tips.push("TOO BRIGHT // TURN AWAY FROM THE WINDOW"); }
    add("CONTRAST", m.contrast, 8, 40, 1, "FLAT IMAGE // CLEAN THE LENS");
    add("SHARPNESS", m.sharp, 1.5, 7, 2, "BLURRY // CLEAN OR REFOCUS THE LENS");
    add("RESOLUTION", m.h, 200, 480, 1, "LOW RESOLUTION");
    add("FACE SIZE", m.facePx, 40, 110, 2, "FACES ARE SMALL // MOVE THE CAMERA CLOSER");
    add("CERTAINTY", m.score, .5, .9, 2, "DETECTION IS UNSURE // CHECK ANGLE AND LIGHT");
    add("SPEED", m.fps, .3, 4, 1, "SLOW SCANNING // /performance lite");
    const W = parts.reduce((s, p) => s + p.w, 0), score = W ? Math.round(100 * parts.reduce((s, p) => s + p.s * p.w, 0) / W) : 0;
    return { score, grade: W ? letter(score) : "?", parts, tips };
  }
  // RGBA -> licht, contrast en scherpte
  function frame(px, w, h) {
    const n = w * h, y = new Float32Array(n); let s = 0, s2 = 0, e = 0;
    for (let i = 0; i < n; i++) { const v = .299 * px[i * 4] + .587 * px[i * 4 + 1] + .114 * px[i * 4 + 2]; y[i] = v; s += v; s2 += v * v; }
    for (let r = 1; r < h - 1; r++) for (let c = 1; c < w - 1; c++) { const i = r * w + c; e += Math.abs(4 * y[i] - y[i - 1] - y[i + 1] - y[i - w] - y[i + w]); }
    const mean = s / n;
    return { luma: mean, contrast: Math.sqrt(Math.max(0, s2 / n - mean * mean)), sharp: e / Math.max(1, (w - 2) * (h - 2)) };
  }
  // AUTO-prestatiestand: is deze pc echt traag, of had hij het even druk? Eén haperend beeld telt niet mee (middelste waarde, geen gemiddelde).
  // Gaat het daarna weer vlot, dan terug naar FULL. Elke keer dat dat toch te vroeg blijkt, wacht ze vier keer zo lang.
  function pace(o) {
    const { slow, fast, warm, size } = Object.assign({ slow: 200, fast: 120, warm: 10, size: 20 }, o); let lite = false, seen = 0, list = [], good = 0, need = 2;
    return {
      reset(on) { lite = !!on; seen = 0; list = []; good = 0; },
      // -> "LITE" of "FULL" als ze moet wisselen, met ms = de middelste tijd; anders null
      push(ms) {
        if (++seen <= warm) return null;                          // eerste beelden: de videokaart is nog aan het voorbereiden
        list.push(ms); if (list.length < size) return null;
        const mid = list.sort((a, b) => a - b)[size >> 1]; list = [];
        if (!lite) { if (mid <= slow) return null; lite = true; good = 0; return { to: "LITE", ms: mid }; }
        good = mid <= fast ? good + 1 : 0; if (good < need) return null;
        lite = false; seen = 0; need *= 4; return { to: "FULL", ms: mid };
      },
    };
  }
  C.diag = { dist, letter, recognition, camera, frame, pace };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
