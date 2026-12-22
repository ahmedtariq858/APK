// Screenshots for the Atithi Signage manual, from a local test server with a sample signage account.
// Usage: node shots.js <server-url> <username> <password>   (Playwright; the account must be a signage account)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [B, USER, PASS] = process.argv.slice(2);
const OUT = path.join(__dirname, 'shots');
const MEDIA = path.join(__dirname, 'media');
const SLIDES = path.join(__dirname, '..', 'promo-slides');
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

async function seed() {
  await call('POST', '/api/login', { username: USER, password: PASS });
  for (const [n, g] of [['1', 'গুলশান শাখা'], ['2', 'গুলশান শাখা'], ['3', 'ধানমন্ডি শাখা']]) await call('POST', '/api/rooms', { number: n, floor: g });
  const v1 = await up(path.join(MEDIA, 'video-1.webm'), 'video/webm');
  const p1 = await up(path.join(SLIDES, '1-rooftop-dinner.jpg'), 'image/jpeg');
  const p2 = await up(path.join(SLIDES, '2-spa.jpg'), 'image/jpeg');
  const p3 = await up(path.join(SLIDES, '5-breakfast.jpg'), 'image/jpeg');
  const s1 = await up(path.join(MEDIA, 'side-1.jpg'), 'image/jpeg');
  const s2 = await up(path.join(MEDIA, 'side-2.jpg'), 'image/jpeg');
  const logo = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '..', '..', 'server', 'public', 'site', 'logo.webp')).toString('base64');
  const c = (await call('GET', '/api/content')).content;
  await call('PUT', '/api/content', { content: {
    hotelName: { bn: 'Demo Store', en: 'Demo Store' }, logo,
    signage: Object.assign({}, c.signage || {}, {
      playlists: [
        { id: 'p1', name: 'সারাদিন', items: [
          { id: 'i1', type: 'video', url: v1, name: 'video-1.webm', title: '' },
          { id: 'i2', type: 'image', url: p1, name: 'picture-1.jpg', title: '', duration: 10 },
          { id: 'i3', type: 'image', url: p2, name: 'picture-2.jpg', title: '', duration: 10 },
          { id: 'i4', type: 'text', text: 'আজ সব পণ্যে ১০% ছাড়', bg: '#0b5cab', color: '#ffffff', size: 'l', align: 'center', duration: 8 }] },
        { id: 'p2', name: 'পাশের অফার', items: [
          { id: 'i5', type: 'image', url: s1, name: 'side-1.jpg', title: '', duration: 8 },
          { id: 'i6', type: 'image', url: s2, name: 'side-2.jpg', title: '', duration: 8 }] },
        { id: 'p3', name: 'সকালের মেনু', items: [{ id: 'i7', type: 'image', url: p3, name: 'breakfast.jpg', title: '', duration: 10 }] }],
      rules: [{ playlist: 'p3', target: '', days: [], from: '08:00', to: '11:00' }],
      defaultPlaylist: 'p1', layout: 'split', sidePlaylist: 'p2', sideFit: 'cover', fit: 'cover', clock: true, header: true,
      title: 'Demo Store', showGroup: true, headColor: '#0b5cab', noticeColor: '#ffcc00',
      notice: 'আজ সব পণ্যে ১০% ছাড়\nনতুন শাখা খুলেছে গুলশানে',
      power: { enabled: true, off: '22:00', on: '08:00' }, showNumber: false,
      // a custom layout (two playlists, clock, countdown, QR) for screen 2
      layouts: [{ id: 'cl1', name: 'Demo layout', orient: 'landscape', bg: '#000000', zones: [
        { id: 'z1', kind: 'playlist', x: 0, y: 0, w: 68, h: 100, playlist: 'auto' },
        { id: 'z2', kind: 'playlist', x: 68, y: 0, w: 32, h: 62, playlist: 'p2' },
        { id: 'z3', kind: 'countdown', x: 68, y: 62, w: 32, h: 22, until: '2027-01-01T00:00', text: 'অফার শেষ হবে', color: '#ffffff', bg: '#c4161f' },
        { id: 'z4', kind: 'qr', x: 68, y: 84, w: 32, h: 16, url: 'https://www.daraz.com.bd/', color: '#ffffff', bg: '#0b2a5b' },
        { id: 'z5', kind: 'clock', x: 2, y: 3, w: 20, h: 14, z: 1, color: '#ffffff' }] }],
      screens: { '2': { layout: 'custom:cl1' } }
    }) } });
  return (await call('GET', '/api/me')).hotel.code;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const code = await seed();
  const browser = await chromium.launch();
  for (const lang of ['bn', 'en']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1.5 });
    await ctx.addInitScript((l) => localStorage.setItem('admin.lang', l), lang);
    const p = await ctx.newPage();
    const shot = async (name, loc) => { await loc.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await loc.screenshot({ path: path.join(OUT, `${lang}-${name}.png`) }); };
    await p.goto(B + '/admin/');
    await p.waitForTimeout(800);
    await shot('login', p.locator('#login'));
    await p.fill('input[name=username]', USER); await p.fill('input[name=password]', PASS);
    await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
    await shot('dashboard', p.locator('#page'));
    await p.goto(B + '/admin/#signage'); await p.waitForTimeout(2500);
    const card = (sel) => p.locator('.card', { has: p.locator(sel) }).first();
    await shot('playlist', p.locator('.pl-card').first());
    await shot('schedule', card('#rules'));
    await shot('layout', card('.sg-layouts'));
    await shot('settings', card('#sg-clock'));
    await shot('power', card('#pw-on'));
    await shot('save', p.locator('#sg-save').locator('xpath=..'));
    await shot('screens', p.locator('#screens'));
    await shot('reports', p.locator('#sg-reports'));
    await p.locator('.cl-zone.cl-countdown').click(); await p.waitForTimeout(300);
    await shot('custom', p.locator('#cl-card'));
    await p.locator('details.sg-extra > summary').click(); await p.waitForTimeout(300);
    await shot('products', p.locator('details.sg-extra'));
    await p.goto(B + '/admin/#tv'); await p.waitForTimeout(1800);
    await shot('tvpage', p.locator('#page'));
    await ctx.close();
  }
  // what the screen shows: split layout with Section-1, Section-2 and Scroll
  const tv = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  await tv.goto(`${B}/tv/?room=1&hotel=${code}`); await tv.waitForTimeout(4000);
  await tv.screenshot({ path: path.join(OUT, 'tv-split.png') });
  const tv2 = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  await tv2.goto(`${B}/tv/?room=2&hotel=${code}`); await tv2.waitForTimeout(4000);
  await tv2.screenshot({ path: path.join(OUT, 'tv-custom.png') });
  await call('POST', '/api/tv/command', { rooms: ['1'], command: 'identify' });
  await tv.waitForTimeout(1500);
  await tv.screenshot({ path: path.join(OUT, 'tv-identify.png') });
  await browser.close();
  console.log('done', fs.readdirSync(OUT).length, 'pictures');
})().catch((e) => { console.error(e); process.exit(1); });
