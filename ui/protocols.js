// THE MACHINE // PROTOCOLS (feature 61): eigen ALS-DAN-regels. De taal en het rekenwerk staan in core/protocols.js.
// /protocol add IF viktor AT garage AFTER 22:00 THEN ALERT      /protocol test <regel of nummer> = hoe vaak was hij de laatste 14 dagen afgegaan
// Elke seconde gekeken; een regel gaat één keer af als hij waar wordt, en daarna 10 minuten niet opnieuw.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, P = C.protocols, U = C.util, S = UI.S, N = UI.north, E = N.E, KEY = "machine.protocols";
  let st = P.sanitize(store.get(KEY, null)), draft = "", msg = null, recent = [];
  const save = () => store.set(KEY, { seq: st.seq, list: st.list.map(({ on, ...r }) => r) });
  const ctx = () => ({ people, cams: [...new Set([...feeds.map(f => f.tag), ...sightings.slice(-1500).map(s => s.cam)])] });
  const mayEdit = r => r === "ADMIN" || r === "TEMP ADMIN" || r === "ANALOG INTERFACE";

  function snapshot(now) {
    const present = [], unknown = [];
    for (const e of openSight.values()) if (now - e.e < 5000 && personById(e.pid)) present.push({ pid: e.pid, type: personById(e.pid).type, cam: e.cam, since: e.s });
    for (const u of S.unknowns.slice(-30)) if (now - u.e < 5000) unknown.push({ no: u.no, cam: u.cam, since: u.s });
    return { now, present, unknown, level: Math.max(0, P.LEVELS.indexOf(S.tl)), admin: adminOnDesk() || present.some(x => simActive && x.type === "ADMIN"), events: recent.filter(e => now - e.ts < 60000) };
  }
  UI.listeners.push(e => { if (e.kind !== "PROTOCOL") { recent.push(e); if (recent.length > 40) recent.shift(); } });
  const who = h => h.pid ? (personById(h.pid) ? pName(personById(h.pid)) : "?") : h.no ? `UNKNOWN #${h.no}` : "";
  function fire(r, hits) {
    const names = [...new Set(hits.map(who).filter(Boolean))], cam = (hits.find(h => h.cam) || {}).cam, pid = (hits.find(h => h.pid) || {}).pid;
    const loud = r.acts.some(a => a.a !== "LOG"), text = r.acts.map(a => a.a === "ALERT" || a.a === "LOG" ? a.text : "").find(Boolean) || (names.length ? names.join(" + ") : r.text);
    UI.emit("SYSTEM", loud ? 3 : 1, `PROTOCOL ${r.nr} // ${text}${cam ? ` @ ${cam}` : ""}`, { kind: "PROTOCOL", pid, cam });
    for (const a of r.acts) {
      if (a.a === "ALERT") { hudMessage(`PROTOCOL ${r.nr} // ${(a.text || names.join(" + ") || "TRIGGERED").toUpperCase()}`, "var(--red)", 5000); print(`PROTOCOL ${r.nr} // ${(a.text || r.text).toUpperCase()}${names.length ? ` // ${names.join(" + ")}` : ""}${cam ? ` @ ${cam}` : ""}`, "err"); }
      else if (a.a === "CASE") caseEvent("THREAT", pid || null, `PROTOCOL ${r.nr} // ${(a.text || r.text).toUpperCase()}`, cam || camNow());
      else if (a.a === "WATCH" && pid && UI.watch) UI.watch(pid);
      else if (a.a === "MODE" && mode !== a.text) setMode(a.text);
      else if (a.a === "LOCK") { closeConsole(); closeDossier(); tempUntil = 0; hudMessage("SESSION LOCKED", "var(--yellow)"); }
      else if (a.a === "COVER" && UI.cover) UI.cover.show("PROTOCOL " + r.nr);
    }
  }
  setInterval(() => {
    if (!terminalReady || mode === "STANDBY" || !st.list.length) return;
    const s = snapshot(Date.now()); let changed = false;
    for (const r of st.list) { if (r.off) continue; let h = null; try { h = P.step(r, s); } catch (e) { console.error("PROTOCOL", e); r.off = true; changed = true; } if (h) { fire(r, h); changed = true; } }
    if (changed) save();
  }, 1000);

  /* ---------- proberen op het verleden ---------- */
  function test(rule) {
    const now = Date.now(), from = now - 14 * U.DAY, hits = P.replay(rule, { from, to: now, sightings, unknowns: S.unknowns, events: S.events, isAdminAt: (t, pr) => pr.some(x => x.type === "ADMIN") });
    const lvl = rule.conds.some(c => c.k === "LEVEL"), ok = new Set(people.filter(p => mayViewFile(currentRole(), p)).map(p => p.id));
    const days = new Set(hits.map(h => U.dayKey(h.ts))).size;
    return { n: hits.length, lines: [lvl ? "NOTE: THE THREAT LEVEL IS NOT PART OF THIS TEST, SO THIS RULE CANNOT BE TESTED" : `WOULD HAVE FIRED ${hits.length}x ON ${days} DAY${days === 1 ? "" : "S"} IN THE LAST 14 DAYS${hits.length > 40 ? " // THAT IS A LOT" : ""}`,
      ...hits.slice(-5).reverse().map(h => `  ${N.day(h.ts).padEnd(6)} ${N.hm(h.ts)}  ${h.hits.map(x => x.pid && !ok.has(x.pid) ? "RESTRICTED" : who(x)).filter(Boolean).join(" + ")}${h.hits[0] && h.hits[0].cam ? " @ " + N.cam(h.hits[0].cam) : ""}`)] };
  }
  const parse = t => P.parse(t, ctx());
  const add = t => { const r = P.fresh(st, t, ctx()); r.on = P.holds(r, snapshot(Date.now())).ok; save(); return r; };

  /* ---------- pagina ---------- */
  const pretty = t => E(t).replace(/\b(IF|WHEN|THEN|AND|AT|WITH|BETWEEN|AFTER|BEFORE|ALS|DAN|EN|BIJ|MET|TUSSEN|NA|VOOR)\b/gi, m => `<b>${m.toUpperCase()}</b>`);
  function html() {
    const edit = mayEdit(cRole);
    return `<div id="cProto">${edit ? `<div class="pn"><div class="hd"><span>NEW PROTOCOL</span><span>ENGLISH OR DUTCH</span></div><div class="add"><input id="prIn" data-keep="1" spellcheck="false" placeholder="IF viktor AT garage AFTER 22:00 THEN ALERT" value="${E(draft)}"><button data-ui="pr-test">TEST</button><button data-ui="pr-add">ADD</button></div><div class="msg ${msg ? msg.c : ""}">${msg ? E(msg.t) : `<span class="ax">TEST SHOWS HOW OFTEN IT WOULD HAVE FIRED IN THE LAST 14 DAYS</span>`}</div></div>` : ""}
      <div class="pn"><div class="hd"><span>ACTIVE PROTOCOLS</span><span>${st.list.filter(r => !r.off).length}</span></div>${st.list.map(r => `<div class="pr${r.off ? " off" : ""}${r.on && !r.off ? " live" : ""}"><span class="nr">#${r.nr}</span><span>${pretty(r.text)}<br><span class="ax">${r.n ? `FIRED ${r.n}x // LAST ${N.day(r.last)} ${N.hm(r.last)}` : "NEVER FIRED"}${r.on && !r.off ? " // TRUE RIGHT NOW" : ""}</span></span><span>${edit ? `<button data-ui="pr-tog" data-v="${r.nr}">${r.off ? "TURN ON" : "TURN OFF"}</button> <button data-ui="pr-del" data-v="${r.nr}">DELETE</button>` : ""}</span></div>`).join("") || `<div class="nonef">NO PROTOCOLS YET</div>`}</div>
      <div class="pn"><div class="hd"><span>EXAMPLES${edit ? " // CLICK TO USE" : ""}</span></div>${P.examples(lang === "nl").map(x => `<div class="ex"${edit ? ` data-ui="pr-ex" data-v="${E(x)}"` : ""}>${pretty(x)}</div>`).join("")}<div class="ax" style="margin-top:8px;line-height:1.7">WHO: NAME, TAG, ANYONE, UNKNOWN, NOBODY // TWO PEOPLE: WITH // WHERE: AT &lt;CAMERA&gt; // HOW LONG: 5 MIN<br>WHEN: AFTER, BEFORE, BETWEEN, ON MONDAY, ON WEEKDAYS, AT NIGHT // ALSO: WEAPON, NUMBER, TAMPER, THREAT LEVEL HIGH, I AM AWAY<br>ACTIONS: ALERT "TEXT", LOG "TEXT", CASE, WATCH, MODE &lt;MODE&gt;, LOCK, COVER</div></div></div>`;
  }
  const attempt = f => { try { return f(); } catch (e) { msg = { c: "err", t: e.message }; } };
  const doAdd = () => { const r = attempt(() => add(draft)); if (r) { msg = { c: "ok", t: `PROTOCOL ${r.nr} ACTIVE` }; draft = ""; if ($("prIn")) $("prIn").value = ""; UI.emit("SYSTEM", 1, `PROTOCOL ${r.nr} ADDED // ${r.text}`, { kind: "PROTOCOL" }); } };
  UI.pages.PROTOCOLS = { html, click(b) {
    const k = b.dataset.ui, r = st.list.find(x => x.nr === +b.dataset.v);
    if (!mayEdit(cRole)) return;
    if (k === "pr-ex") { draft = b.dataset.v; msg = null; } else if (k === "pr-add") doAdd(); else if (k === "pr-test") attempt(() => { const x = test(parse(draft)); msg = { c: "ok", t: x.lines.join("\n") }; });
    else if (k === "pr-tog" && r) { r.off = !r.off; r.on = false; save(); } else if (k === "pr-del" && r) { st.list = st.list.filter(x => x !== r); save(); }
  } };
  $("console").addEventListener("input", e => { if (e.target.id === "prIn") draft = e.target.value; });
  $("console").addEventListener("keydown", e => { if (e.target.id === "prIn" && e.key === "Enter") { doAdd(); renderConsole(false); } });

  /* ---------- /protocol ---------- */
  UI.commands["/protocol"] = async (args, raw) => {
    const a = (args[0] || "").toLowerCase(), rest = raw.trim().split(/\s+/).slice(2).join(" "), nr = +String(args[1] || "").replace("#", ""), r = st.list.find(x => x.nr === nr), edit = mayEdit(currentRole());
    if (!a) { openConsole("PROTOCOLS", currentRole()); print(`PROTOCOLS // ${st.list.length}   (/protocol add IF ... THEN ... , /protocol test, on, off, delete, examples)`, "ok"); return; }
    if (a === "examples" || a === "voorbeelden") { print("EXAMPLES", "ok"); P.examples(lang === "nl").forEach(x => print("  " + x, "machine")); return; }
    if (!edit) { print("ONLY ADMIN AND ANALOG INTERFACE CAN CHANGE PROTOCOLS", "err"); return; }
    if (["on", "aan", "off", "uit", "delete", "wis"].includes(a)) {
      if (!r) { print("NO SUCH PROTOCOL // /protocol SHOWS THE LIST", "err"); return; }
      if (a === "delete" || a === "wis") st.list = st.list.filter(x => x !== r); else { r.off = a === "off" || a === "uit"; r.on = false; }
      save(); print(`PROTOCOL ${r.nr} ${a === "delete" || a === "wis" ? "DELETED" : r.off ? "OFF" : "ON"}`, "ok"); return;
    }
    try {
      if (a === "test") { const x = test(r || parse(rest)); x.lines.forEach((l, i) => print(l, i ? "machine" : "ok")); return; }
      const t = a === "add" || a === "nieuw" ? rest : /^(if|when|als|wanneer)$/.test(a) ? raw.trim().split(/\s+/).slice(1).join(" ") : null;
      if (t == null) { print("USAGE: /protocol add IF <who/when> THEN <action>   (/protocol examples)", "warn"); return; }
      const n = add(t); print(`PROTOCOL ${n.nr} ACTIVE // ${n.text.toUpperCase()}`, "ok"); print(test(n).lines[0], "machine");
      UI.emit("SYSTEM", 1, `PROTOCOL ${n.nr} ADDED // ${n.text}`, { kind: "PROTOCOL" });
    } catch (e) { print(e.message, "err"); }
  };
  UI.protocols = { state: () => st, snapshot };
})();
