// THE MACHINE // CODEZIN (feature 89): een gewone zin die eigenlijk een geheim commando is.
// Hoofdletters, leestekens en een klein typefoutje maken niet uit, maar een andere zin die er wat op lijkt gaat niet af.
(function (g) {
  const C = g.MachineCore = g.MachineCore || {};
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  function dist(a, b) {                                            // aantal typefouten (twee letters omgewisseld telt als één)
    let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } p2 = p; p = c; }
    return p[b.length];
  }
  // hooguit één typefout per 12 letters, en evenveel woorden
  const same = (a, b) => { a = norm(a); b = norm(b); return a === b || a.split(" ").length === b.split(" ").length && Math.abs(a.length - b.length) < 3 && dist(a, b) <= Math.floor(b.length / 12); };
  const match = (list, text) => String(text).length > 200 ? null : list.find(x => same(text, x.say)) || null;
  // "hoe was je dag => /cover" -> { say, run, reply } of { err }. Na nog een => staat het antwoord dat ze geeft
  function parse(s) {
    const [say, run, reply] = String(s).split(/\s*(?:=>|->|=)\s*/).map(x => x.trim()); if (!say || !run) return { err: "USAGE: /phrase add how was your day => /cover" };
    if (norm(say).split(" ").length < 3) return { err: "USE AT LEAST THREE WORDS, OR IT GOES OFF BY ACCIDENT" }; if (say.startsWith("/") || !/^\/[a-z_]+/i.test(run)) return { err: "FIRST THE SENTENCE, THEN A COMMAND THAT STARTS WITH /" };
    return { say, run, reply: reply || "" };
  }
  C.phrase = { norm, dist, match, parse };
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})(typeof globalThis !== "undefined" ? globalThis : self);
