// Records the short looping clip for the hero of atithitv.com (the real guest screen, current APK look).
// Usage: node hero.js <server-url> <hotel code> <room> <out-dir> <name>   (room must have a checked-in guest)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [B, CODE, ROOM, OUT, NAME] = process.argv.slice(2);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } } });
  // Same stand-in for the TV as record.js (HDMI inputs, TV name; Prime not installed).
  await context.addInitScript(() => {
    if (!location.pathname.startsWith('/tv/')) return;
    const q = new URLSearchParams(location.search);
    const pre = 'h.' + (q.get('hotel') || '') + q.get('room') + '.';
    window.Android = {
      getConfig: () => JSON.stringify({ serverUrl: location.origin, room: q.get('room'), hotelCode: q.get('hotel'), deviceId: 'hero-' + q.get('room'),
        versionName: '2.4.2', versionCode: 19, model: 'Android TV', serverLocked: true, brand: 'atithi', appName: 'Atithi TV' }),
      getAppInfo: () => '{}',
      storeGet: (k) => localStorage.getItem(pre + k),
      storeSet: (k, v) => { if (v === '') localStorage.removeItem(pre + k); else localStorage.setItem(pre + k, v); },
      getTvInputs: () => '[]', getCastInfo: () => '{}', isInstalled: (p) => !/amazon|avod/.test(p),
      getSetupStatus: () => JSON.stringify({ isDefaultHome: true, homeGuard: true, canAutoStart: true }),
      launchApp: () => false, openLiveTv: () => false, applyTvSettings() {}, setMode() {}
    };
  });
  const page = await context.newPage();
  const t0 = Date.now();
  await page.goto(`${B}/tv/?hotel=${CODE}&room=${ROOM}`);
  await page.waitForSelector('[data-tile="roomservice"]');
  await page.waitForTimeout(2500); // fonts, weather, first slide
  const start = (Date.now() - t0) / 1000;
  const wait = (ms) => page.waitForTimeout(ms);
  const key = async (k, ms = 420) => { await page.evaluate((kk) => document.dispatchEvent(new KeyboardEvent('keydown', { key: kk, bubbles: true, cancelable: true })), k); await wait(ms); };

  await wait(3200);                                   // home: guest name, QR codes, offer slide
  for (let i = 0; i < 4; i++) await key('ArrowRight'); // to Room Service
  await key('Enter', 1300);
  const inc = await page.$$eval('[data-act="inc"]', (x) => x.map((b) => b.dataset.key));
  if (!inc.length) throw new Error('room service did not open');
  const first = inc[Math.min(2, inc.length - 1)], second = inc[Math.min(5, inc.length - 1)];
  await page.click(`[data-key="${first}"]`); await wait(450);
  await page.click(`[data-key="${first}"]`); await wait(450);
  await page.click(`[data-key="${second}"]`); await wait(700);
  await page.click('[data-act="send"]'); await wait(2200); // "order sent" toast
  await key('Escape', 700);                             // closing a screen puts the highlight back on Live TV
  for (let i = 0; i < 5; i++) await key('ArrowRight', 260); // … → My bill
  await key('Enter', 3200);
  await key('Escape', 700);
  await page.evaluate(() => { const o = Date.now.bind(Date); window.__n = o; Date.now = () => o() + 3600e3; }); // screensaver now
  await wait(3800);
  await page.evaluate(() => { Date.now = window.__n; });
  await key('Enter', 300);
  for (let i = 0; i < 5; i++) await key('ArrowLeft', 160); // back to Live TV, as at the start
  await wait(900);
  const end = (Date.now() - t0) / 1000;
  const video = page.video();
  await context.close();
  const src = await video.path();
  const out = path.join(OUT, NAME);
  fs.writeFileSync(out + '.json', JSON.stringify({ src, start, end }));
  console.log(NAME, (end - start).toFixed(1) + 's');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
