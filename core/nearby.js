// THE MACHINE // OPENBARE CAMERA'S IN DE BUURT (feature 131): zoekresultaten lezen, kiezen, en tellen hoe druk het is. Geen DOM, geen netwerk.
// - Alleen camera's die iemand zelf openbaar heeft gemaakt (Windy, OpenStreetMap of een link van jou). Een los IP-adres, een rare poort of een wachtwoord in de link
//   is bijna altijd een slecht beveiligde camera van een ander: die weigert ze.
// - Geen gezichten: alleen aantallen mensen en voertuigen.
// camera: { id, src: "windy" | "osm" | "own", name, place, lat, lon, km, img: adres van het beeld of null, page: webpagina of null, at: tijd van het beeld }
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const U = C.util, AUTO = 3, MAX = 6, MOVED = 5, NEAR = 100, KM = 25, FAR = 250, IMG = /\.(jpe?g|png|webp)$/i;
  const num = x => typeof x === "number" && isFinite(x) ? x : typeof x === "string" && x.trim() && isFinite(+x) ? +x : null, txt = (s, n = 60) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  // afstand in km
  function dist(a, b) { const r = Math.PI / 180, s = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))); }
  // zo gaat je plek de deur uit: op twee cijfers, dat is ongeveer een kilometer
  const rough = p => ({ lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100 }), place = p => p && num(p.lat) !== null && num(p.lon) !== null && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
  // een adres dat ze mag openen, of null
  function safe(u) {
    let x; try { x = new URL(String(u || "").trim()); } catch { return null; } const h = x.hostname.toLowerCase().replace(/\.$/, "");
    if (x.protocol !== "https:" || x.username || x.password || x.port || h.startsWith("[") || /^[\d.]+$/.test(h) || !h.includes(".") || /\.(local|localhost|internal|lan|home|arpa|test|invalid|onion)$/.test(h)) return null; return x.href.length > 900 ? null : x.href;
  }
  const image = u => { const s = safe(u); return s && IMG.test(new URL(s).pathname) ? s : null; };

  // de speler van Windy: alleen een adres van windy.com zelf
  const player = x => { const s = safe(x && typeof x === "object" ? x.embed : x); return s && /(^|\.)windy\.com$/.test(new URL(s).hostname) ? s : null; };

  /* ---------- zoekresultaten ---------- */
  function windy(j, me) {
    return (j && Array.isArray(j.webcams) ? j.webcams : []).map(w => {
      const l = w && w.location || {}, p = { lat: num(l.latitude), lon: num(l.longitude) }, id = num(w && w.webcamId), cur = w && w.images && w.images.current || {}, img = safe(cur.preview || cur.thumbnail); if (id === null || w.status && w.status !== "active") return null;
      return { id: "w" + id, src: "windy", name: txt(w.title) || "WEBCAM " + id, place: txt(l.city || l.region, 40), lat: p.lat, lon: p.lon, km: me && place(p) ? dist(me, p) : null, img, page: safe(w.urls && w.urls.detail) || `https://www.windy.com/webcams/${id}`, at: Date.parse(w.lastUpdatedOn) || null, play: player(w.player && (w.player.live || w.player.day)) };
    }).filter(Boolean);
  }
  function osm(j, me) {
    const seen = new Set(); return (j && Array.isArray(j.elements) ? j.elements : []).map(e => {
      const t = e && e.tags || {}, p = { lat: num(e.lat ?? (e.center && e.center.lat)), lon: num(e.lon ?? (e.center && e.center.lon)) }, u = safe(String(t["contact:webcam"] || t["url:webcam"] || "").split(";")[0]); if (!u || !place(p) || seen.has(u)) return null; seen.add(u);
      return { id: "o" + (e.type || "n")[0] + e.id, src: "osm", name: txt(t.name || t.operator || t.description) || new URL(u).hostname.replace(/^www\./, ""), place: txt(t["addr:city"], 40), lat: p.lat, lon: p.lon, km: me ? dist(me, p) : null, img: image(u), page: u, at: null };
    }).filter(Boolean);
  }
  const query = (p, km) => { const a = `(around:${Math.round(km * 1000)},${p.lat},${p.lon})`; return `[out:json][timeout:20];(nwr["contact:webcam"]${a};nwr["url:webcam"]${a};);out center 1500;`; };
  // dichtbij eerst; wat ze echt kan laten zien gaat voor een losse webpagina
  function merge(...l) { const by = new Map(); for (const c of l.flat()) if (c && !by.has(c.id)) by.set(c.id, c); return [...by.values()].sort((a, b) => !a.img - !b.img || (a.km ?? 1e9) - (b.km ?? 1e9)); }
  // nieuwe plek: wat je zelf koos en nog in de buurt is blijft staan, en zijn er dan geen, dan pakt ze zelf de dichtstbijzijnde drie
  function choose(old, found, me, lim = NEAR) { const keep = old.filter(c => c.src === "own" || !me || !place(c) || dist(me, c) <= lim); return keep.some(c => c.src !== "own") ? keep : [...keep, ...found.filter(c => c.img).slice(0, AUTO)].slice(0, MAX); }
  // zelf gekozen afstand: hele kilometers van 1 tot en met 250 (verder zoekt Windy niet); anders null
  const range = s => { const m = /^(\d{1,4})(?:[.,]\d+)?\s*(?:km)?$/i.exec(String(s == null ? "" : s).trim()), n = m ? +m[1] : 0; return n >= 1 && n <= FAR ? n : null; };
  // andere afstand: wat erbuiten valt gaat weg, en met de dichtstbijzijnde vult ze weer aan tot drie
  function reach(old, found, me, km) { const keep = old.filter(c => c.src === "own" || place(c) && dist(me, c) <= km), n = AUTO - keep.filter(c => c.src !== "own").length; return [...keep, ...found.filter(c => c.img && !keep.some(k => k.id === c.id) && (c.km == null || c.km <= km)).slice(0, Math.max(0, n))].slice(0, MAX); }
  const moved = (a, b) => !place(a) || !place(b) || dist(a, b) > MOVED;

  /* ---------- tellen ---------- */
  const KINDS = { 0: "p", 1: "b", 2: "v", 3: "v", 5: "v", 7: "v" };              // COCO: persoon, fiets, auto, motor, bus, vrachtwagen
  // out: uitkomst van YOLOX, grid: rasterpunten, r: verkleining -> [{ k, x, y, w, h, s }] in beeldpunten van de foto
  function boxes(out, grid, r, W, H) {
    const l = []; for (let i = 0; i < out.length / 85; i++) { const o = i * 85, ob = out[o + 4]; if (ob < .3) continue; let k = null, s = 0; for (const c in KINDS) { const v = ob * out[o + 5 + +c]; if (v > s) { s = v; k = KINDS[c]; } } if (s < .4) continue; const st = grid[i * 3 + 2], w = Math.exp(out[o + 2]) * st / r, h = Math.exp(out[o + 3]) * st / r; l.push({ k, s, x: (out[o] + grid[i * 3]) * st / r - w / 2, y: (out[o + 1] + grid[i * 3 + 1]) * st / r - h / 2, w, h }); }
    l.sort((a, b) => b.s - a.s); const over = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w <= 0 || h <= 0 ? 0 : w * h / (a.w * a.h + b.w * b.h - w * h); };
    const out2 = []; for (const d of l) if (out2.every(k => over(k, d) < .45)) out2.push(d); return out2.map(d => { const x = Math.max(0, d.x), y = Math.max(0, d.y); return { ...d, x, y, w: Math.min(W, d.x + d.w) - x, h: Math.min(H, d.y + d.h) - y }; });
  }
  const count = l => ({ p: l.filter(d => d.k === "p").length, v: l.filter(d => d.k === "v").length, b: l.filter(d => d.k === "b").length });
  const says = c => { const w = [[c.p, "PERSON", "PEOPLE"], [c.b, "BICYCLE", "BICYCLES"], [c.v, "VEHICLE", "VEHICLES"]].filter(x => x[0]).map(x => `${x[0]} ${x[1 + (x[0] > 1)]}`); return w.join(", ") || "NOBODY TO SEE"; };
  // st: { h: { uur: { n, sum, days: [dag] } } }. Veel drukker dan anders rond dit uur? Pas na drie verschillende dagen
  function busy(st, c, now) {
    const H = st.h = st.h || {}, d = new Date(now), h = d.getHours(), day = U.dayKey(now), all = [H[(h + 23) % 24], H[h], H[(h + 1) % 24]].filter(Boolean), n = all.reduce((a, x) => a + x.n, 0), days = new Set(all.flatMap(x => x.days).filter(x => x !== day)), avg = n ? all.reduce((a, x) => a + x.sum, 0) / n : 0, hit = days.size >= 3 && c.p >= Math.max(6, avg * 3);
    const b = H[h] = H[h] || { n: 0, sum: 0, days: [] }; b.n++; b.sum += c.p; if (b.n > 200) { b.n /= 2; b.sum /= 2; } if (!b.days.includes(day)) { b.days.push(day); if (b.days.length > 7) b.days.shift(); } return hit ? { avg } : null;
  }
  const ago = (t, now) => { if (!t) return ""; const m = Math.max(0, Math.round((now - t) / U.MIN)); return m < 1 ? "JUST NOW" : m < 60 ? `${m} MIN AGO` : m < 2880 ? `${Math.round(m / 60)} H AGO` : `${Math.round(m / 1440)} DAYS AGO`; };
  // naam als camera, net als je eigen camera's: CAM_03_DOMPLEIN
  const tag = (n, name) => `CAM_${U.pad2(n)}_${txt(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+/, "").slice(0, 14).replace(/_+$/, "") || "PUBLIC"}`;
  C.nearby = { AUTO, tag, MAX, MOVED, KM, FAR, range, reach, dist, rough, place, safe, image, windy, osm, query, merge, choose, moved, boxes, count, says, busy, ago, txt };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
