// THE MACHINE // GEWONE VRAGEN (feature 93): "wanneer was kade er voor het laatst?", "wie was er gisteren?", "hoe lang zat ik vandaag aan mijn bureau?".
// Past de vraag precies, dan komt het antwoord meteen uit de waarnemingen, ook zonder Ollama. Anders gaat de vraag gewoon door. Rekenwerk: core/answer.js.
(function () {
  "use strict";
  const UI = window.MachineUI, C = MachineCore, N = UI.north, H = C.util.HOUR;
  const watched = (from, to) => { let t = 0; for (let a = from; a < to;) { const b = Math.min(to, (Math.floor(a / H) + 1) * H); if (C.patterns.upAt(UI.S.up, a)) t += b - a; a = b; } return t; };
  // id: wie het vraagt, als dat niet degene achter de laptop is (ui/reply.js)
  function reply(text, role, id) {
    const me = speaker(), w = UI.world(role);
    return C.answer.answer(text, { ...w, watched }, { me: id || me && me.person && me.person.id, name: pName, cam: N.cam, nl: lang === "nl" });
  }
  const prev = UI.say;
  UI.say = async (text, role) => {
    const r = text.length < 160 && reply(text, role); if (!r) return prev ? prev(text, role) : false;
    const p = r.pid && personById(r.pid); busy = true; try { await typeOut(r.text); if (p && r.ts && mem(p).photo) N.photos([mem(p).photo]); } finally { busy = false; } return true;
  };
  UI.answer = { reply };
})();
