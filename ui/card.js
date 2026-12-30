// THE MACHINE // AANKOMSTKAART (feature 84): komt er iemand in beeld die er een tijd niet was, dan zie je tien tellen lang wie het is,
// hoe lang geleden en wat er anders is. Herinneringen (feature 85) gebruiken dezelfde kaart. /cards on|off. Rekenwerk: core/card.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, S = UI.S, N = UI.north, E = N.E, KEY = "machine.cards", SHOW = 10000, TICK = 300, AWAY = 4000;
  let cfg = store.get(KEY, null) || { on: true }; const q = []; let cur = null, until = 0, miss = 0;
  const el = document.createElement("div"); el.id = "arrCard"; $("feed").appendChild(el);
  // c: { title, color, photo, name, sub, lines, note: [..], pid, ms, yes, no, on, off, still }: met yes en no krijgt de kaart DONE en LATER, ook met knikken en schudden (ui/head.js).
  // Zo'n vraag ligt boven een open dossier en de console, anders zie je hem niet. on/off = hij staat in beeld, hij is weer weg. still = geldt hij nog als hij aan de beurt is? gone = hij ging weg omdat jij wegging, dus niet beantwoord
  function draw(c) {
    cur = c; until = Date.now() + (c.ms || SHOW); el.style.setProperty("--c", c.color || "var(--yellow)");
    el.innerHTML = `<div class="h"><span>${E(c.title)}</span><button data-x="1" title="CLOSE">X</button></div><div class="b">${c.photo ? `<img src="${E(c.photo)}" alt="">` : ""}<div><div class="n">${E(c.name || "")}</div>${c.sub ? `<div class="s">${E(c.sub)}</div>` : ""}${(c.lines || []).map(l => `<div class="l">${E(l)}</div>`).join("")}</div></div>${(c.note || []).map(t => `<div class="r">${E(t)}</div>`).join("")}${c.yes ? `<div class="q"><button data-q="yes">${E(c.yesText || "DONE")}</button><button data-q="no">${E(c.noText || "LATER")}</button>${UI.nod && UI.nod.on() ? "<span>NOD OR SHAKE</span>" : ""}</div>` : ""}`;
    if (UI.nod) UI.nod.ask(c.yes ? { yes: () => reply("yes"), no: () => reply("no") } : null);
    el.classList.toggle("over", !!c.yes); el.classList.add("on"); if (c.on) c.on();
  }
  function reply(k) { const c = cur; if (!c || !c[k]) return; close(); hudMessage(k === "yes" ? c.yesText || "DONE" : c.noText || "LATER", "var(--green)", 1500); c[k](); }
  function close() { const c = cur; if (UI.nod) UI.nod.ask(null); el.classList.remove("on"); el.innerHTML = ""; cur = null; if (c && c.off) c.off(); }
  el.addEventListener("click", e => { if (e.target.closest("[data-x]")) return close(); const b = e.target.closest("[data-q]"); if (b) return reply(b.dataset.q); if (cur && cur.yes) return; const p = cur && cur.pid && personById(cur.pid); if (p && mayRun(currentRole(), "/dossier") && mayViewFile(currentRole(), p)) { close(); openDossier(p); } });
  setInterval(() => {
    const ok = terminalReady && adminOnDesk() && !HOOK("covertOn") && mode !== "STANDBY";       // alleen voor de ADMIN, en niet als er iemand meekijkt met /covert aan
    // even wegkijken is niet weg: dan is de kaart kort onzichtbaar en daarna staat hij er weer, net als de vensters (N.modal)
    miss = ok ? 0 : miss + 1; el.classList.toggle("hid", miss > 1); if (cur && Date.now() > until) close(); else if (cur && miss * TICK >= AWAY) { const c = cur; close(); if (c.gone) c.gone(); } while (!cur && ok && q.length) { const c = q.shift(); if (!c.still || c.still()) draw(c); }
  }, TICK);
  const push = c => { if (q.length > 4) q.shift(); q.push(c); };
  UI.listeners.push(e => {
    if (!cfg.on || decoyActive || e.cat !== "SUBJECT" || e.kind !== "ARRIVAL" || UI.focus && UI.focus.busy()) return; const now = Date.now(), cam = N.cam(e.cam || "");
    if (!e.pid) { const no = +(/UNKNOWN #(\d+)/.exec(e.text) || [])[1]; if (!no || S.unknowns.some(u => u.no === no && now - u.e > 60000)) return; return push({ title: `UNKNOWN // ${cam}`, color: "var(--white)", name: `UNKNOWN #${no}`, sub: "NEVER SEEN THIS FACE BEFORE", photo: e.cam && deskFeed() && camKey(e.cam) === camKey(deskFeed().tag) ? N.shot(120) : null, ms: 7000 }); }
    const p = personById(e.pid); if (!p || p.type === "ADMIN") return; const c = C.card.make({ sightings: sightings.filter(s => s.pid === p.id), now, name: pName(p) }); if (!c) return;
    const desk = deskFeed() && e.cam && camKey(e.cam) === camKey(deskFeed().tag), nr = HOOK("numberOf", p.id), th = /THREAT/.test(p.type);
    push({ title: `${th ? "THREAT" : "ARRIVAL"} // ${cam}`, color: TYPES[p.type].color, photo: mem(p).photo, name: pName(p), sub: c.head, lines: [...(p.type === "UNKNOWN" ? [] : [p.type]), ...c.lines, ...(nr && !desk ? ["THERE IS AN ACTIVE NUMBER ON THIS PERSON"] : [])], pid: p.id });      // staat die al naast je, dan niets gevoeligs
  });
  UI.commands["/cards"] = async args => { const a = (args[0] || "").toLowerCase(); if (/^(on|aan)$/.test(a)) cfg.on = true; else if (/^(off|uit)$/.test(a)) { cfg.on = false; q.length = 0; close(); } else if (a) { print("USAGE: /cards on|off", "warn"); return; } store.set(KEY, cfg); print(`ARRIVAL CARDS ${cfg.on ? "ON" : "OFF"}`, "ok"); };
  UI.card = { push, state: () => cur, close };
})();
