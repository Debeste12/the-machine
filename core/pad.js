// THE MACHINE // CODEBOEK (feature 77): een one-time pad, het enige geheimschrift dat bewezen niet te kraken is.
// Elke letter wordt twee cijfers, en bij elk cijfer komt een willekeurig cijfer uit het boek (zonder onthouden: 7 + 5 = 2).
// De ander heeft het boek op papier en leest het bericht met een pen. Elk blad wordt één keer gebruikt en daarna vernietigd.
// The Machine schrijft op de oneven bladen, de ander op de even bladen, zodat nooit twee berichten hetzelfde blad gebruiken.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const SHEETS = 20, CHARS = 60, EXTRA = " 27 .40 ,41 ?42 !43 /44 :45 -46 '47";
  const TO = {}, FROM = {}; for (let i = 0; i < 26; i++) TO[String.fromCharCode(65 + i)] = String(i + 1).padStart(2, "0"); for (let i = 0; i < 10; i++) TO[i] = "3" + i;
  TO[" "] = "27"; for (const x of EXTRA.slice(4).split(" ")) if (x) TO[x[0]] = x.slice(1); for (const k of Object.keys(TO)) FROM[TO[k]] = k;
  const clean = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim().split("").map(c => TO[c] ? c : "").join("");
  function digits(n) { let s = ""; const b = new Uint8Array(256); while (s.length < n) { crypto.getRandomValues(b); for (const x of b) if (x < 250 && s.length < n) s += x % 10; } return s; }
  const book = (nr, name) => ({ nr, name, made: Date.now(), sheets: Array.from({ length: SHEETS }, (_, i) => ({ n: i + 1, d: digits(CHARS * 2) })) });
  const left = (b, mine) => b.sheets.filter(s => s.d && s.n % 2 === (mine ? 1 : 0)).length;
  const group = s => s.replace(/(.{5})(?=.)/g, "$1 ");
  // -> [{ sheet, groups }] of { err }. mine = false: namens de houder van het papier (voor tests)
  function encode(b, text, mine = true) {
    const t = clean(text); if (!t) return { err: "NOTHING TO SEND" };
    const parts = t.match(new RegExp(`.{1,${CHARS}}`, "g")), free = b.sheets.filter(s => s.d && s.n % 2 === (mine ? 1 : 0));
    if (parts.length > free.length) return { err: `NOT ENOUGH SHEETS LEFT // ${free.length} FREE, ${parts.length} NEEDED` };
    return parts.map((p, i) => {
      const s = free[i], plain = p.padEnd(Math.ceil(p.length / 5) * 5, " ").split("").map(c => TO[c]).join("");
      const out = [...plain].map((c, j) => (+c + +s.d[j]) % 10).join(""); s.d = ""; return { sheet: s.n, groups: group(out) };
    });
  }
  function decode(b, sheet, groups) {
    const s = b.sheets.find(x => x.n === +sheet), d = String(groups).replace(/\D/g, "");
    if (!s) return { err: `NO SHEET ${sheet} IN THIS BOOK` }; if (!s.d) return { err: `SHEET ${sheet} WAS ALREADY USED AND IS DESTROYED` };
    if (!d || d.length % 2 || d.length > s.d.length) return { err: "THE NUMBERS ARE NOT COMPLETE" };
    const p = [...d].map((c, j) => (+c - +s.d[j] + 10) % 10).join(""), codes = p.match(/../g), bad = codes.filter(c => !FROM[c]).length;
    if (bad > codes.length * .2) return { err: "THIS DOES NOT BELONG TO THIS SHEET" };                // het blad blijft bestaan: misschien verkeerd overgetypt
    s.d = ""; return { text: codes.map(c => FROM[c] || "_").join("").trim(), bad };
  }
  C.pad = { SHEETS, CHARS, TO, clean, digits, book, left, group, encode, decode };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
