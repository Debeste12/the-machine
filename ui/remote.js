// THE MACHINE // AFSTANDSBEDIENING (feature 118): de telefoonpagina (zie /cams) heeft ook knoppen. Eerst keurt de ADMIN de telefoon hier goed met de code die erop
// staat: /remote allow 4821. Alles loopt over de versleutelde verbinding die er al is voor de camera; elke actie komt in het logboek. Rekenwerk: core/remote.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, R = C.remote, N = UI.north, KEY = "machine.remote", links = new Set();
  let db = store.get(KEY, null); if (!db || !Array.isArray(db.list)) db = { list: [] }; const save = () => store.set(KEY, db), send = (l, m) => { try { if (l.chan.readyState === "open") l.chan.send(JSON.stringify({ rc: m })); } catch {} };
  if (decoyActive) return;                                          // de nep-Machine weet van niets
  function status() { const l = [...UI.presentIds()].map(id => personById(id)).filter(Boolean).map(pName), un = feeds.reduce((n, f) => n + (f === mainFeed ? faces.filter(x => !x.ghost) : f.hits || []).filter(x => !x.person).length, 0); return { who: l, unknown: un, mode, desk: adminOnDesk(), cover: !!(UI.cover && UI.cover.up()), t: Date.now() }; }
  // hele bureaubeeld, klein genoeg voor het berichtenkanaal
  function photo() { const f = deskFeed(), v = f && f.vid; if (!v || !v.videoWidth) return null; const c = document.createElement("canvas"); c.width = 480; c.height = Math.round(480 * v.videoHeight / v.videoWidth); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); for (const q of [.6, .4, .2]) { const s = c.toDataURL("image/jpeg", q); if (s.length < 60000) return s; } return null; }
  function answer(text) {
    const q = C.where.ask(text); if (q) { if (q.no) return { text: "THAT IS TOO SMALL FOR ME TO SEE" }; const p = C.where.last(UI.where.state(), q.c)[0]; return p ? { text: `${C.where.name(q.c)} // ${N.day(p.t)} ${N.hm(p.t)} // ${N.cam(p.cam)}`, img: p.img } : { text: "NOT SEEN YET" }; }
    const r = UI.answer.reply(text, "ADMIN"); return { text: r ? r.text : "I CAN ANSWER THINGS LIKE: WHO WAS HERE TODAY? WHERE IS MY PHONE?" };
  }
  function act(l, m) {
    const log = t => UI.emit("ACCESS", 1, `REMOTE ${l.dev.name} // ${t}`, { kind: "REMOTE" });
    if (m.do === "status") send(l, { st: status() }); else if (m.do === "look") { const img = photo(); log("LOOKED AT THE DESK CAMERA"); send(l, img ? { img } : { text: "NO PICTURE" }); } else if (m.do === "ask") { log("ASKED A QUESTION"); send(l, answer(m.text)); }
    else if (m.do === "say") { log("SENT A MESSAGE"); print(`${l.dev.name} (PHONE) // ${m.text}`, "warn"); UI.card.push({ title: `MESSAGE FROM ${l.dev.name}`, name: m.text, ms: 60000 }); send(l, { text: "IT IS ON THE SCREEN" }); }
    else if (m.do === "cover") { log("COVERED THE SCREEN"); if (!UI.cover.up()) UI.cover.show("REMOTE"); send(l, { text: "SCREEN COVERED", st: status() }); } else if (m.do === "standby" || m.do === "wake") { log(m.do === "wake" ? "WOKE ME UP" : "PUT ME ON STANDBY"); setMode(m.do === "wake" ? "MONITORING" : "STANDBY"); send(l, { text: m.do === "wake" ? "WATCHING AGAIN" : "ON STANDBY", st: status() }); }
  }
  // de telefooncamera en de rekenmachine praten haar taal, ook als je die met /lang omzet
  const tongue = l => { const nl = lang === "nl"; if (l.nl === nl || l.chan.readyState !== "open") return; l.nl = nl; try { l.chan.send(JSON.stringify({ nl })); } catch {} };
  // index.html: er is een berichtenkanaal van een telefoon, en er kwam een bericht voor de afstandsbediening
  UI.remoteChan = (chan, name) => { const l = { chan, name, dev: null, pair: null, ok: R.limiter() }; links.add(l); chan.addEventListener("close", () => links.delete(l)); chan.addEventListener("open", () => tongue(l)); tongue(l); };
  UI.remoteMsg = async (chan, raw) => {
    const l = [...links].find(x => x.chan === chan), m = R.read(raw); if (!l || !m) return; if (!l.ok(Date.now())) { send(l, { text: "NOT SO FAST" }); return; }
    if ("hello" in m) { const h = m.hello && await R.hash(m.hello); l.dev = db.list.find(d => d.h === h) || null; if (l.dev) { l.dev.last = Date.now(); save(); } send(l, l.dev ? { ok: true, st: status() } : { ok: false }); return; }
    if (m.pair) { if (l.dev || l.pair === m.pair) return; l.pair = m.pair; if (terminalReady) { print(`PHONE "${l.name}" WANTS TO BE A REMOTE // CHECK THE CODE ON ITS SCREEN AND TYPE: /remote allow ${m.pair}`, "warn"); UI.emit("ACCESS", 1, `PHONE "${l.name}" ASKED TO BE A REMOTE`, { kind: "REMOTE" }); } return; }
    if (!l.dev) { send(l, { ok: false }); return; } act(l, m);
  };
  // waarschuwingen door naar de telefoon; wat de telefoon zelf deed niet
  UI.listeners.push(e => { if (e.sev >= 2) for (const l of links) if (l.dev) send(l, { al: { t: e.ts, text: e.text } }); });
  let was = ""; setInterval(() => { if (!links.size) return; links.forEach(tongue); const s = status(), k = JSON.stringify({ ...s, t: 0 }); if (k === was) return; was = k; for (const l of links) if (l.dev) send(l, { st: s }); }, 1500);
  UI.commands["/remote"] = async args => {
    const a = (args[0] || "").toLowerCase(), rest = args.slice(1).join(" ").trim().toUpperCase();
    if (a === "allow") { const l = [...links].filter(x => x.pair && x.pair === rest); if (l.length !== 1) { print("NO PHONE IS SHOWING THAT CODE", "err"); return; } if (db.list.length >= 5) { print("5 REMOTES IS ENOUGH // /remote remove <name>", "err"); return; } const t = R.token(), x = l[0]; let n = x.name; for (let i = 2; db.list.some(d => d.name === n); i++) n = `${x.name}_${i}`; x.dev = { name: n, h: await R.hash(t), made: Date.now(), last: Date.now() }; x.pair = null; db.list.push(x.dev); save(); send(x, { token: t }); send(x, { ok: true, st: status() }); UI.emit("ACCESS", 2, `REMOTE ${n} ALLOWED BY ADMIN`, { kind: "REMOTE" }); print(`${n} IS NOW A REMOTE // /remote remove ${n} TO STOP THAT`, "ok"); return; }
    if (a === "remove") { const d = db.list.find(d => d.name === rest); if (!d) { print("NO SUCH REMOTE // /remote", "err"); return; } db.list = db.list.filter(x => x !== d); save(); for (const l of links) if (l.dev === d) { l.dev = null; send(l, { ok: false }); } print(`${d.name} IS NO LONGER A REMOTE`, "ok"); return; }
    print(`REMOTES // ${db.list.length}   (/remote allow <code> | remove <name>)`, "ok"); for (const d of db.list) print(`  ${d.name.padEnd(18)} ${[...links].some(l => l.dev === d) ? "CONNECTED" : `LAST ${N.day(d.last)} ${N.hm(d.last)}`}`, "machine"); if (!db.list.length) print("  OPEN THE CAMERA PAGE ON YOUR PHONE (/cams SHOWS THE ADDRESS) AND PRESS REMOTE", "machine");
  };
  UI.remote = { links: () => links, db: () => db };
})();
