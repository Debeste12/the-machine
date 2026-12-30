// THE MACHINE // VERZEGELDE BRIEF (feature 95): /letter. Schrijf iets, doe er een bestand bij, en je krijgt letter.html om te mailen of te appen.
// Je vriend heeft alleen een browser en het wachtwoord nodig, en kan in hetzelfde bestand terugschrijven. Rekenwerk en de brief zelf: core/letter.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, L = C.letter, N = UI.north, E = N.E;
  const read = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => no(r.error); r.readAsDataURL(f); });
  N.spy("/letter", "sealed letter a friend can open without The Machine", async () => {
    let files = [], sealed = false; const names = () => { $m("ltF").textContent = files.map(f => f.name).join(", "); };
    const m = N.modal("SEALED LETTER", `<textarea id="ltT" rows="8" placeholder="your message"></textarea><div class="rowb"><button data-a="file">ADD FILES</button><span class="msg" id="ltF"></span></div>
      <div class="two"><div><div class="ax">PASSWORD // TELL THEM IN PERSON OR BY PHONE, NEVER IN THE SAME MESSAGE</div><input id="ltP" autocomplete="off" value="${E(L.password())}"></div><div><div class="ax">HINT ON THE OUTSIDE (EVERYONE CAN READ IT, OPTIONAL)</div><input id="ltH" maxlength="120" autocomplete="off"></div></div>
      <button data-a="seal">SEAL AND SAVE</button><div class="msg" id="ltM"></div>`, { keep: N.nobodyElse, draft: { id: "letter", cmd: "/cipher letter", f: ["#ltT", "#ltH"], get: () => files.length ? files : null, set: l => { files = l || []; names(); } } });
    const $m = id => m.el.querySelector("#" + id), msg = (t, c) => { $m("ltM").textContent = t; $m("ltM").className = "msg " + (c || ""); };
    m.act = async a => {
      if (a === "file") { const l = await N.pick("*/*", true); if (!l.length || !m.open()) return; if (files.concat(l).reduce((s, f) => s + f.size, 0) > L.MAX) { msg("TOGETHER THAT IS MORE THAN 15 MB", "err"); return; } for (const f of l) files.push({ name: f.name, type: f.type, size: f.size, data: await read(f) }); names(); return; }
      if (a !== "seal" || sealed) return; const text = $m("ltT").value.trim(), pw = $m("ltP").value.trim(), hint = $m("ltH").value.trim(); if (!text && !files.length) { msg("WRITE SOMETHING FIRST", "err"); return; } if (pw.length < 8) { msg("AT LEAST 8 CHARACTERS // ANYONE WITH THE FILE CAN KEEP GUESSING", "err"); return; }
      if (hint && hint.toLowerCase().includes(pw.toLowerCase())) { msg("THE HINT CONTAINS THE PASSWORD", "err"); return; }
      sealed = true; msg("SEALING..."); try { const h = await L.make({ text, files: files.map(({ name, type, data }) => ({ name, type, data })), hint, nl: lang === "nl" }, pw); N.download("letter.html", new Blob([h], { type: "text/html" })); msg("SAVED AS letter.html // I DID NOT KEEP THE TEXT OR THE PASSWORD // WRITE THE PASSWORD DOWN NOW", "ok"); m.done(); } catch (e) { console.warn("LETTER", e); msg("SEALING FAILED", "err"); } sealed = false;
    };
  });
})();
