// THE MACHINE // VIDEOBERICHT (feature 127): voor wie is een filmpje, hoe lang blijft het liggen, en wat blijft er over als het bekeken is.
// st: { seq, list: [{ nr, id, to, toName, from, fromName, at, sec, key, iv, mime, state: "wait" | "seen", seenAt }] }. Het filmpje zelf staat versleuteld in IndexedDB; de sleutel staat hier.
// Bekeken = sleutel weg, dan is het filmpje nergens meer te openen. Alleen het feit blijft 30 dagen staan.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {}, DAY = 86400000, KEEP = 30 * DAY, MAX = 20, SECS = 60, S = () => crypto.subtle, b = x => C.crypt.b64(x), u = x => C.crypt.unb64(x);
  const open = st => st.list.filter(x => x.state === "wait");
  function add(st, d) { if (open(st).length >= MAX) return { err: `${MAX} VIDEO MESSAGES ARE WAITING ALREADY` }; const x = { nr: ++st.seq, state: "wait", ...d }; st.list.push(x); return { x }; }
  // de oudste eerst; wie net op LATER drukte wordt even met rust gelaten
  const next = (st, pid, now) => open(st).filter(x => x.to === pid && !(x.later > now)).sort((a, c) => a.at - c.at)[0] || null;
  function seen(st, id, now) { const x = st.list.find(x => x.id === id); if (!x || x.state !== "wait") return false; x.state = "seen"; x.seenAt = now; delete x.key; delete x.iv; delete x.later; return true; }
  const prune = (st, now) => { const n = st.list.length; st.list = st.list.filter(x => now - (x.seenAt || x.at) < KEEP && (x.state === "seen" || x.key && x.iv)); return n - st.list.length; };
  // wie mag wat zien: je eigen berichten, en de ADMIN alles behalve wat voor een ander klaarligt van een ander
  const mine = (st, pid, admin) => st.list.filter(x => admin || x.from === pid);
  async function lock(buf) { const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12)), k = await S().importKey("raw", raw, "AES-GCM", false, ["encrypt"]); return { key: b(raw), iv: b(iv), data: await S().encrypt({ name: "AES-GCM", iv }, k, buf) }; }
  async function unlock(x, data) { try { return await S().decrypt({ name: "AES-GCM", iv: u(x.iv) }, await S().importKey("raw", u(x.key), "AES-GCM", false, ["decrypt"]), data); } catch { return null; } }
  C.video = { MAX, SECS, KEEP, open, add, next, seen, prune, mine, lock, unlock };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
