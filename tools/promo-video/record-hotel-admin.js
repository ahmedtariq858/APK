// Hotel-mode promo with one hotel's own admin panel (logged in as the hotel's manager) next to its TV.
// No super admin, signage or showroom. Full-HD frames via Chrome screencast; mix.py builds the MP4.
// Usage: node record-hotel-admin.js <server-url> <data.json from seed.js> <out-dir> <manager-user> <manager-password>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [B, DATA, OUT, MUSER, MPASS] = process.argv.slice(2);
const D = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const studioHtml = fs.readFileSync(path.join(__dirname, 'studio.html'), 'utf8');
const logo = fs.readFileSync(path.join(__dirname, '..', '..', 'server', 'public', 'site', 'logo.webp')).toString('base64');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await context.addInitScript(() => {
    if (!location.pathname.startsWith('/tv/')) return;
    const q = new URLSearchParams(location.search);
    const pre = 'pa.' + (q.get('hotel') || '') + q.get('room') + '.';
    window.Android = {
      getConfig: () => JSON.stringify({ serverUrl: location.origin, room: q.get('room'), hotelCode: q.get('hotel'), deviceId: 'promo-a-' + q.get('room'),
        versionName: '2.4.2', versionCode: 19, model: 'Android TV', serverLocked: true, brand: 'atithi', appName: 'Atithi TV' }),
      getAppInfo: () => '{}',
      storeGet: (k) => localStorage.getItem(pre + k),
      storeSet: (k, v) => { if (v === '') localStorage.removeItem(pre + k); else localStorage.setItem(pre + k, v); },
      getTvInputs: () => JSON.stringify([{ id: 'hdmi1', label: 'Akash DTH', type: 'hdmi' }, { id: 'tuner', label: 'টিভি চ্যানেল', type: 'tuner' }]),
      getCastInfo: () => JSON.stringify({ name: 'Room 101 TV', googleCast: true, apps: [] }),
      isInstalled: (p) => !/amazon|avod/.test(p),
      getSetupStatus: () => JSON.stringify({ isDefaultHome: true, homeGuard: true, canAutoStart: true }),
      launchApp: () => false, openLiveTv: () => false, openTvInput: () => true, openInputMenu: () => true,
      applyTvSettings() {}, setMode() {},
      clearGuestData: () => 'ok' // a real TV clears YouTube/Netflix logins here (Device Owner)
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/studio.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: studioHtml }));

  const FR = path.join(OUT, 'frames');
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
  await S('layout', 'split');
  await S('scene', 'হোটেল মোড · এডমিন প্যানেল');
  await S('card', `<img src="data:image/webp;base64,${logo}"><div class="kicker">Hotel mode · Admin panel</div>
    <h1>অতিথি টিভি</h1><p>হোটেলের এডমিন প্যানেল থেকে রুমের প্রতিটি টিভি — রিসেপশন, কিচেন আর ম্যানেজারের এক জায়গা</p>`);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await wait(300);
  const introAt = Date.now() / 1000;
  const login = await api('/login', 'POST', { username: MUSER, password: MPASS });
  if (!login.user) throw new Error('manager login failed: ' + JSON.stringify(login));
  await api('/checkout', 'POST', { room: '101' }).catch(() => {});
  for (const n of (await api('/notices')).notices || []) await api('/notices/' + n.id, 'DELETE');
  await wait(1500);
  await api('/alerts/seen', 'POST', {}); // no leftover warnings from earlier test runs on the dashboard
  await api('/content', 'PUT', { content: { welcome: { bn: 'আপনার থাকা আনন্দময় হোক', en: 'We hope you enjoy your stay' } } });
  await setSrc('admin', B + '/admin/#dashboard');
  await setSrc('tv', `${B}/tv/?hotel=${D.hotel.code}&room=101`);
  await wait(3200);

  // ------------------------------------------------------------------ 1. dashboard
  await S('card', '');
  await S('cap', '🏨', 'হোটেলের নিজের এডমিন প্যানেল — ফোন বা কম্পিউটারের ব্রাউজারে', 'ড্যাশবোর্ডে সব রুম: কোথায় অতিথি আছেন, কোন টিভি অনলাইন, কত অর্ডার চলছে');
  await wait(6500);

  // ------------------------------------------------------------------ 2. check-in
  await S('cap', '🛎', 'চেক-ইন করলেই রুমের টিভিতে অতিথির নাম', 'নাম, ভাষা, চেক-আউটের সময় আর রুম ভাড়া — সেভ চাপতেই টিভিতে');
  await go('checkin');
  await typeIn('[name=guestName]', 'জনাব আরিফ হাসান');
  await typeIn('[name=rate]', '4500');
  await wait(400);
  await fr('admin').locator('#ci .btn.primary').click();
  await wait(4500);

  // ------------------------------------------------------------------ 3. room service on the TV
  await S('layout', 'tv');
  await S('cap', '🍽', 'অতিথি রিমোট দিয়ে রুম সার্ভিস অর্ডার দেন', 'মেনু, ছবি আর দাম হোটেল নিজে এডমিন থেকে ঠিক করে');
  await wait(1000);
  for (let i = 0; i < 4; i++) await key('ArrowRight', null, 350);
  await key('OK', '[data-tile="roomservice"]', 1400);
  const inc = await fr('tv').$$eval('[data-act="inc"]', (x) => x.map((b) => b.dataset.key));
  const a = inc[Math.min(2, inc.length - 1)], b = inc[Math.min(5, inc.length - 1)];
  await key('OK', `[data-key="${a}"]`, 450);
  await key('OK', `[data-key="${a}"]`, 450);
  await key('OK', `[data-key="${b}"]`, 700);
  await key('OK', '[data-act="send"]', 2200);

  // ------------------------------------------------------------------ 4. kitchen
  await S('layout', 'split');
  await S('cap', '👨‍🍳', 'অর্ডার সাথে সাথে কিচেনের পাতায় — শব্দ করে', '“তৈরি শুরু” চাপলে অতিথি টিভিতেই দেখেন অর্ডারের অবস্থা');
  await go('orders');
  await wait(2200);
  await fr('admin').locator('[data-st="preparing"]').first().click();
  await wait(3800);

  // ------------------------------------------------------------------ 5. guest's phone
  const st = await api(`/tv/state?hotel=${D.hotel.code}&room=101`);
  await setSrc('phone', B + st.menuUrl);
  await S('layout', 'phone');
  await S('cap', '📲', 'অতিথি টিভির QR স্ক্যান করে নিজের ফোন থেকেও অর্ডার দেন', 'কোনো অ্যাপ লাগে না · চলতি বিলও ফোনে দেখা যায়');
  await wait(2300);
  await fr('phone').locator('[data-inc]').nth(1).click(); await wait(700);
  await fr('phone').locator('#send').click(); await wait(2000);
  await fr('phone').locator('[data-tab="bill"]').click(); await wait(3500);

  // ------------------------------------------------------------------ 6. notice
  await S('layout', 'split');
  await key('Escape', null, 300);
  await S('cap', '📢', 'সব রুমে একসাথে নোটিশ বা পপ-আপ বার্তা', 'পুরো হোটেল, একটা ফ্লোর বা একটা রুম — চাইলে নির্দিষ্ট সময় পর্যন্ত');
  await go('notices');
  await fr('admin').locator('[name=style]').selectOption('popup');
  await typeIn('[name=textBn]', 'আজ রাত ৮টায় রুফটপে লাইভ মিউজিক ও বারবিকিউ — সবার আমন্ত্রণ!');
  await fr('admin').locator('#nf .btn.primary').click();
  await wait(4200);
  await key('OK', '[data-act="dismiss"]', 1000);
  for (const n of (await api('/notices')).notices || []) if (n.style === 'popup') await api('/notices/' + n.id, 'DELETE');

  // ------------------------------------------------------------------ 7. content: change and see it on the TV
  await S('cap', '✏️', 'স্বাগত বার্তা, Wi-Fi, লোগো, অফারের স্লাইড — হোটেল নিজেই বদলায়', 'সেভ করলেই কয়েক সেকেন্ডে সব রুমের টিভিতে');
  await go('content');
  await typeIn('[name=welcome_bn]', 'কক্সবাজারে আপনাকে আন্তরিক স্বাগতম');
  await wait(400);
  await fr('admin').locator('#cf .toolbar .btn.primary').click();
  await wait(4200);
  await fr('admin').evaluate(() => document.getElementById('promos').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  await S('cap', '🖼', 'অফার ও বিজ্ঞাপনের স্লাইড — হোম স্ক্রিনে আর স্ক্রিনসেভারে', 'বুফে, স্পা, ইভেন্ট হল — হোটেলের আয় বাড়ানোর জায়গা');
  await wait(5500);

  // ------------------------------------------------------------------ 8. bill on the TV
  await S('layout', 'tv');
  await S('cap', '🧾', 'টিভিতে “আমার বিল” — রুম ভাড়া আর সব অর্ডার', 'চেক-আউটে হিসাব নিয়ে কোনো ঝামেলা নেই');
  for (let i = 0; i < 5; i++) await key('ArrowRight', null, 280);
  await key('OK', '[data-tile="bill"]', 4800);
  await key('Escape', null, 900);

  // ------------------------------------------------------------------ 9. check-out + invoice
  await S('layout', 'split');
  await S('cap', '🧹', 'চেক-আউট: এক ক্লিকে বিল, ইনভয়েস আর টিভি পরিষ্কার', 'অতিথির নাম মুছে যায়, YouTube-Netflix-এর লগইন মোছা হয়');
  await go('checkout');
  await fr('admin').locator('#co-room').selectOption('101');
  await wait(2600);
  await fr('admin').locator('#co-btn').click();
  await wait(1200);
  await dlgOk();
  await wait(1800);
  await dlgCancel(); // "print the invoice now?" — not here
  await wait(3000);

  // ------------------------------------------------------------------ 10. reports
  await S('layout', 'admin');
  await S('cap', '📊', 'রিপোর্ট ও ইনভয়েস: বিক্রি, জনপ্রিয় খাবার, টিভি কতক্ষণ অফলাইন', 'লোগো আর ঠিকানাসহ ইনভয়েস ও রিপোর্ট প্রিন্ট');
  await go('reports');
  await wait(6000);

  // ------------------------------------------------------------------ 11. TV control
  await S('cap', '📺', 'টিভি নিয়ন্ত্রণ: পিন, ভলিউমের সীমা, এক ক্লিকে সব টিভিতে আপডেট', 'কোন রুমের টিভি কোন ভার্সনে চলছে — সব এখান থেকে');
  await go('tv');
  await wait(5500);

  // ------------------------------------------------------------------ outro
  await S('cap', '');
  await S('card', `<img src="data:image/webp;base64,${logo}"><h1>অতিথি টিভি</h1>
    <p>আপনার হোটেলের টিভি আর রিসেপশন — এক প্ল্যাটফর্মে</p>
    <div class="chips"><span>যেকোনো Android / Google TV</span><span>বাংলা ও English</span><span>রুম সার্ভিস, বিল ও ইনভয়েস</span><span>ফোন থেকেই এডমিন</span></div>
    <div class="contact">atithitv.com</div>`);
  await wait(7000);

  const endAt = Date.now() / 1000;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();
  fs.writeFileSync(path.join(OUT, 'timing.json'), JSON.stringify({ frames, introAt, endAt, errors }, null, 2));
  console.log(errors.length ? 'PAGE ERRORS: ' + errors.join(' | ') : 'no page errors', '| frames', frames.length, '| length', (endAt - introAt).toFixed(1) + 's');
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
