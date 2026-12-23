// Screenshots for "one layout, different content on each screen", from a local test server.
// Usage: node shots.js <server-url> <super-admin password>   (Playwright; makes a sample signage account "multidemo")
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [B, ADMIN_PASS] = process.argv.slice(2);
const OUT = path.join(__dirname, 'shots');
const MID = path.join(__dirname, '..', '..', 'signage-samples', 'mid-1080x768');
const MEDIA = path.join(__dirname, '..', 'media');
fs.mkdirSync(OUT, { recursive: true });
let cookie = '';
async function call(method, p, body, raw) {
  const r = await fetch(B + p, { method, headers: raw ? { 'Content-Type': raw.type, 'X-File-Name': raw.name, cookie } : { 'Content-Type': 'application/json', cookie },
    body: raw ? raw.body : body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${p}: ${JSON.stringify(j)}`);
  return j;
}
const up = async (file, type) => (await call('POST', '/api/upload-media', null, { type, name: path.basename(file), body: fs.readFileSync(file) })).url;
const img = (id, url, name) => ({ id, type: 'image', url, name, title: '', duration: 10 });

async function seed() {
  await call('POST', '/api/login', { username: 'admin', password: ADMIN_PASS });
  const hs = (await call('GET', '/api/hotels')).hotels;
  if (!hs.find((h) => h.name === 'Multi Demo')) await call('POST', '/api/hotels', { name: 'Multi Demo', kind: 'signage', rooms: '1-3', managerUsername: 'multidemo', managerPassword: 'demo1234' });
  cookie = '';
  await call('POST', '/api/login', { username: 'multidemo', password: 'demo1234' });
  for (const [n, g] of [['1', 'গুলশান শাখা'], ['2', 'গুলশান শাখা'], ['3', 'ধানমন্ডি শাখা']]) await call('POST', '/api/rooms', { number: n, floor: g });
  const u = {};
  for (const f of ['restaurant-biryani', 'cafe-coffee', 'shop-sale', 'shop-new-arrival', 'bank-loan', 'hospital-checkup']) u[f] = await up(path.join(MID, f + '.jpg'), 'image/jpeg');
  const v1 = await up(path.join(MEDIA, 'video-1.webm'), 'video/webm');
  const c = (await call('GET', '/api/content')).content;
  const sg = Object.assign({}, c.signage || {}, {
    playlists: [
      { id: 'p1', name: 'screen_1_top', items: [{ id: 'i1', type: 'video', url: v1, name: 'video-1.webm', title: '' }, img('i2', u['restaurant-biryani'], 'restaurant-biryani.jpg')] },
      { id: 'p2', name: 'screen_2_top', items: [img('i3', u['shop-sale'], 'shop-sale.jpg')] },
      { id: 'p3', name: 'screen_1_middle', items: [img('i4', u['cafe-coffee'], 'cafe-coffee.jpg')] },
      { id: 'p4', name: 'screen_2_middle', items: [img('i5', u['shop-new-arrival'], 'shop-new-arrival.jpg')] },
      { id: 'p5', name: 'all_screens', items: [img('i6', u['bank-loan'], 'bank-loan.jpg'), img('i7', u['hospital-checkup'], 'hospital-checkup.jpg')] }],
    rules: [], defaultPlaylist: 'p5', layout: 'custom:mc', fit: 'cover', clock: true, header: true, title: 'Multi Demo',
    notice: '', power: { enabled: false, off: '22:00', on: '08:00' }, showNumber: false,
    layouts: [{ id: 'mc', name: 'খাড়া: ওপরে ভিডিও, মাঝে ছবি, নিচে QR ও লেখা', orient: 'portrait', bg: '#000000', zones: [
      { id: 'za', kind: 'playlist', x: 0, y: 0, w: 100, h: 42, playlist: 'auto', z: 0 },
      { id: 'zb', kind: 'playlist', x: 0, y: 42, w: 100, h: 40, playlist: 'p5', z: 0,
        per: { 1: { playlist: 'p3' }, 2: { playlist: 'p4' } } },
      { id: 'zq', kind: 'qr', x: 0, y: 82, w: 34, h: 18, url: 'https://example.com', text: 'স্ক্যান করুন', color: '#ffffff', bg: '#0b2a5b', z: 0,
        per: { 1: { url: 'https://example.com/menu', text: 'মেনু দেখুন' }, 2: { url: 'https://example.com/shop', text: 'অনলাইনে কিনুন' } } },
      { id: 'zt', kind: 'text', x: 34, y: 82, w: 66, h: 18, text: 'সবার জন্য অফার', color: '#ffffff', bg: '#c4161f', z: 0,
        per: { 1: { text: 'আজকের বিশেষ:\nকাচ্চি বিরিয়ানি' }, 2: { text: 'সব পণ্যে\n৫০% পর্যন্ত ছাড়' } } },
      { id: 'zc', kind: 'clock', x: 64, y: 1.5, w: 34, h: 7, z: 2, color: '#ffffff', bg: '#000000', date: false }] }],
    screens: { 1: { playlist: 'p1' }, 2: { playlist: 'p2' } }, groups: {}
  });
  await call('PUT', '/api/content', { content: { hotelName: { bn: 'Multi Demo', en: 'Multi Demo' }, signage: sg } });
  return { code: (await call('GET', '/api/me')).hotel.code, sg };
}

(async () => {
  const { code, sg } = await seed();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => localStorage.setItem('admin.lang', 'bn'));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(B + '/admin/'); await p.fill('input[name=username]', 'multidemo'); await p.fill('input[name=password]', 'demo1234'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  await p.goto(B + '/admin/#signage'); await p.waitForTimeout(3500);
  // scroll the part to just under the panel's sticky top bar, so the bar never covers it
  const shot = async (loc, name) => { await loc.evaluate((e) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); }); await p.waitForTimeout(300); await loc.screenshot({ path: path.join(OUT, name + '.png') }); };
  await shot(p.locator('#pls'), '01-playlists');
  await shot(p.locator('.sg-lay').first().locator('xpath=..'), '02-layout-choice');
  const zone = async (id) => { const z = p.locator(`.cl-zone[data-z=${id}]`); await z.scrollIntoViewIfNeeded(); await z.click({ position: { x: 12, y: 12 } }); await p.waitForTimeout(300); };
  await zone('za'); await shot(p.locator('#cl-box .cl-wrap'), '03-layout'); await shot(p.locator('#cl-box .cl-props'), '03-top-zone');
  await zone('zb'); await shot(p.locator('#cl-box .cl-props'), '04-middle-per-screen');
  await zone('zq'); await shot(p.locator('#cl-box .cl-props'), '05-qr-per-screen');
  await zone('zt'); await shot(p.locator('#cl-box .cl-props'), '06-text-per-screen');
  await shot(p.locator('#screens'), '07-screens-table');
  await shot(p.locator('#sg-save').locator('xpath=..'), '08-save');
  // the other way: schedule rules per screen (shown, then put back)
  const sg2 = Object.assign({}, sg, { rules: [{ playlist: 'p1', target: '1', days: [], from: '', to: '' }, { playlist: 'p2', target: '2', days: [], from: '', to: '' }] });
  await call('PUT', '/api/content', { content: { signage: sg2 } });
  await p.reload(); await p.waitForTimeout(3500);
  await shot(p.locator('#rules').locator('xpath=..'), '09-schedule-rules');
  await call('PUT', '/api/content', { content: { signage: sg } });
  // the screens themselves, upright Full HD
  for (const room of ['1', '2', '3']) {
    const tv = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    tv.on('pageerror', (e) => errs.push('tv: ' + e.message));
    await tv.goto(`${B}/tv/?room=${room}&hotel=${code}`); await tv.waitForTimeout(6000);
    await tv.screenshot({ path: path.join(OUT, `tv-${room}.png`) });
    await tv.close();
  }
  console.log('errors', errs);
  await b.close();
})();
