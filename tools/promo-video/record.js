// Records the Atithi TV promo video (screen capture of the real guest screen, admin panel and phone page).
// Usage: node record.js <server-url> <data.json from seed.js> <out-dir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [B, DATA, OUT] = process.argv.slice(2);
const D = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const studioHtml = fs.readFileSync(path.join(__dirname, 'studio.html'), 'utf8');
const logo = fs.readFileSync(path.join(__dirname, '..', '..', 'server', 'public', 'site', 'logo.webp')).toString('base64');

(async () => {
  const browser = await chromium.launch();
  // Full-HD frames straight from Chrome (screencast, JPEG q92) instead of Playwright's low-bitrate video:
  // text stays sharp. mix.py turns the frames (with their timestamps) into the video.
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const FR = path.join(OUT, 'frames');
  fs.mkdirSync(FR, { recursive: true });
  const frames = [];
  // Inside the real APK the guest screen talks to the TV through window.Android. For the recording,
  // a stand-in answers like a TV with an HDMI satellite box (no real hardware here).
  await context.addInitScript(() => {
    if (!location.pathname.startsWith('/tv/')) return;
    const q = new URLSearchParams(location.search);
    const pre = 'p.' + (q.get('hotel') || '') + '.';
    const rangs = q.get('brand') === 'rangs';
    window.Android = {
      getConfig: () => JSON.stringify({ serverUrl: location.origin, room: q.get('room') || '101', hotelCode: q.get('hotel') || '',
        deviceId: 'promo-' + (q.get('hotel') || '') + '-' + (q.get('room') || ''), versionName: '2.4.2', versionCode: 19, model: 'Android TV',
        serverLocked: true, brand: rangs ? 'rangs' : 'atithi', appName: rangs ? 'Rangs Hotel TV' : 'Atithi TV' }),
      getAppInfo: () => JSON.stringify({ isDeviceOwner: false, model: 'Android TV', sdk: 34 }),
      storeGet: (k) => localStorage.getItem(pre + k),
      storeSet: (k, v) => { if (v === '') localStorage.removeItem(pre + k); else localStorage.setItem(pre + k, v); },
      getTvInputs: () => JSON.stringify([{ id: 'hdmi1', label: 'Akash DTH', type: 'hdmi' }, { id: 'hdmi2', label: 'HDMI 2', type: 'hdmi' },
        { id: 'tuner', label: 'টিভি চ্যানেল', type: 'tuner' }, { id: 'av', label: 'AV', type: 'av' }]),
      getCastInfo: () => JSON.stringify({ name: 'Room 101 TV', googleCast: true, apps: [] }),
      isInstalled: (pk) => !/amazon|avod/.test(pk),
      getSetupStatus: () => JSON.stringify({ isDefaultHome: true, homeGuard: true, canAutoStart: true }),
      launchApp: () => false, openLiveTv: () => false, openTvInput: () => true, openInputMenu: () => true,
      hasTvHome: () => true, openTvHome: () => true, openCastApp: () => true,
      applyTvSettings() {}, setMode() {}, openSettings: () => false, openNetworkSettings: () => false
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/studio.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: studioHtml }));
  const cdp = await context.newCDPSession(page);
  cdp.on('Page.screencastFrame', (f) => {
    const file = path.join(FR, String(frames.length).padStart(6, '0') + '.jpg');
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, ts: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const t0 = Date.now();
  await page.goto(B + '/studio.html');

  const S = (fn, ...a) => page.evaluate(([f, args]) => window.studio[f](...args), [fn, a]);
  const wait = (ms) => page.waitForTimeout(ms);
  const fr = (n) => page.frame({ name: n });
  const setSrc = async (name, url) => { await page.evaluate(([n, u]) => { document.querySelector(`iframe[name="${n}"]`).src = u; }, [name, url]); await wait(1800); };
  const api = (p, body) => page.evaluate(([pp, b]) => fetch('/api' + pp, { method: b === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) }).then((r) => r.json()), [p, body]);
  const enter = async (id) => { await api(`/hotels/${id}/enter`, {}); await fr('admin').evaluate(() => location.reload()); await wait(1500); };
  const go = async (hash) => { await fr('admin').evaluate((h) => { location.hash = h; }, hash); await wait(1200); };
  // Remote: show the key, then press it in the TV (or click the element the key would reach).
  const key = async (k, sel, pause = 700) => {
    await S('key', k);
    if (sel) await fr('tv').locator(sel).first().click();
    else await fr('tv').evaluate((kk) => document.dispatchEvent(new KeyboardEvent('keydown', { key: kk, bubbles: true, cancelable: true })), k);
    await wait(pause);
  };
  const typeIn = async (sel, text) => { const l = fr('admin').locator(sel); await l.click(); await l.fill(''); await l.pressSequentially(text, { delay: 60 }); };
  const tvUrl = (code, room, extra = '') => `${B}/tv/?hotel=${code}&room=${room}${extra}`;

  // ------------------------------------------------------------------ intro
  await S('card', `<img src="data:image/webp;base64,${logo}"><div class="kicker">Smart TV platform for Bangladesh</div>
    <h1>অতিথি টিভি</h1><p>হোটেল · ডিজিটাল সাইনেজ · শোরুম ডেমো — এক প্ল্যাটফর্মে, যেকোনো Android টিভিতে</p>`);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await wait(300);
  const introAt = Date.now() / 1000; // the video starts here (no blank page load)
  await api('/login', { username: 'admin', password: 'admin123' });
  await enter(D.hotel.id).catch(() => {});
  await setSrc('admin', B + '/admin/#dashboard');
  await setSrc('tv', tvUrl(D.hotel.code, '101'));
  await wait(3500);

  // ------------------------------------------------------------------ 1. hotel home
  await S('card', '');
  await S('scene', 'হোটেল মোড');
  await S('cap', '🏨', 'টিভি চালু করলেই হোটেলের নিজের স্ক্রিন', 'হোটেলের নাম, স্বাগত বার্তা, Wi-Fi, আবহাওয়া, অফারের স্লাইড আর এক জায়গায় সব সেবা');
  await wait(6500);
  await S('cap', '📱', 'QR কোড স্ক্যান করলেই Wi-Fi আর মেনু', 'অতিথির ফোন নিজে Wi-Fi-তে যুক্ত হয় · ফোন থেকেই খাবার অর্ডার আর বিল দেখা');
  await wait(5000);

  // ------------------------------------------------------------------ 2. check-in
  await S('layout', 'split');
  await S('cap', '🛎', 'রিসেপশনে চেক-ইন → সাথে সাথে টিভিতে অতিথির নাম', 'এডমিন প্যানেল চলে ফোন বা কম্পিউটারের ব্রাউজারে, ইন্টারনেট থেকে যেকোনো জায়গায়');
  await go('checkin');
  await typeIn('[name=guestName]', 'জনাব আরিফ হাসান');
  await typeIn('[name=rate]', '4500');
  await wait(500);
  await fr('admin').locator('#ci .btn.primary').click();
  await wait(4500);

  // ------------------------------------------------------------------ 3. room service with the remote
  await S('layout', 'tv');
  await S('cap', '🍽', 'রিমোট দিয়েই রুম সার্ভিস অর্ডার', 'মেনুতে ছবি, দাম আর পাওয়া যাচ্ছে কি না — সব হোটেল নিজে ঠিক করে');
  await wait(1200);
  for (let i = 0; i < 4; i++) await key('ArrowRight', null, 380);
  await key('Enter', '[data-tile="roomservice"]', 1500);
  const items = await fr('tv').$$eval('[data-act="inc"]', (x) => x.map((b) => b.dataset.key));
  await key('OK', `[data-key="${items[2]}"]`, 500);
  await key('OK', `[data-key="${items[2]}"]`, 500);
  await key('OK', `[data-key="${items[5]}"]`, 700);
  await key('OK', '[data-act="send"]', 2500);

  // ------------------------------------------------------------------ 4. kitchen gets it
  await S('layout', 'split');
  await S('cap', '👨‍🍳', 'অর্ডার সাথে সাথে কিচেনে — টিভিতে অবস্থাও বদলায়', 'নতুন → তৈরি হচ্ছে → পৌঁছানো হয়েছে · শব্দ করে নোটিফিকেশন');
  await go('orders');
  await wait(2200);
  await fr('admin').locator('[data-st="preparing"]').first().click();
  await wait(3500);

  // ------------------------------------------------------------------ 5. phone
  const st = await api(`/tv/state?hotel=${D.hotel.code}&room=101`);
  await setSrc('phone', B + st.menuUrl);
  await S('layout', 'phone');
  await S('cap', '📲', 'ফোনে QR স্ক্যান → মেনু, অর্ডার আর চলতি বিল', 'কোনো অ্যাপ ইনস্টল লাগে না · চেক-আউটের পর QR আর কাজ করে না');
  await wait(2500);
  await fr('phone').locator('[data-inc]').nth(1).click(); await wait(600);
  await fr('phone').locator('[data-inc]').nth(1).click(); await wait(1200);
  await fr('phone').locator('#send').click(); await wait(2200);
  await fr('phone').locator('[data-tab="bill"]').click(); await wait(4000);

  // ------------------------------------------------------------------ 6. bill on the TV
  await S('layout', 'tv');
  await key('Escape', null, 600);
  await S('cap', '🧾', 'টিভিতে “আমার বিল” — রুম ভাড়া + রুম সার্ভিস', 'চেক-আউটে এক ক্লিকে লোগো আর ঠিকানাসহ ইনভয়েস প্রিন্ট');
  await key('OK', '[data-tile="bill"]', 5500);
  await key('Escape', null, 900);

  // ------------------------------------------------------------------ 7. notice
  await S('layout', 'split');
  await S('cap', '📢', 'সব টিভিতে একসাথে নোটিশ বা পপ-আপ বার্তা', 'পুরো হোটেল, একটা ফ্লোর বা একটা রুম · চাইলে নির্দিষ্ট সময়ের জন্য');
  await go('notices');
  await fr('admin').locator('[name=style]').selectOption('popup');
  await typeIn('[name=textBn]', 'আজ রাত ৮টায় রুফটপে লাইভ মিউজিক ও বারবিকিউ — সবার আমন্ত্রণ!');
  await fr('admin').locator('#nf .btn.primary').click();
  await wait(4500);
  await key('OK', '[data-act="dismiss"]', 900);

  // ------------------------------------------------------------------ 8. live TV, cast, screensaver
  await S('layout', 'tv');
  await S('cap', '📺', 'লাইভ টিভি: HDMI-র ডিশ বক্স, টিভি চ্যানেল বা IPTV', 'টিভি যে ইনপুট জানায় সবই দেখায় — অতিথি বেছে নেন');
  await key('OK', '[data-tile="livetv"]', 4200);
  await key('Escape', null, 800);
  await S('cap', '🔗', 'ফোন থেকে টিভিতে কাস্ট', 'টিভির নাম আর Wi-Fi QR দেখায় · কোনো অ্যাকাউন্ট লাগে না');
  await key('OK', '[data-tile="cast"]', 4200);
  await key('Escape', null, 800);
  await S('cap', '🌙', 'কেউ রিমোট না চাপলে অফারের স্লাইডশো', 'বুফে, স্পা, ইভেন্ট হল — হোটেলের আয় বাড়ানোর বিজ্ঞাপন');
  await fr('tv').evaluate(() => { const o = Date.now.bind(Date); window.__realNow = o; Date.now = () => o() + 3600e3; });
  await wait(7500);
  await fr('tv').evaluate(() => { Date.now = window.__realNow; });
  await key('OK', null, 1200);

  // ------------------------------------------------------------------ 9. Rangs brand
  await setSrc('tv', tvUrl(D.hotel.code, '101', '&brand=rangs'));
  await S('scene', 'নিজের ব্র্যান্ডে');
  await S('cap', '🎨', 'টিভি কোম্পানির নিজের নাম ও ডিজাইনে আলাদা অ্যাপ', 'যেমন Rangs Hotel TV — Google TV-র মতো সারি, একই এডমিন প্যানেল');
  await wait(2500);
  await key('ArrowDown', null, 600); await key('ArrowRight', null, 600); await key('ArrowRight', null, 1800);

  // ------------------------------------------------------------------ 10. signage
  await setSrc('tv', tvUrl(D.signage.code, '1'));
  await S('scene', 'ডিজিটাল সাইনেজ');
  await S('cap', '🖼', 'ডিজিটাল সাইনেজ: রেস্টুরেন্ট, দোকান, ব্যাংকের স্ক্রিন', 'ছবি ও ভিডিওর প্লেলিস্ট · সময়সূচি · নিচে চলমান অফার');
  await S('tvtag', 'ক্যাফের মেনু স্ক্রিন');
  await wait(8500);
  await enter(D.signage.id);
  await go('signage');
  await S('layout', 'split');
  await S('cap', '🗓', 'সকালে নাস্তার মেনু, বিকেলে কফি অফার — নিজে থেকে বদলায়', 'যেকোনো সময়, দিন আর স্ক্রিন বা শাখা অনুযায়ী আলাদা প্লেলিস্ট');
  await wait(6000);

  // ------------------------------------------------------------------ 11. showroom
  await setSrc('tv', tvUrl(D.showroom.code, '1', '&brand=rangs'));
  await S('layout', 'tv');
  await S('scene', 'শোরুম ডেমো');
  await S('tvtag', 'শোরুমের ডেমো টিভি');
  await S('cap', '🛒', 'শোরুম ডেমো: ভিডিওর সাথে মডেল, দাম, অফার, কিস্তি', 'দাম বদলালে সব শাখার টিভিতে সাথে সাথে');
  await wait(6500);
  await S('cap', '🎮', 'ক্রেতা রিমোট চাপলে টিভি নিজে চালিয়ে দেখেন', 'কিছুক্ষণ কেউ না চাপলে টিভি নিজেই ডেমোতে ফিরে আসে');
  await key('ArrowDown', null, 4500);
  await key('Escape', null, 600);

  // ------------------------------------------------------------------ 12. super admin
  await api('/hotels/leave', {});
  await fr('admin').evaluate(() => { location.hash = 'hotels'; location.reload(); });
  await wait(2000);
  await S('layout', 'admin');
  await S('scene', 'সুপার এডমিন');
  await S('cap', '💼', 'সব গ্রাহক এক জায়গায় — হোটেল, সাইনেজ, শোরুম', 'টিভি অনলাইন, মাসিক আয়, বকেয়া আর মেয়াদ এক নজরে');
  await wait(6000);
  await fr('admin').locator('[data-pay]').nth(1).click();
  await S('cap', '💳', 'মাসিক সাবস্ক্রিপশন: পেমেন্ট নিলেই মেয়াদ বাড়ে', 'বিকাশ/নগদ নোট, রসিদ প্রিন্ট · মেয়াদ শেষে নিজে থেকে সতর্কবার্তা');
  await wait(5000);
  await fr('admin').evaluate(() => document.getElementById('dlg').close());
  await fr('admin').evaluate(() => document.getElementById('bk').scrollIntoView({ behavior: 'smooth', block: 'center' }));
  await S('cap', '💾', 'এক ক্লিকে পুরো ব্যাকআপ, সার্ভার না থামিয়ে', 'ক্লাউড সার্ভার — হোটেলে আলাদা কম্পিউটার লাগে না');
  await wait(5000);

  // ------------------------------------------------------------------ outro
  await S('cap', '');
  await S('card', `<img src="data:image/webp;base64,${logo}"><h1>অতিথি টিভি</h1>
    <p>আপনার হোটেলের টিভিকে বানান স্মার্ট হোটেল টিভি</p>
    <div class="chips"><span>যেকোনো Android / Google TV</span><span>বাংলা ও English</span><span>ক্লাউড এডমিন প্যানেল</span><span>মাসিক সাবস্ক্রিপশন</span></div>
    <div class="contact">atithitv.com</div>`);
  await wait(7000);
  const total = (Date.now() - t0) / 1000;

  const endAt = Date.now() / 1000;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();
  const file = 'frames';
  fs.writeFileSync(path.join(OUT, 'timing.json'), JSON.stringify({ frames, introAt, endAt, total, errors }, null, 2));
  console.log(errors.length ? 'PAGE ERRORS: ' + errors.join(' | ') : 'no page errors', '| video', file, '| total', total.toFixed(1) + 's');
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
