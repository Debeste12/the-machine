// THE MACHINE // STAPEL FOTO'S (feature 110): gezichten over veel foto's bij elkaar zoeken. Wie ze niet kent krijgt een nummer, zodat dezelfde vreemde herkenbaar blijft.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const SAME = .5, dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
  // faces: [{ photo, id (bekend) of null, name, color, d }]. Onbekenden groeperen: steeds bij de dichtstbijzijnde groep (gemiddelde), nooit twee keer in één foto
  function sort(faces) {
    const known = new Map(), str = [];
    for (const f of faces) {
      if (f.id) { const k = known.get(f.id) || { key: f.id, name: f.name, color: f.color, known: true, photos: new Set(), faces: [] }; k.photos.add(f.photo); k.faces.push(f); known.set(f.id, k); continue; }
      let best = null, bd = SAME; for (const s of str) { if (s.photos.has(f.photo)) continue; const x = dist(s.c, f.d); if (x < bd) { bd = x; best = s; } }
      if (!best) str.push(best = { known: false, photos: new Set(), faces: [], c: Float64Array.from(f.d) }); else best.c = best.c.map((v, i) => (v * best.faces.length + f.d[i]) / (best.faces.length + 1)); best.photos.add(f.photo); best.faces.push(f);
    }
    const by = (a, b) => b.photos.size - a.photos.size; str.sort(by).forEach((s, i) => { s.key = "s" + (i + 1); s.name = `STRANGER ${i + 1}`; }); return [...[...known.values()].sort(by), ...str];
  }
  // foto's waar iedereen uit `keys` samen op staat; niets gekozen = alles; "none" = foto's zonder gezicht
  function filter(n, groups, keys) { const all = Array.from({ length: n }, (_, i) => i); if (keys.includes("none")) return all.filter(i => !groups.some(g => g.photos.has(i))); return all.filter(i => keys.every(k => { const g = groups.find(g => g.key === k); return g && g.photos.has(i); })); }
  C.album = { SAME, dist, sort, filter };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
