// THE MACHINE // SLEUTELKLUIS (feature 109): /keys. Wachtwoorden en 2FA-codes, versleuteld met één wachtzin. Gaat alleen open als de ADMIN alleen achter
// het bureau zit, en is meteen onzichtbaar zodra er iemand bij komt. De wachtzin wordt nergens bewaard: vergeten = kwijt.
(function () {
  "use strict";
  const UI = window.MachineUI, K = MachineCore.keys, X = MachineCore.crypt, N = UI.north, E = N.E, KEY = "machine.keys", WIPE_MS = 30000, LOCK_MS = 60000;
  let db = store.get(KEY, null), wipe = null; if (!db || typeof db.b !== "string") db = null;
  const alone = () => N.adminAlone() && N.nobodyElse();
  // gekopieerd wachtwoord na 30 s van het klembord. Staat dit tabblad dan niet voor, dan zodra je terug bent (eerder mag het niet van de browser)
  async function clear() { try { await navigator.clipboard.writeText(" "); wipe = null; } catch { addEventListener("focus", () => { if (wipe) clear(); }, { once: true }); } }
  async function copy(text) { const ok = await N.copy(text); if (ok) { clearTimeout(wipe); wipe = setTimeout(clear, WIPE_MS); } return ok; }
  async function open() {
    if (!db) {
      const a = await readSecret("NEW KEY SAFE // CHOOSE A PASSPHRASE (AT LEAST 8 CHARACTERS, I CANNOT RECOVER IT):"); if (!a) return null; if (a.length < 8) { print("AT LEAST 8 CHARACTERS", "err"); return null; }
      if (await readSecret("REPEAT:") !== a) { print("NOT THE SAME // NOTHING MADE", "err"); return null; } return { pw: a, list: [] };
    }
    if (db.until > Date.now()) { print(`LOCKED FOR ANOTHER ${Math.ceil((db.until - Date.now()) / 1000)} S`, "err"); return null; }
    const pw = await readSecret("PASSPHRASE:"); if (!pw) return null; const t = await X.open(X.unb64(db.b), pw), list = t && K.parse(t);
    if (!list) { db.fails = (db.fails || 0) + 1; if (db.fails % 3 === 0) db.until = Date.now() + LOCK_MS; store.set(KEY, db); print(`WRONG PASSPHRASE${db.until > Date.now() ? " // LOCKED FOR 60 S" : ""}`, "err"); UI.emit("ACCESS", 2, "KEY SAFE // WRONG PASSPHRASE", { kind: "KEYS" }); return null; }
    if (db.fails) print(`${db.fails} WRONG ${db.fails === 1 ? "ATTEMPT" : "ATTEMPTS"} SINCE YOU LAST OPENED IT`, "warn"); db.fails = db.until = 0; store.set(KEY, db); return { pw, list };
  }
  async function run() {
    if (!alone()) { print("ONLY WHEN YOU ARE ALONE AT YOUR DESK", "err"); return; }
    const o = await open(); if (!o) return; if (!alone()) { print("SOMEONE IS WITH YOU // STAYS CLOSED", "err"); return; }
    let { list } = o, q = "", shown = null, sure = null, edit = null, form = !list.length; const m = N.modal("KEYS", "", { keep: alone, leave: true }), bd = m.el.querySelector(".bd");
    // eerst schrijven en controleren of het bewaard is, dan pas laten zien
    async function save(next) { next.sort((a, b) => a.name.localeCompare(b.name)); const b = X.b64(await X.seal(JSON.stringify(next), o.pw)); if (!store.set(KEY, { b, fails: 0, until: 0 })) { say("NOT SAVED // MY MEMORY IS FULL", 1); return false; } db = store.get(KEY, null); list = next; return true; }
    const say = (t, bad) => { const e = bd.querySelector("#kyM"); if (e) { e.textContent = t; e.className = "msg " + (bad ? "err" : "ok"); } };
    function rows() {
      const weak = K.audit(list), hit = list.map((e, i) => [e, i]).filter(([e]) => (e.name + " " + e.user).toLowerCase().includes(q));
      bd.querySelector("#kyL").innerHTML = hit.map(([e, i]) => `<div class="ky"><div><b>${E(e.name)}</b><span>${E(e.user)}</span>${weak[i] ? `<em>${E(weak[i])}</em>` : ""}</div><div class="kyC" data-i="${i}">${e.otp ? "<u>......</u><s><i></i></s>" : ""}</div><div class="rowb">${e.otp ? `<button data-a="code" data-i="${i}">COPY CODE</button>` : ""}${e.pass ? `<button data-a="pass" data-i="${i}">COPY PASSWORD</button><button data-a="show" data-i="${i}">${shown === e ? "HIDE" : "SHOW"}</button>` : ""}<button data-a="edit" data-i="${i}">EDIT</button><button data-a="del" data-i="${i}">${sure === e ? "REALLY DELETE?" : "DELETE"}</button></div>${shown === e ? `<div class="big">${E(e.pass)}</div>` : ""}</div>`).join("") || `<div class="msg">${list.length ? "NOTHING FOUND" : "STILL EMPTY"}</div>`; tick();
    }
    function draw() {
      bd.innerHTML = `${form ? `<div class="two"><div><input id="kyN" placeholder="NAME, LIKE GITHUB" maxlength="60"><input id="kyU" placeholder="USER NAME OR EMAIL" maxlength="120"><div class="rowb"><input id="kyP" placeholder="PASSWORD" autocomplete="off"><button data-a="gen">MAKE ONE</button></div></div><div><input id="kyO" placeholder="2FA SECRET OR otpauth:// LINK" autocomplete="off"><div class="ax">2FA: choose "enter key by hand" on the website and paste that key here. Then I make the same codes as the app on your phone.</div><div class="rowb"><button data-a="add">SAVE</button>${list.length ? `<button data-a="back">CANCEL</button>` : ""}</div></div></div>` : `<div class="rowb"><input id="kyQ" placeholder="SEARCH" value="${E(q)}"><button data-a="new">ADD</button></div>`}<div class="msg" id="kyM"></div><div id="kyL"></div>`;
      const s = bd.querySelector("#kyQ"); if (s) s.oninput = () => { q = s.value.trim().toLowerCase(); rows(); }; if (form && edit) { bd.querySelector("#kyN").value = edit.name; bd.querySelector("#kyU").value = edit.user; bd.querySelector("#kyP").value = edit.pass; bd.querySelector("#kyO").placeholder = edit.otp ? "2FA STAYS THE SAME, OR PASTE A NEW KEY" : "2FA SECRET OR otpauth:// LINK"; } rows(); const f = bd.querySelector("input"); if (f) f.focus();
    }
    async function tick() { for (const el of [...bd.querySelectorAll(".kyC[data-i]")]) { const e = list[+el.dataset.i]; if (!e || !e.otp) continue; const c = await K.totp(e.otp, Date.now()), l = K.left(e.otp, Date.now()), u = el.querySelector("u"), i = el.querySelector("i"); u.textContent = c.slice(0, c.length / 2) + " " + c.slice(c.length / 2); i.style.width = l / e.otp.period * 100 + "%"; i.className = l <= 5 ? "lo" : ""; } }
    const t = setInterval(() => { if (!m.open()) { clearInterval(t); list = []; o.pw = ""; shown = null; } else tick(); }, 1000);
    bd.addEventListener("keydown", e => { if (e.key !== "Enter" || e.target.tagName !== "INPUT") return; e.preventDefault(); if (form) m.act("add"); else if (e.target.id === "kyQ") { const b = bd.querySelector("#kyL button"); if (b) b.click(); } });
    m.act = async (a, b) => {
      if (!alone()) return; const e = b && b.dataset.i ? list[+b.dataset.i] : null, V = id => bd.querySelector(id).value.trim(); if (a !== "del") sure = null;
      if (a === "code") say(await copy(await K.totp(e.otp, Date.now())) ? `CODE OF ${e.name.toUpperCase()} COPIED` : "COPYING FAILED"); else if (a === "pass") say(await copy(e.pass) ? `PASSWORD OF ${e.name.toUpperCase()} COPIED // I CLEAR THE CLIPBOARD AFTER 30 S, OR WHEN YOU COME BACK HERE` : "COPYING FAILED");
      else if (a === "show") { shown = shown === e ? null : e; rows(); } else if (a === "del") { if (sure !== e) { sure = e; rows(); } else { sure = null; if (await save(list.filter(x => x !== e))) { form = !list.length; draw(); say(`${e.name.toUpperCase()} DELETED`); } } }
      else if (a === "new" || a === "edit") { edit = e; form = true; draw(); } else if (a === "back") { edit = null; form = false; draw(); } else if (a === "gen") { bd.querySelector("#kyP").value = K.make(); }
      else if (a === "add") {
        const raw = V("#kyO"), otp = raw ? K.readOtp(raw) : edit ? edit.otp : null, pass = bd.querySelector("#kyP").value, name = V("#kyN") || otp && otp.name || ""; if (raw && !otp) return say("THIS IS NOT A 2FA SECRET // IT HAS ONLY LETTERS AND THE DIGITS 2 TO 7", 1);
        if (!name) return say("GIVE IT A NAME", 1); if (!pass && !otp) return say("A PASSWORD OR A 2FA SECRET, OTHERWISE THERE IS NOTHING TO KEEP", 1); if (list.some(x => x !== edit && x.name.toLowerCase() === name.toLowerCase() && x.user === (V("#kyU") || otp && otp.user || ""))) return say("I ALREADY HAVE THIS ONE // EDIT THAT ONE", 1);
        if (await save([...list.filter(x => x !== edit), { name, user: V("#kyU") || otp && otp.user || "", pass, otp: otp && { s: otp.s, digits: otp.digits, period: otp.period, algo: otp.algo } }]) && m.open()) { edit = null; form = false; q = ""; draw(); say(`${name.toUpperCase()} SAVED${list.length === 1 ? " // LOSE THE PASSPHRASE AND THIS IS GONE // /split CUTS IT INTO PIECES FOR SAFEKEEPING" : ""}`); }
      }
    };
    draw();
  }
  N.spy("/keys", "passwords and 2FA codes, only when you are alone", async args => {
    if ((args[0] || "").toLowerCase() !== "destroy") return run();
    if (!db) { print("THERE IS NO KEY SAFE", "warn"); return; } if (!alone()) { print("ONLY WHEN YOU ARE ALONE AT YOUR DESK", "err"); return; }
    if ((await readAnswer("DESTROY ALL PASSWORDS AND CODES FOREVER? TYPE DESTROY:") || "").trim().toUpperCase() === "DESTROY") { store.del(KEY); db = null; print("KEY SAFE DESTROYED", "ok"); } else print("NOTHING CHANGED", "warn");
  });
})();
