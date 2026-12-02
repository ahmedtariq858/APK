// Hotel-mode-only promo: the Atithi TV guest app full on screen, nothing else (no admin/phone frames,
// no signage/showroom). Reception actions happen in the background through the API; captions explain them.
// Usage: node record-hotel.js <server-url> <data.json from seed.js> <out-dir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [B, DATA, OUT] = process.argv.slice(2);
const D = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const studioHtml = fs.readFileSync(path.join(__dirname, 'studio.html'), 'utf8');
const logo = fs.readFileSync(path.join(__dirname, '..', '..', 'server', 'public', 'site', 'logo.webp')).toString('base64');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await context.addInitScript(() => {
    if (!location.pathname.startsWith('/tv/')) return;
    const q = new URLSearchParams(location.search);
    const pre = 'ph.' + (q.get('hotel') || '') + q.get('room') + '.';
    window.Android = {
      getConfig: () => JSON.stringify({ serverUrl: location.origin, room: q.get('room'), hotelCode: q.get('hotel'), deviceId: 'promo-h-' + q.get('room'),
        versionName: '2.4.2', versionCode: 19, model: 'Android TV', serverLocked: true, brand: 'atithi', appName: 'Atithi TV' }),
      getAppInfo: () => '{}',
      storeGet: (k) => localStorage.getItem(pre + k),
      storeSet: (k, v) => { if (v === '') localStorage.removeItem(pre + k); else localStorage.setItem(pre + k, v); },
      getTvInputs: () => JSON.stringify([{ id: 'hdmi1', label: 'Akash DTH', type: 'hdmi' }, { id: 'hdmi2', label: 'HDMI 2', type: 'hdmi' },
        { id: 'tuner', label: 'টিভি চ্যানেল', type: 'tuner' }, { id: 'av', label: 'AV', type: 'av' }]),
      getCastInfo: () => JSON.stringify({ name: 'Room 101 TV', googleCast: true, apps: [] }),
      isInstalled: (p) => !/amazon|avod/.test(p),
      getSetupStatus: () => JSON.stringify({ isDefaultHome: true, homeGuard: true, canAutoStart: true }),
      launchApp: () => false, openLiveTv: () => false, openTvInput: () => true, openInputMenu: () => true,
      applyTvSettings() {}, setMode() {}
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/studio.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: studioHtml }));

  // Full-HD frames straight from Chrome (sharp text); mix.py builds the video from them.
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
  const tv = () => page.frame({ name: 'tv' });
  const api = (p, method, body) => page.evaluate(([pp, m, b]) => fetch('/api' + pp, { method: m || 'GET', headers: { 'Content-Type': 'application/json' },
    body: b === undefined ? undefined : JSON.stringify(b) }).then((r) => r.json()), [p, method, body]);
  const key = async (k, sel, pause = 700) => {
    await S('key', k);
    if (sel) await tv().locator(sel).first().click();
    else await tv().evaluate((kk) => document.dispatchEvent(new KeyboardEvent('keydown', { key: kk, bubbles: true, cancelable: true })), k);
    await wait(pause);
  };

  // ------------------------------------------------------------------ setup (behind the intro card)
  await S('layout', 'tv');
  await S('scene', 'হোটেল মোড · Hotel mode');
  await S('card', `<img src="data:image/webp;base64,${logo}"><div class="kicker">Hotel mode for Android TV</div>
    <h1>অতিথি টিভি</h1><p>রুমের প্রতিটি টিভি হোক আপনার হোটেলের স্বাগত পর্দা</p>`);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await wait(300);
  const introAt = Date.now() / 1000;
  await api('/login', 'POST', { username: 'admin', password: 'admin123' });
  await api(`/hotels/${D.hotel.id}/enter`, 'POST', {});
  await api('/checkout', 'POST', { room: '101' }).catch(() => {}); // start with an empty room
  for (const n of (await api('/notices')).notices || []) await api('/notices/' + n.id, 'DELETE'); // no leftovers from other recordings
  await page.evaluate((u) => { document.querySelector('iframe[name="tv"]').src = u; }, `${B}/tv/?hotel=${D.hotel.code}&room=101`);
  await wait(4500);

  // ------------------------------------------------------------------ 1. empty room
  await S('card', '');
  await S('cap', '📺', 'টিভি চালু করলেই হোটেলের নিজের স্ক্রিন', 'হোটেলের নাম, Wi-Fi, আবহাওয়া, অফারের স্লাইড আর এক জায়গায় সব সেবা');
  await wait(6500);

  // ------------------------------------------------------------------ 2. check-in
  await S('cap', '🛎', 'রিসেপশনে চেক-ইন — টিভিতে সাথে সাথে অতিথির নাম', 'রুম ভাড়াসহ চেক-ইন হলেই বিলও শুরু হয়ে যায়');
  await wait(1800);
  await api('/checkin', 'POST', { room: '101', guestName: 'জনাব আরিফ হাসান', language: 'bn', rate: 4500 });
  await wait(5200);
  await S('cap', '📱', 'QR কোড: স্ক্যান করলেই Wi-Fi আর ফোনে মেনু', 'অতিথির ফোন নিজে Wi-Fi-তে যুক্ত হয় · ফোন থেকেই অর্ডার আর বিল');
  await wait(5000);

  // ------------------------------------------------------------------ 3. room service with the remote
  await S('cap', '🍽', 'রিমোট দিয়েই রুম সার্ভিস অর্ডার', 'হোটেলের নিজের মেনু, ছবি আর দাম · অর্ডার সাথে সাথে কিচেনে');
  for (let i = 0; i < 4; i++) await key('ArrowRight', null, 380);
  await key('OK', '[data-tile="roomservice"]', 1500);
  const inc = await tv().$$eval('[data-act="inc"]', (x) => x.map((b) => b.dataset.key));
  const a = inc[Math.min(2, inc.length - 1)], b = inc[Math.min(5, inc.length - 1)];
  await key('OK', `[data-key="${a}"]`, 500);
  await key('OK', `[data-key="${a}"]`, 500);
  await key('OK', `[data-key="${b}"]`, 800);
  await key('OK', '[data-act="send"]', 2600);
  await S('cap', '👨‍🍳', 'কিচেন অর্ডার নিলে টিভিতেই অবস্থা দেখা যায়', 'নতুন → তৈরি হচ্ছে → পৌঁছানো হয়েছে');
  const orders = await api('/orders?scope=active');
  const mine = (orders.orders || []).filter((o) => o.room === '101').pop();
  if (mine) await api(`/orders/${mine.id}/status`, 'POST', { status: 'preparing' });
  await wait(4200);
  await key('Escape', null, 800);

  // ------------------------------------------------------------------ 4. bill
  await S('cap', '🧾', '“আমার বিল” — রুম ভাড়া আর রুম সার্ভিস এক জায়গায়', 'চেক-আউটের আগেই অতিথি জানেন কত হলো');
  for (let i = 0; i < 5; i++) await key('ArrowRight', null, 300);
  await key('OK', '[data-tile="bill"]', 5200);
  await key('Escape', null, 800);

  // ------------------------------------------------------------------ 5. notice
  await S('cap', '📢', 'রিসেপশন থেকে সব রুমে একসাথে বার্তা', 'চলমান নোটিশ বা পুরো পর্দার পপ-আপ — এক ক্লিকে');
  await wait(1200);
  await api('/notices', 'POST', { targetType: 'all', style: 'popup', textBn: 'আজ রাত ৮টায় রুফটপে লাইভ মিউজিক ও বারবিকিউ — সবার আমন্ত্রণ!', textEn: 'Live music & BBQ on the rooftop tonight at 8 pm!' });
  await api('/notices', 'POST', { targetType: 'all', style: 'ticker', textBn: 'সুইমিং পুল খোলা সকাল ৬টা – রাত ৯টা  ✦  ৩ রাতের বেশি থাকলে এয়ারপোর্ট পিকআপ ফ্রি', textEn: 'Pool open 6 am – 9 pm  ✦  Free airport pick-up for 3+ nights' });
  await wait(4800);
  await key('OK', '[data-act="dismiss"]', 2500);
  // remove the pop-up again, or it comes back when check-out resets the room
  for (const n of (await api('/notices')).notices || []) if (n.style === 'popup') await api('/notices/' + n.id, 'DELETE');

  // ------------------------------------------------------------------ 6. live TV, cast
  await S('cap', '📡', 'লাইভ টিভি: ডিশ বক্স (HDMI), টিভি চ্যানেল বা IPTV', 'টিভিতে যত ইনপুট আছে সব দেখায় — অতিথি নিজে বেছে নেন');
  for (let i = 0; i < 6; i++) await key('ArrowLeft', null, 200);
  await key('OK', '[data-tile="livetv"]', 4500);
  await key('Escape', null, 800);
  await S('cap', '🔗', 'ফোনের ভিডিও টিভিতে — কাস্ট', 'টিভির নাম আর Wi-Fi QR দেখায় · টিভিতে কোনো অ্যাকাউন্ট লাগে না');
  await key('OK', '[data-tile="cast"]', 4500);
  await key('Escape', null, 800);

  // ------------------------------------------------------------------ 7. hotel services, language
  await S('cap', '🛎', 'হোটেলের সেবা ও সময়, আশপাশে ঘোরার জায়গা', 'রেস্টুরেন্ট, পুল, জিম, স্পা — সব তথ্য টিভিতেই');
  await key('OK', '[data-tile="services"]', 3800);
  await key('Escape', null, 800);
  await S('cap', '🌐', 'বাংলা ও English — এক বোতামে', 'বিদেশি অতিথির জন্য পুরো স্ক্রিন ইংরেজিতে');
  await key('OK', '[data-tile="lang"]', 4200);
  await key('OK', '[data-tile="lang"]', 1500);

  // ------------------------------------------------------------------ 8. screensaver
  await S('cap', '🌙', 'রিমোট না চাপলে অফারের স্লাইডশো', 'বুফে, স্পা, ইভেন্ট হল — হোটেলের আয় বাড়ানোর বিজ্ঞাপন');
  await tv().evaluate(() => { const o = Date.now.bind(Date); window.__n = o; Date.now = () => o() + 3600e3; });
  await wait(9000);
  await tv().evaluate(() => { Date.now = window.__n; });
  await key('OK', null, 1500);

  // ------------------------------------------------------------------ 9. check-out
  await S('cap', '🧹', 'চেক-আউটে টিভি নিজে পরিষ্কার', 'অতিথির নাম মুছে যায়, YouTube-Netflix-এর লগইন মোছা হয় · ইনভয়েস তৈরি');
  await wait(1500);
  await api('/checkout', 'POST', { room: '101' });
  await wait(5000);

  // ------------------------------------------------------------------ outro
  await S('cap', '');
  await S('card', `<img src="data:image/webp;base64,${logo}"><h1>অতিথি টিভি</h1>
    <p>আপনার হোটেলের টিভিকে বানান স্মার্ট হোটেল টিভি</p>
    <div class="chips"><span>যেকোনো Android / Google TV</span><span>বাংলা ও English</span><span>রুম সার্ভিস ও বিল</span><span>ক্লাউড এডমিন প্যানেল</span></div>
    <div class="contact">atithitv.com</div>`);
  await wait(7000);

  const endAt = Date.now() / 1000;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();
  fs.writeFileSync(path.join(OUT, 'timing.json'), JSON.stringify({ frames, introAt, endAt, errors }, null, 2));
  console.log(errors.length ? 'PAGE ERRORS: ' + errors.join(' | ') : 'no page errors', '| frames', frames.length, '| length', (endAt - introAt).toFixed(1) + 's');
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
