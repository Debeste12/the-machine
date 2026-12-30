// THE MACHINE // VERBORGEN DOSSIERLAAG (feature 45): een geheim deel in elk dossier.
// - Alleen zichtbaar als de ADMIN 2 s alleen op de DESK-camera zit (andere camera's tellen niet: bewuste keuze).
// - Komt er iemand bij (gezicht, ook ver weg, of een tweede lichaam), dan klapt het meteen dicht: "LAYER SEALED".
// - Niet alleen = niets te zien, ook geen lege kop. Notities staan los van het geheugen (sleutel machine.secret):
//   nooit in het LOG, de console, de tijdlijn of bij het taalmodel. Rekenwerk: core/secret.js.
// - /secret <naam|#> <tekst> = opslaan, /secret <naam|#> = dossier openen, /secret <naam|#> wis = wissen.
(function () {
  "use strict";
  const UI = window.MachineUI, S = MachineCore.secret;
  const KEY = "machine.secret", TICK_MS = 250;
  const pids = () => new Set(people.map(p => p.id));
  let db = S.sanitize(store.get(KEY, {}), pids());
  const st = S.init(Date.now());
  const save = () => { db = S.sanitize(db, pids()); store.set(KEY, db); };
  const admins = () => people.filter(p => p.type === "ADMIN");

  // gedeelde controle uit feature 34 (dead drop): alleen p op de DESK-camera, hooguit 1 lichaam
  const alone = p => aloneAtDesk(p);
  const adminAlone = () => admins().some(alone);

  /* ---------- elke 250 ms: open of dicht ---------- */
  function tick() {
    if (!terminalReady) return;
    const r = S.step(st, adminAlone(), Date.now());
    if (r.changed && dossierOf) renderDossier();
    if (r.sealed && dossierOf) hudMessage("LAYER SEALED", "var(--grey)", 1200);
  }
  setInterval(tick, TICK_MS);

  /* ---------- in het dossier, onder NOTES ---------- */
  UI.secretHtml = p => {
    if (!st.open || !p) return "";
    const E = escapeHtml, l = S.list(db, p.id);
    return `<div class="sec secret" style="border:1px solid var(--red);background:rgba(255,0,0,.06)">
      <div class="lbl" style="color:var(--red)">CLASSIFIED // EYES ONLY:</div>
      ${l.length ? l.map(n => `<div class="item"><span class="t">${shortStamp(n.ts)}</span>${E(n.text.toUpperCase())}</div>`).join("")
                 : `<div class="empty">NO CLASSIFIED NOTES // /secret ${E(p.name)} &lt;text&gt;</div>`}
    </div>`;
  };

  /* ---------- wat er getypt werd: naam en tekst niet in de terminal laten staan ---------- */
  const prevEcho = UI.echo;
  UI.echo = text => {
    const w = String(text || "").trim().split(/\s+/)[0].toLowerCase();
    if ((ALIAS[w] || w) === "/secret") return "/secret [CLASSIFIED]";
    return prevEcho ? prevEcho(text) : undefined;
  };

  /* ---------- /secret ---------- */
  UI.commands["/secret"] = async args => {
    const me = speaker();
    if (!me || me.voice || me.type !== "ADMIN" || !adminAlone()) { print("SECURE CHANNEL UNAVAILABLE // NOT ALONE", "err"); return; }
    const r = resolvePerson(args), p = r.p;
    if (!p) { print("USAGE: /secret <name|#> <text>   (/secret <name> = open file, /secret <name> wis = erase)", "warn"); return; }
    const text = r.rest.join(" ").trim(), N = p.name.toUpperCase();
    if (["clear", "wis"].includes(text.toLowerCase())) { S.clear(db, p.id); save(); print(`CLASSIFIED NOTES OF ${N} ERASED.`, "warn"); }
    else if (text) { S.add(db, p.id, text, Date.now()); save(); print(`CLASSIFIED NOTE STORED // ${N}`, "ok"); }
    if (dossierOf === p) renderDossier(); else openDossier(p);
  };
  UI.secret = { state: () => st, db: () => db };   // voor tests
})();
