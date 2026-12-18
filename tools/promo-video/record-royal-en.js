// English promo of the royal heritage TV design with the hotel's admin panel (manager login): English captions,
// English admin panel, English TV. Seed with: node seed-royal.js <server> data.json en
// Full-HD frames via Chrome screencast; mix.py builds the MP4 with music.
// Usage: node record-royal-en.js <server-url> <data.json from seed-royal.js> <out-dir> <manager-user> <manager-password>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [B, DATA, OUT, MUSER, MPASS] = process.argv.slice(2);
const D = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const studioHtml = fs.readFileSync(path.join(__dirname, 'studio-royal.html'), 'utf8')
  .replace('অতিথি টিভি<span>Atithi TV</span>', 'Atithi TV<span>Hotel TV system</span>')
  .replace('এডমিন প্যানেল · Admin panel', 'Admin panel')
  .replace('রুম ১০১-এর টিভি', 'Room 101 TV')
  .replace('<html lang="bn">', '<html lang="en">');
const logo = fs.readFileSync(path.join(__dirname, '..', '..', 'server', 'public', 'site', 'logo.webp')).toString('base64');
const ORN = '<svg class="orn" viewBox="0 0 120 20" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M0 10h48M72 10h48"/><path d="M60 2l8 8-8 8-8-8z"/><path d="M60 6l4 4-4 4-4-4z" fill="currentColor"/></svg>';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await context.addInitScript(() => {
    if (location.pathname.startsWith('/admin/')) { try { localStorage.setItem('admin.lang', 'en'); } catch (e) { /* ignore */ } return; }
    if (!location.pathname.startsWith('/tv/')) return;
    const q = new URLSearchParams(location.search);
    const pre = 'ry.' + (q.get('hotel') || '') + q.get('room') + '.';
    window.Android = {
      getConfig: () => JSON.stringify({ serverUrl: location.origin, room: q.get('room'), hotelCode: q.get('hotel'), deviceId: 'promo-r-' + q.get('room'),
        versionName: '2.5.9', versionCode: 29, model: 'Android TV', serverLocked: true, brand: 'atithi', appName: 'Atithi TV' }),
      getAppInfo: () => '{}',
      storeGet: (k) => localStorage.getItem(pre + k),
      storeSet: (k, v) => { if (v === '') localStorage.removeItem(pre + k); else localStorage.setItem(pre + k, v); },
      getTvInputs: () => JSON.stringify([{ id: 'hdmi1', label: 'Akash DTH', type: 'hdmi' }, { id: 'tuner', label: 'TV channels', type: 'tuner' }]),
      getCastInfo: () => JSON.stringify({ name: 'Room 101 TV', googleCast: true, apps: [] }),
      isInstalled: (p) => !/amazon|avod/.test(p),
      getSetupStatus: () => JSON.stringify({ isDefaultHome: true, homeGuard: true, canAutoStart: true }),
      launchApp: () => false, openLiveTv: () => false, openTvInput: () => true, openInputMenu: () => true,
      applyTvSettings() {}, setMode() {},
      clearGuestData: () => 'ok'
    };
  });
  // The admin panel sends X-Frame-Options: DENY (clickjacking guard); drop it in this recording browser only,
  // so the studio page can show the panel in a frame.
  await context.route(/\/admin\//, async (route) => {
    const resp = await route.fetch();
    const headers = resp.headers();
    delete headers['x-frame-options'];
    await route.fulfill({ response: resp, headers });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/studio.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: studioHtml }));

  const FR = path.resolve(OUT, 'frames');
  fs.mkdirSync(FR, { recursive: true });
  const frames = [];
  const cdp = await context.newCDPSession(page);
  cdp.on('Page.screencastFrame', (f) => {
    const file = path.join(FR, String(frames.length).padStart(6, '0') + '.jpg');
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, ts: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });

  await page.goto(B + '/studio.html');
  const S = (fn, ...a) => page.evaluate(([f, args]) => window.studio[f](...args), [fn, a]);
  const wait = (ms) => page.waitForTimeout(ms);
  const fr = (n) => page.frame({ name: n });
  const api = (p, method, body) => page.evaluate(([pp, m, b]) => fetch('/api' + pp, { method: m || 'GET', headers: { 'Content-Type': 'application/json' },
    body: b === undefined ? undefined : JSON.stringify(b) }).then((r) => r.json()), [p, method, body]);
  const setSrc = async (name, url) => { await page.evaluate(([n, u]) => { document.querySelector(`iframe[name="${n}"]`).src = u; }, [name, url]); await wait(1800); };
  const go = async (hash) => { await fr('admin').evaluate((h) => { location.hash = h; }, hash); await wait(1300); };
  const key = async (k, sel, pause = 700) => {
    await S('key', k);
    if (sel) await fr('tv').locator(sel).first().click();
    else await fr('tv').evaluate((kk) => document.dispatchEvent(new KeyboardEvent('keydown', { key: kk, bubbles: true, cancelable: true })), k);
    await wait(pause);
  };
  const typeIn = async (sel, text) => { const l = fr('admin').locator(sel); await l.click(); await l.fill(''); await l.pressSequentially(text, { delay: 55 }); };
  const dlgOk = () => fr('admin').locator('#dlg-form button[value="ok"]').click();
  const dlgCancel = () => fr('admin').locator('#dlg-form button[value="cancel"]').click();

  // ------------------------------------------------------------------ setup behind the intro card
  await S('layout', 'tv');
  await S('tvtag', 'Room 101 TV');
  await S('scene', 'Royal Heritage design');
  await S('card', `<img src="data:image/webp;base64,${logo}"><div class="kicker">Royal Heritage · New design</div>
    <h1>Atithi TV</h1>${ORN}<p style="margin-top:22px">A royal welcome on every hotel room TV — in emerald green and gold</p>`);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await wait(300);
  const introAt = Date.now() / 1000;
  const login = await api('/login', 'POST', { username: MUSER, password: MPASS });
  if (!login.user) throw new Error('manager login failed: ' + JSON.stringify(login));
  await api('/checkout', 'POST', { room: '101' }).catch(() => {});
  for (const n of (await api('/notices')).notices || []) await api('/notices/' + n.id, 'DELETE');
  await api('/alerts/seen', 'POST', {});
  await setSrc('admin', B + '/admin/#dashboard');
  await setSrc('tv', `${B}/tv/?hotel=${D.hotel.code}&room=101`);
  await wait(3500);

  // ------------------------------------------------------------------ 1. the TV home, full size
  await S('card', '');
  await S('cap', '✨', 'A royal welcome the moment the TV turns on', 'Gold-framed screen with the hotel’s logo, clock and weather — all in one place');
  await wait(4200);
  for (let i = 0; i < 3; i++) await key('ArrowRight', null, 900);
  await S('cap', '🖱️', 'Every press of the remote lights up a tile', 'Live TV, YouTube, room service, hotel requests, my bill — in large gold icons');
  for (let i = 0; i < 4; i++) await key('ArrowRight', null, 900);
  for (let i = 0; i < 7; i++) await key('ArrowLeft', null, 250);
  await wait(1500);

  // ------------------------------------------------------------------ 2. check-in from the admin panel
  await S('layout', 'split');
  await S('cap', '🛎', 'Check in at reception — the guest’s name appears in gold', 'Name, language, check-out time — on the room TV the moment you save');
  await go('checkin');
  await typeIn('[name=guestName]', 'Mr. Rahman');
  await fr('admin').locator('[name=language]').selectOption('en');
  await typeIn('[name=rate]', '6500');
  await wait(400);
  await fr('admin').locator('#ci .btn.primary').click();
  await wait(4800);

  await S('layout', 'tv');
  await S('cap', '🌟', '“Welcome, Mr. Rahman”', 'Room, Wi-Fi, password, check-out and QR codes on both sides — nothing for the guest to ask');
  await wait(6500);
  await S('cap', '🎁', 'Hotel offers rotate on the screen', 'Rooftop dinner, spa, breakfast, airport pickup — extra revenue for the hotel');
  await wait(6500);

  // ------------------------------------------------------------------ 3. room service on the TV
  await S('cap', '🍽', 'Order room service with the remote', 'The hotel sets the menu, prices and pictures in the admin panel');
  for (let i = 0; i < 5; i++) await key('ArrowRight', null, 320);
  await key('OK', '[data-tile="roomservice"]', 1500);
  const inc = await fr('tv').$$eval('[data-act="inc"]', (x) => x.map((b) => b.dataset.key));
  const a = inc[Math.min(2, inc.length - 1)], b = inc[Math.min(5, inc.length - 1)];
  await key('OK', `[data-key="${a}"]`, 500);
  await key('OK', `[data-key="${a}"]`, 500);
  await key('OK', `[data-key="${b}"]`, 700);
  await key('OK', '[data-act="send"]', 2300);

  // ------------------------------------------------------------------ 4. kitchen
  await S('layout', 'split');
  await S('cap', '👨‍🍳', 'Orders reach the kitchen instantly — with a sound alert', 'Press “Start preparing” and the guest sees the status on the TV');
  await go('orders');
  await wait(2200);
  await fr('admin').locator('[data-st="preparing"]').first().click();
  await wait(3600);
  await key('Escape', null, 600);

  // ------------------------------------------------------------------ 5. housekeeping request from the TV
  await S('layout', 'tv');
  await S('cap', '🧹', 'Towels, water, room cleaning — requested from the TV', 'No phone calls · the guest can follow the request on screen');
  for (let i = 0; i < 6; i++) await key('ArrowRight', null, 280);
  await key('OK', '[data-tile="requests"]', 1500);
  await key('OK', '[data-key="rq-water"]', 1000);
  await key('OK', '[data-act="rqp"][data-v="2"]', 2200);
  await S('layout', 'split');
  await S('cap', '📋', 'Straight to the housekeeping board — who took it, how long it took', 'Staff see it on their phones · alerts when a request is late');
  await go('housekeeping');
  await wait(2000);
  await fr('admin').locator('[data-hk="take"]').first().click().catch(() => {});
  await wait(3500);
  await key('Escape', null, 600);

  // ------------------------------------------------------------------ 6. notice
  await S('cap', '📢', 'A message to every room at once', 'The whole hotel, one floor or one room — until a set time if you like');
  await go('notices');
  await fr('admin').locator('[name=style]').selectOption('popup');
  await typeIn('[name=textBn]', 'Live music and barbecue on the rooftop tonight at 8 pm — everyone is welcome!');
  await fr('admin').locator('[name=textEn]').fill('Live music and barbecue on the rooftop tonight at 8 pm — everyone is welcome!');
  await fr('admin').locator('#nf .btn.primary').click();
  await wait(4300);
  await key('OK', '[data-act="dismiss"]', 1000);
  for (const n of (await api('/notices')).notices || []) if (n.style === 'popup') await api('/notices/' + n.id, 'DELETE');

  // ------------------------------------------------------------------ 7. content: offers
  await S('layout', 'admin');
  await S('cap', '🖼', 'Offer slides, welcome message, logo — changed by the hotel itself', 'Save, and every room TV updates within seconds');
  await go('content');
  await wait(1800);
  await fr('admin').evaluate(() => document.getElementById('promos').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  await wait(5000);

  // ------------------------------------------------------------------ 8. bill on the TV
  await S('layout', 'tv');
  await S('cap', '🧾', '“My bill” — room rent and every order at a glance', 'No surprises at check-out');
  for (let i = 0; i < 7; i++) await key('ArrowRight', null, 260);
  await key('OK', '[data-tile="bill"]', 4800);
  await key('Escape', null, 900);

  // ------------------------------------------------------------------ 9. check-out
  await S('layout', 'split');
  await S('cap', '🧹', 'Check-out: bill, invoice and a clean TV in one click', 'The guest’s name is removed and YouTube/Netflix logins are wiped');
  await go('checkout');
  await fr('admin').locator('#co-room').selectOption('101');
  await wait(2600);
  await fr('admin').locator('#co-btn').click();
  await wait(1200);
  await dlgOk();
  await wait(1800);
  await dlgCancel();
  await wait(3000);

  // ------------------------------------------------------------------ 10. screensaver
  await S('layout', 'tv');
  await S('cap', '🌙', 'When nobody touches the remote — an offer slideshow', 'Hotel offers full screen, with a clock in the corner');
  await fr('tv').evaluate(() => { const o = Date.now.bind(Date); Date.now = () => o() + 3600e3; });
  await wait(11000);
  await fr('tv').evaluate(() => { const o = Date.now; Date.now = () => o() - 3600e3; });
  await key('OK', null, 1500);

  // ------------------------------------------------------------------ outro
  await S('cap', '');
  await S('card', `<img src="data:image/webp;base64,${logo}"><h1>Atithi TV</h1>${ORN}
    <p style="margin-top:22px">Your hotel’s TVs and reception — on one platform</p>
    <div class="chips"><span>Any Android / Google TV</span><span>Bangla &amp; English</span><span>Room service &amp; housekeeping</span><span>Admin from any phone</span></div>
    <div class="contact">atithitv.com</div>`);
  await wait(7000);

  const endAt = Date.now() / 1000;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();
  fs.writeFileSync(path.join(OUT, 'timing.json'), JSON.stringify({ frames, introAt, endAt, errors }, null, 2));
  console.log(errors.length ? 'PAGE ERRORS: ' + errors.join(' | ') : 'no page errors', '| frames', frames.length, '| length', (endAt - introAt).toFixed(1) + 's');
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
