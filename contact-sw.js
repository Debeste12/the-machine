// THE MACHINE // telefoonkant van feature 153: bewaart de pagina op de telefoon zelf en laat berichten zien, ook als de pagina dicht is.
// Expres klein en algemeen. Het adres waar dit vandaan kwam bestaat na de volgende start van de laptop niet meer, dus dit bestand is daarna nooit meer te vervangen.
// Alles wat later kan veranderen staat in contact.html; die krijgt nieuwe versies over de versleutelde lijn.
// bericht: { t: kop, b: regel, m: { id, ... }, u: adres van nu, s: wanneer verstuurd, a: [adres, tekst] om te zeggen dat het is aangekomen }
const PAGE = "contact-page", MAIL = "contact-mail", FILES = ["/contact.html", "/contact.webmanifest", "/contact-icon.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(PAGE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  e.respondWith(caches.open(PAGE).then(c => c.match(u.pathname)).then(r => r || fetch(e.request)));
});
// stond dit bericht er al (het kwam eerst over de lijn), dan blijft staan wat de pagina erbij bewaarde
const put = async p => { if (!p.m || !p.m.id) return; const c = await caches.open(MAIL), k = "/mail/" + p.m.id, r = await c.match(k), was = r ? await r.json().catch(() => null) : null; await c.put(k, new Response(JSON.stringify({ ...was, ...p }), { headers: { "Content-Type": "application/json" } })); };
const tell = async o => { for (const w of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) w.postMessage(o); };
async function got(d) {
  let p = {}; try { p = d.json() || {}; } catch {}
  const show = self.registration.showNotification(String(p.t || "THE MACHINE"), { body: String(p.b || ""), icon: "/contact-icon.png", badge: "/contact-icon.png", tag: p.m && p.m.id || "machine", data: p.m && p.m.id || "" });
  await Promise.allSettled([show, put(p), navigator.setAppBadge ? navigator.setAppBadge(1) : 0]); await tell(p).catch(() => {});      // eerst bewaren, dan pas zeggen tegen een open pagina
  await show; if (Array.isArray(p.a)) await fetch(p.a[0], { method: "POST", body: p.a[1], mode: "no-cors" }).catch(() => {});      // pas zeggen dat het er is als het er echt staat
}
self.addEventListener("push", e => e.waitUntil(got(e.data)));
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(look(e.notification.data)); });
async function look(id) {
  await (await caches.open(MAIL)).put("/tap", new Response(JSON.stringify({ id, at: Date.now() }))).catch(() => {});      // de pagina toont het bericht waar je op tikte, ook als de verkeerde pagina opengaat
  const l = await self.clients.matchAll({ type: "window", includeUncontrolled: true }), w = l.find(w => new URL(w.url).pathname === "/contact.html"); if (!w) return self.clients.openWindow("/contact.html");
  w.postMessage({ open: id }); return w.focus();
}
