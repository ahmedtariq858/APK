/* Atithi Remote: lets the panel be installed on a phone. Nothing from the panel or the API is stored here —
   every request goes to the server; only when the phone has no internet a short notice is shown. */
const OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<body style="font-family:sans-serif;background:#0e1628;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center">' +
  '<div><h2>ইন্টারনেট নেই</h2><p>No internet connection</p><button onclick="location.reload()" style="font-size:18px;padding:10px 22px">আবার চেষ্টা / Retry</button></div>';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
