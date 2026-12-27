import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import WebSocket from 'ws';
import { createServer, freeDiskSpace } from '../src/server.js';
import { sha256 } from '../src/util.js';

let srv, base, cookie = '';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoteltv-'));

before(async () => {
  srv = createServer({ dataDir, noBackup: true, adminCidrs: '', tvCidrs: '', tvTokens: false }); // TV tokens: own test below
  await new Promise((r) => srv.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.server.address().port}`;
});
after(async () => { await srv.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

async function call(method, p, body) {
  const r = await fetch(base + p, {
    method, headers: { 'Content-Type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined
  });
  const sc = r.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return { status: r.status, body: await r.json().catch(() => null) };
}

test('staff API needs login', async () => {
  assert.equal((await call('GET', '/api/dashboard')).status, 401);
  assert.equal((await call('POST', '/api/login', { username: 'admin', password: 'wrong' })).status, 401);
  const ok = await call('POST', '/api/login', { username: 'admin', password: 'admin123' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.role, 'superadmin');
  const me = await call('GET', '/api/me');
  assert.equal(me.body.hotel.name, 'ডেমো হোটেল'); // only one hotel: the super admin starts inside it
});

test('check-in reaches the TV over WebSocket, check-out resets it', async () => {
  const ws = new WebSocket(base.replace('http', 'ws') + '/ws/tv?room=101&device=tv-101&version=1.0.0');
  const msgs = [];
  ws.on('message', (m) => msgs.push(JSON.parse(m)));
  await new Promise((r) => ws.on('open', r));
  const waitFor = async (pred) => {
    for (let i = 0; i < 50; i++) { const m = msgs.find(pred); if (m) return m; await new Promise((r) => setTimeout(r, 20)); }
    throw new Error('message not received');
  };
  const first = await waitFor((m) => m.type === 'state');
  assert.equal(first.state.guest, null);

  const ci = await call('POST', '/api/checkin', { room: '101', guestName: 'Rahman', language: 'en', checkoutAt: new Date(Date.now() + 86400000).toISOString() });
  assert.equal(ci.status, 200);
  assert.equal(ci.body.tvOnline, true);
  const named = await waitFor((m) => m.type === 'state' && m.state.guest?.name === 'Rahman');
  assert.equal(named.state.guest.language, 'en');

  const dash = await call('GET', '/api/dashboard');
  assert.equal(dash.body.rooms.find((r) => r.number === '101').tv, 'online');
  // a screen reports how many playlist files it has stored; only numbers reach the dashboard
  ws.send(JSON.stringify({ type: 'status', now: 'a', itemType: 'video', power: 'on', cache: { total: 9, done: '7', mb: 812.6, freeMb: -5, evil: '<x>' } }));
  let cache = null;
  for (let i = 0; i < 50 && !cache; i++) { await new Promise((r) => setTimeout(r, 20)); cache = (await call('GET', '/api/dashboard')).body.rooms.find((r) => r.number === '101').screen?.cache; }
  assert.deepEqual(cache, { total: 9, done: 7, mb: 812, freeMb: 0 });
  // how many videos the screen plays at once (measured limit, the decoders' own number), numbers only, capped
  ws.send(JSON.stringify({ type: 'status', now: 'a', power: 'on', vid: { zones: 3, playing: '2', limit: 2, dec: 999, evil: '<x>' } }));
  let vid = null;
  for (let i = 0; i < 50 && !vid; i++) { await new Promise((r) => setTimeout(r, 20)); vid = (await call('GET', '/api/dashboard')).body.rooms.find((r) => r.number === '101').screen?.vid; }
  assert.deepEqual(vid, { zones: 3, playing: 2, limit: 2, dec: 64 });
  // the picture now showing, for the dashboard card: only uploads or https links pass
  for (const [th, want] of [['/uploads/menu-1.jpg', '/uploads/menu-1.jpg'], ['javascript:alert(1)', ''], ['https://cdn.example.com/a b.jpg', '']]) {
    ws.send(JSON.stringify({ type: 'status', now: 'b', itemType: 'image', thumb: th, power: 'on' }));
    let got;
    for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 20)); const sc = (await call('GET', '/api/dashboard')).body.rooms.find((r) => r.number === '101').screen; if (sc && sc.now === 'b' && sc.thumb === want) { got = sc.thumb; break; } }
    assert.equal(got, want, th);
    ws.send(JSON.stringify({ type: 'status', now: 'c', power: 'on' }));
  }
  ws.send(JSON.stringify({ type: 'status', now: 'd', pl: 'Lunch menu', power: 'on' }));
  let pl = null;
  for (let i = 0; i < 50 && pl !== 'Lunch menu'; i++) { await new Promise((r) => setTimeout(r, 20)); pl = (await call('GET', '/api/dashboard')).body.rooms.find((r) => r.number === '101').screen?.pl; }
  assert.equal(pl, 'Lunch menu', 'the playlist or layout name reaches the dashboard');

  // order from the TV, twice with the same clientId (outbox retry) → one order
  const item = named.state.menu[0];
  const o1 = await call('POST', '/api/tv/orders', { room: '101', items: [{ id: item.id, qty: 2 }], clientId: 'c-1' });
  const o2 = await call('POST', '/api/tv/orders', { room: '101', items: [{ id: item.id, qty: 2 }], clientId: 'c-1' });
  assert.equal(o1.status, 200);
  assert.equal(o2.body.duplicate, true);
  assert.equal(o1.body.order.total, item.price * 2);

  await call('POST', `/api/orders/${o1.body.order.id}/status`, { status: 'preparing' });
  await waitFor((m) => m.type === 'state' && m.state.orders[0]?.status === 'preparing');

  const pre = await call('GET', '/api/checkout/101');
  assert.equal(pre.body.total, item.price * 2);
  const co = await call('POST', '/api/checkout', { room: '101' });
  assert.equal(co.status, 200);
  assert.equal(co.body.billedOrders.length, 1);
  const cmd = await waitFor((m) => m.type === 'command' && m.command === 'clearGuestData');
  assert.ok(cmd.args.packages.includes('com.netflix.ninja'));
  await waitFor((m) => m.type === 'state' && m.state.guest === null && msgs.indexOf(m) > msgs.indexOf(cmd) - 1);
  ws.close();
});

test('notices are targeted by floor and time window', async () => {
  const soon = new Date(Date.now() + 3600000).toISOString();
  await call('POST', '/api/notices', { targetType: 'floor', target: '2', style: 'ticker', textBn: 'দ্বিতীয় তলায় পানি বন্ধ' });
  await call('POST', '/api/notices', { targetType: 'all', style: 'popup', textBn: 'পরে আসবে', startsAt: soon });
  const s201 = srv.roomState(1, '201');
  const s101 = srv.roomState(1, '101');
  assert.equal(s201.notices.length, 1);
  assert.equal(s101.notices.length, 0);
});

test('TV PIN can be changed and the guest screen hash matches', async () => {
  assert.equal((await call('PUT', '/api/tv/settings', { pin: '1234' })).status, 400);
  assert.equal((await call('PUT', '/api/tv/settings', { pin: '4821', maxVolume: 60 })).status, 200);
  const st = srv.roomState(1, '101').tv;
  assert.equal(st.maxVolume, 60);
  assert.equal(st.pinHash, sha256(st.pinSalt + '4821'));

  // the sha256 inside tv.js must agree with Node's
  const src = fs.readFileSync(new URL('../public/tv/tv.js', import.meta.url), 'utf8');
  const el = () => ({ classList: { add() {}, remove() {}, contains: () => true, toggle() {} }, style: { setProperty() {} }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], appendChild() {} });
  const sandbox = {
    window: {}, location: { protocol: 'http:', origin: 'http://x', search: '?room=101', reload() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, documentElement: {}, activeElement: null },
    navigator: { userAgent: 'test' }, URLSearchParams, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    fetch: () => Promise.reject(new Error('offline')), WebSocket: function () { throw new Error('no ws'); }, Promise, JSON, Math, Date, encodeURIComponent, unescape
  };
  vm.runInNewContext(src, sandbox);
  for (const s of ['', 'abc', st.pinSalt + '4821', 'বাংলা']) assert.equal(sandbox.window.HotelTV._sha256(s), sha256(s));
});

test('kitchen role cannot change TV settings', async () => {
  await call('POST', '/api/users', { username: 'kitchen1', role: 'kitchen', password: 'secret12' });
  const keep = cookie;
  cookie = '';
  await call('POST', '/api/login', { username: 'kitchen1', password: 'secret12' });
  assert.equal((await call('PUT', '/api/tv/settings', { maxVolume: 50 })).status, 403);
  assert.equal((await call('GET', '/api/orders')).status, 200);
  cookie = keep;
});

test('admin panel can be limited to the staff network', async () => {
  const s2 = createServer({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'hoteltv2-')), noBackup: true, adminCidrs: '10.9.0.0/16', tvCidrs: '' });
  await new Promise((r) => s2.server.listen(0, '127.0.0.1', r));
  const b2 = `http://127.0.0.1:${s2.server.address().port}`;
  // localhost is always allowed (the server's own console)
  assert.equal((await fetch(b2 + '/admin/')).status, 200);
  await s2.close();
});

test('hotels are isolated from each other', async () => {
  const keep = cookie;
  const created = await call('POST', '/api/hotels', { name: 'Sea View', rooms: '101-103', managerUsername: 'seaview', managerPassword: 'sea12345' });
  assert.equal(created.status, 200);
  const code = created.body.hotel.code;
  assert.match(code, /^[A-Z2-9]{6}$/);

  // With two hotels a TV must say which hotel it belongs to.
  const noCode = await fetch(`${base}/api/tv/state?room=101&device=x`);
  assert.equal(noCode.status, 400);
  const wrong = await fetch(`${base}/api/tv/state?room=101&device=x&hotel=ZZZZZZ`);
  assert.equal(wrong.status, 404);

  // Room 101 exists in both hotels, independently.
  cookie = '';
  await call('POST', '/api/login', { username: 'seaview', password: 'sea12345' });
  const me = await call('GET', '/api/me');
  assert.equal(me.body.hotel.name, 'Sea View');
  assert.equal(me.body.user.role, 'manager');
  await call('POST', '/api/checkin', { room: '101', guestName: 'Karim' });
  const dash = await call('GET', '/api/dashboard');
  assert.deepEqual(dash.body.rooms.map((r) => r.number), ['101', '102', '103']);
  assert.equal((await call('GET', '/api/hotels')).status, 403); // owners cannot see other hotels
  assert.equal((await call('GET', '/api/notices')).body.notices.length, 0); // the demo hotel's notices stay there

  const tvB = await (await fetch(`${base}/api/tv/state?room=101&device=tvB&hotel=${code}`)).json();
  assert.equal(tvB.guest.name, 'Karim');
  assert.equal(tvB.hotelName, 'Sea View');
  const demoCode = (await (async () => { cookie = keep; return call('GET', '/api/hotels'); })()).body.hotels.find((h) => h.name === 'ডেমো হোটেল').code;
  const tvA = await (await fetch(`${base}/api/tv/state?room=101&device=tvA&hotel=${demoCode}`)).json();
  assert.equal(tvA.guest, null); // the demo hotel's room 101 is still empty

  // An order from hotel B's TV cannot use hotel A's menu items.
  const aItem = tvA.menu[0].id;
  const bad = await fetch(`${base}/api/tv/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hotel: code, room: '101', items: [{ id: aItem, qty: 1 }] }) });
  assert.equal(bad.status, 400);

  // Switching a hotel off locks out its owner and its TVs.
  const hid = created.body.hotel.id;
  assert.equal((await call('PUT', `/api/hotels/${hid}`, { active: false })).status, 200);
  assert.equal((await fetch(`${base}/api/tv/state?room=101&device=tvB&hotel=${code}`)).status, 403);
  cookie = '';
  assert.equal((await call('POST', '/api/login', { username: 'seaview', password: 'sea12345' })).status, 403);
  cookie = keep;

  // The super admin can enter a hotel and work inside it.
  await call('PUT', `/api/hotels/${hid}`, { active: true });
  assert.equal((await call('POST', `/api/hotels/${hid}/enter`)).status, 200);
  assert.equal((await call('GET', '/api/me')).body.hotel.name, 'Sea View');
  assert.equal((await call('GET', '/api/dashboard')).body.rooms.length, 3);
});

test('an old single-hotel database is migrated into hotel #1', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoteltv-old-'));
  const old = new DatabaseSync(path.join(dir, 'hotel.db'));
  old.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL DEFAULT '',
      pass_hash TEXT NOT NULL, role TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL);
    CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE rooms (number TEXT PRIMARY KEY, floor TEXT NOT NULL DEFAULT '', guest_name TEXT, language TEXT NOT NULL DEFAULT 'bn', checkin_at INTEGER, checkout_at INTEGER);
    CREATE TABLE devices (id TEXT PRIMARY KEY, room TEXT, ip TEXT, version TEXT, model TEXT, last_seen INTEGER);
    CREATE TABLE offline_minutes (day TEXT NOT NULL, room TEXT NOT NULL, minutes INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, room));
    CREATE TABLE notices (id INTEGER PRIMARY KEY AUTOINCREMENT, target_type TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', style TEXT NOT NULL,
      text_bn TEXT NOT NULL DEFAULT '', text_en TEXT NOT NULL DEFAULT '', starts_at INTEGER, ends_at INTEGER, created_by TEXT, created_at INTEGER NOT NULL);
    CREATE TABLE menu_items (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL DEFAULT '', name_bn TEXT NOT NULL, name_en TEXT NOT NULL DEFAULT '',
      description_bn TEXT NOT NULL DEFAULT '', description_en TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL DEFAULT 0, image TEXT, available INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE orders (id INTEGER PRIMARY KEY AUTOINCREMENT, client_id TEXT UNIQUE, room TEXT NOT NULL, guest_name TEXT, items TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
      total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new', billed INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, username TEXT, action TEXT NOT NULL, detail TEXT);
    CREATE TABLE alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, room TEXT, kind TEXT NOT NULL, message TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0);`);
  old.prepare("INSERT INTO users (username, pass_hash, role, created_at) VALUES ('admin', ?, 'manager', 1)").run('scrypt$x$y');
  old.prepare("INSERT INTO users (username, pass_hash, role, created_at) VALUES ('desk', ?, 'reception', 1)").run('scrypt$x$y');
  old.prepare("INSERT INTO rooms (number, floor, guest_name) VALUES ('101', '1', 'Rahim')").run();
  old.prepare("INSERT INTO kv (key, value) VALUES ('content', ?)").run(JSON.stringify({ hotelName: { bn: 'পুরোনো হোটেল', en: 'Old' } }));
  old.prepare("INSERT INTO kv (key, value) VALUES ('tv', ?)").run(JSON.stringify({ pinSalt: 's', pinHash: 'h', combo: [], maxVolume: 70, clearPackages: [] }));
  old.close();

  const s3 = createServer({ dataDir: dir, noBackup: true, adminCidrs: '', tvCidrs: '' });
  const hotels = s3.db.prepare('SELECT * FROM hotels').all();
  assert.equal(hotels.length, 1);
  assert.equal(hotels[0].name, 'পুরোনো হোটেল');
  assert.equal(s3.db.prepare("SELECT role, hotel_id FROM users WHERE username = 'admin'").get().role, 'superadmin');
  assert.equal(s3.db.prepare("SELECT hotel_id FROM users WHERE username = 'desk'").get().hotel_id, 1);
  assert.equal(s3.roomState(1, '101').guest.name, 'Rahim');
  assert.equal(s3.roomState(1, '101').tv.maxVolume, 70);
  await new Promise((r) => s3.server.listen(0, '127.0.0.1', r));
  await s3.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('invoices: created at check-out and by hand, numbered per hotel', async () => {
  // back to the demo hotel as the super admin
  const hotels = (await call('GET', '/api/hotels')).body.hotels;
  const demo = hotels.find((h) => h.name === 'ডেমো হোটেল');
  await call('POST', `/api/hotels/${demo.id}/enter`);
  await call('POST', '/api/checkin', { room: '102', guestName: 'Nusrat' });
  const st = srv.roomState(demo.id, '102');
  const dish = st.menu[0];
  await fetch(`${base}/api/tv/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hotel: demo.code, room: '102', items: [{ id: dish.id, qty: 3 }], clientId: 'inv-1' }) });

  const draft = await call('GET', '/api/invoice-draft?room=102');
  assert.equal(draft.body.lines[0].qty, 3);

  const manual = await call('POST', '/api/invoices', { room: '102', extra: [{ desc: 'রুম ভাড়া', qty: 2, price: 3500 }], discount: 500, note: 'test' });
  assert.equal(manual.status, 200);
  const inv = manual.body.invoice;
  assert.equal(inv.subtotal, dish.price * 3 + 7000);
  assert.equal(inv.total, inv.subtotal - 500);
  assert.match(inv.label, /^INV-\d{4}-\d{4}$/);
  assert.equal(inv.guest_name, 'Nusrat');

  // orders put on an invoice are billed, so check-out has nothing left and makes no second invoice
  const co = await call('POST', '/api/checkout', { room: '102' });
  assert.equal(co.body.invoice, null);

  // a fresh order then check-out → automatic invoice with the next number
  await call('POST', '/api/checkin', { room: '102', guestName: 'Tanvir' });
  await fetch(`${base}/api/tv/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hotel: demo.code, room: '102', items: [{ id: dish.id, qty: 1 }], clientId: 'inv-2' }) });
  const co2 = await call('POST', '/api/checkout', { room: '102' });
  assert.equal(co2.body.invoice.total, dish.price);
  assert.equal(co2.body.invoice.number, inv.number + 1);

  const list = (await call('GET', '/api/invoices')).body.invoices;
  assert.ok(list.length >= 2);
  assert.ok(list.every((i) => i.hotel_id === demo.id));
  assert.equal((await call('POST', '/api/invoices', { room: '103' })).status, 400); // nothing to bill
});

test('text fonts for signage slides are served from the server itself, and the TV page knows each one', async () => {
  const css = await (await fetch(base + '/tv/fonts/fonts.css')).text();
  const files = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(files.length >= 16, 'a file for every font');
  assert.ok(!/https?:/.test(css), 'no font is loaded from another site (TVs without internet, old WebViews)');
  const r = await fetch(base + '/tv/fonts/' + files[0]);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type') || '', /font\/woff2/);
  const tv = fs.readFileSync(new URL('../tv-src/tv.js', import.meta.url), 'utf8');
  const families = [...new Set([...css.matchAll(/font-family: '([^']+)'/g)].map((m) => m[1]))];
  for (const f of families) assert.ok(tv.includes(`'${f}'`), `tv.js TEXT_FONTS has ${f}`);
});

test('the guest screen is built for old TV WebViews (Chrome 51) and up to date', async () => {
  const { execFileSync } = await import('node:child_process');
  const acorn = await import('acorn');
  const built = fs.readFileSync(new URL('../public/tv/tv.js', import.meta.url), 'utf8');
  // plain ES2015 syntax only: no async/await, object spread, optional chaining …
  assert.doesNotThrow(() => acorn.parse(built, { ecmaVersion: 2015 }));
  const css = fs.readFileSync(new URL('../public/tv/tv.css', import.meta.url), 'utf8');
  assert.ok(!/\binset\s*:/.test(css), 'inset is not supported before Chrome 87');
  // public/tv must be the output of tv-src (run "npm run build:tv" after editing tv-src)
  const esbuild = new URL('../node_modules/.bin/esbuild', import.meta.url).pathname;
  const fresh = execFileSync(esbuild, [new URL('../tv-src/tv.js', import.meta.url).pathname, '--bundle', '--format=iife', '--target=chrome51', '--log-level=error'], { encoding: 'utf8' });
  assert.equal(built.slice(built.indexOf('\n') + 1).trim(), fresh.trim(), 'public/tv/tv.js is stale: run npm run build:tv');
});

test('subscription: payments extend the period, an expired hotel is blocked but its TVs keep working', async () => {
  const superCookie = cookie;
  const made = await call('POST', '/api/hotels', { name: 'Sub Hotel', rooms: '101-102', managerUsername: 'subowner', managerPassword: 'secret12', fee: 2500, plan: 'Standard', trialDays: 3 });
  assert.equal(made.status, 200);
  const id = made.body.hotel.id, code = made.body.hotel.code;
  let h = (await call('GET', '/api/hotels')).body.hotels.find((x) => x.id === id);
  assert.equal(h.license.status, 'due');
  assert.equal(h.license.fee, 2500);
  const before = h.license.paidUntil;

  const pay = await call('POST', `/api/hotels/${id}/payments`, { amount: 2500, months: 1, note: 'bKash TX1' });
  assert.equal(pay.status, 200);
  assert.ok(pay.body.license.paidUntil >= before + 27 * 86400000, 'one month added after the old end date');
  assert.equal(pay.body.license.status, 'ok');
  const hist = await call('GET', `/api/hotels/${id}/payments`);
  assert.equal(hist.body.payments.length, 1);
  assert.equal(hist.body.payments[0].note, 'bKash TX1');

  // Ended 10 days ago: past the grace period.
  const ago = (d) => new Date(Date.now() - d * 86400000 + 6 * 3600000).toISOString().slice(0, 10);
  assert.equal((await call('PUT', `/api/hotels/${id}`, { paidUntil: ago(10) })).status, 200);
  cookie = '';
  assert.equal((await call('POST', '/api/login', { username: 'subowner', password: 'secret12' })).status, 200);
  const me = await call('GET', '/api/me');
  assert.equal(me.body.license.status, 'expired');
  const dash = await call('GET', '/api/dashboard');
  assert.equal(dash.status, 402);
  assert.ok(dash.body.expired);
  const st = await call('GET', `/api/tv/state?hotel=${code}&room=101`);
  assert.equal(st.status, 200, 'the guest screen still loads');
  assert.equal(st.body.license.ordersOff, true);
  const menuId = st.body.menu[0].id;
  assert.equal((await call('POST', '/api/tv/orders', { hotel: code, room: '101', items: [{ id: menuId, qty: 1 }] })).status, 400);

  // Ended 2 days ago: grace period, everything still works.
  cookie = superCookie;
  await call('PUT', `/api/hotels/${id}`, { paidUntil: ago(2) });
  cookie = '';
  await call('POST', '/api/login', { username: 'subowner', password: 'secret12' });
  assert.equal((await call('GET', '/api/me')).body.license.status, 'grace');
  assert.equal((await call('GET', '/api/dashboard')).status, 200);
  cookie = superCookie;
  assert.equal((await call('PUT', `/api/hotels/${id}`, { paidUntil: '' })).status, 200);
  h = (await call('GET', '/api/hotels')).body.hotels.find((x) => x.id === id);
  assert.equal(h.license.paidUntil, null, 'empty date = no limit');
});

test('guest phone: QR key works only for this stay; the bill has room rent and orders', async () => {
  const demo = (await call('GET', '/api/hotels')).body.hotels.find((x) => x.name === 'ডেমো হোটেল');
  await call('POST', `/api/hotels/${demo.id}/enter`);
  assert.equal((await call('POST', '/api/checkin', { room: '102', guestName: 'Karim', rate: 3000 })).status, 200);
  const st = (await call('GET', `/api/tv/state?hotel=${demo.code}&room=102`)).body;
  assert.equal(st.bill.lines[0].kind, 'room');
  assert.equal(st.bill.total, 3000);
  assert.ok(st.menuUrl.startsWith('/m/?'));
  const q = new URLSearchParams(st.menuUrl.split('?')[1]);

  const g = await call('GET', '/api/guest/state?' + q);
  assert.equal(g.status, 200);
  assert.equal(g.body.guestName, 'Karim');
  assert.equal(g.body.bill.total, 3000);
  const bad = new URLSearchParams(q); bad.set('k', 'x'.repeat(20));
  assert.equal((await call('GET', '/api/guest/state?' + bad)).status, 403);

  const item = g.body.menu.find((m) => m.available);
  const o = await call('POST', '/api/guest/orders', { ...Object.fromEntries(q), items: [{ id: item.id, qty: 2 }], clientId: 'abc' });
  assert.equal(o.status, 200);
  assert.equal(o.body.order.total, item.price * 2);
  const again = await call('POST', '/api/guest/orders', { ...Object.fromEntries(q), items: [{ id: item.id, qty: 2 }], clientId: 'abc' });
  assert.ok(again.body.duplicate, 'a retried order is not placed twice');
  assert.equal((await call('GET', '/api/guest/state?' + q)).body.bill.total, 3000 + item.price * 2);

  const co = await call('POST', '/api/checkout', { room: '102' });
  assert.equal(co.body.invoice.total, 3000 + item.price * 2, 'invoice = room rent + orders');
  assert.ok(co.body.invoice.lines.some((l) => l.kind === 'room'));
  assert.equal((await call('GET', '/api/guest/state?' + q)).status, 403, 'QR stops working after check-out');
  const page = await fetch(base + '/m/');
  assert.equal(page.status, 200);
});

test('super admin can download a full backup (database + images) while the server keeps running', async () => {
  const zlib = await import('node:zlib');
  const r = await fetch(base + '/api/backup', { headers: { cookie } });
  assert.equal(r.status, 200);
  const tar = zlib.gunzipSync(Buffer.from(await r.arrayBuffer()));
  const names = [];
  for (let off = 0; off + 512 <= tar.length;) {
    const name = tar.subarray(off, off + 100).toString().replace(/\0.*$/s, '');
    if (!name) break;
    const size = parseInt(tar.subarray(off + 124, off + 136).toString(), 8);
    names.push(name);
    if (name === 'hotel.db') assert.equal(tar.subarray(off + 512, off + 512 + 15).toString(), 'SQLite format 3');
    off += 512 + Math.ceil(size / 512) * 512;
  }
  assert.ok(names.includes('hotel.db') && names.includes('backup.json'), names.join());
  assert.equal((await call('GET', '/health')).status, 200);
  const list = await call('GET', '/api/backups');
  assert.ok(list.body.lastDownload > 0);
  const saved = cookie; cookie = '';
  await call('POST', '/api/login', { username: 'subowner', password: 'secret12' });
  assert.equal((await fetch(base + '/api/backup', { headers: { cookie } })).status, 403, 'hotel owners cannot download everyone\'s data');
  cookie = saved;
});

/** A minimal APK: a stored zip holding a binary AndroidManifest.xml with package and version. */
function fakeApk(pkg, versionCode, versionName) {
  const strs = ['manifest', 'package', 'versionCode', 'versionName', pkg, versionName];
  const enc = strs.map((t) => { const b = Buffer.alloc(2 + t.length * 2 + 2); b.writeUInt16LE(t.length, 0); b.write(t, 2, 'utf16le'); return b; });
  const offs = []; let o = 0; for (const e of enc) { offs.push(o); o += e.length; }
  let data = Buffer.concat(enc); if (data.length % 4) data = Buffer.concat([data, Buffer.alloc(4 - (data.length % 4))]);
  const sp = Buffer.alloc(28 + offs.length * 4);
  sp.writeUInt16LE(0x0001, 0); sp.writeUInt16LE(28, 2); sp.writeUInt32LE(sp.length + data.length, 4);
  sp.writeUInt32LE(strs.length, 8); sp.writeUInt32LE(0, 12); sp.writeUInt32LE(0, 16); sp.writeUInt32LE(sp.length, 20); sp.writeUInt32LE(0, 24);
  offs.forEach((v, i) => sp.writeUInt32LE(v, 28 + i * 4));
  const pool = Buffer.concat([sp, data]);
  const resMap = Buffer.alloc(8 + 12); resMap.writeUInt16LE(0x0180, 0); resMap.writeUInt16LE(8, 2); resMap.writeUInt32LE(resMap.length, 4);
  resMap.writeUInt32LE(0, 8); resMap.writeUInt32LE(0, 12); resMap.writeUInt32LE(0x0101021b, 16); // [manifest, package, versionCode]
  const attr = (name, raw, type, val) => { const a = Buffer.alloc(20); a.writeInt32LE(-1, 0); a.writeUInt32LE(name, 4); a.writeInt32LE(raw, 8); a.writeUInt16LE(8, 12); a[15] = type; a.writeUInt32LE(val >>> 0, 16); return a; };
  const attrs = Buffer.concat([attr(1, 4, 0x03, 4), attr(2, -1, 0x10, versionCode), attr(3, 5, 0x03, 5)]);
  const el = Buffer.alloc(36); el.writeUInt16LE(0x0102, 0); el.writeUInt16LE(16, 2); el.writeUInt32LE(36 + attrs.length, 4);
  el.writeInt32LE(-1, 16); el.writeUInt32LE(0, 20); el.writeUInt16LE(20, 24); el.writeUInt16LE(20, 26); el.writeUInt16LE(3, 28);
  const body = Buffer.concat([pool, resMap, el, attrs]);
  const head = Buffer.alloc(8); head.writeUInt16LE(0x0003, 0); head.writeUInt16LE(8, 2); head.writeUInt32LE(8 + body.length, 4);
  const xml = Buffer.concat([head, body]);
  const name = Buffer.from('AndroidManifest.xml');
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt32LE(xml.length, 18); local.writeUInt32LE(xml.length, 22); local.writeUInt16LE(name.length, 26);
  const pad = Buffer.alloc(1500, 7); // an APK is never tiny
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt32LE(xml.length, 20); cen.writeUInt32LE(xml.length, 24); cen.writeUInt16LE(name.length, 28); cen.writeUInt32LE(0, 42);
  const cdStart = 30 + name.length + xml.length + pad.length;
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + name.length, 12); end.writeUInt32LE(cdStart, 16);
  return Buffer.concat([local, name, xml, pad, cen, name, end]);
}

test('the phone setup tool is served as plain text', async () => {
  for (const f of ['install.sh', 'atithi-tv.sh']) {
    const r = await fetch(base + '/setup/' + f);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /text\/plain/);
    assert.match(await r.text(), /^#!\/data\/data\/com.termux/);
  }
});

test('each app has its own APK slot, read from the APK itself; the update command carries both', async () => {
  const up = (buf, q = '') => fetch(`${base}/api/tv/apk${q}`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/octet-stream' }, body: buf });
  // the typed brand / versionCode of old admin pages are ignored: the APK says what it is
  const r1 = await up(fakeApk('com.rangs.hotelmode', 15, '1.5'), '?brand=atithi&versionCode=2');
  assert.equal(r1.status, 200, await r1.clone().text());
  assert.equal((await r1.json()).brand, 'rangs');
  let s = (await call('GET', '/api/tv/settings')).body;
  assert.equal(s.apks.rangs.versionCode, 15);
  assert.equal(s.apks.rangs.versionName, '1.5');
  assert.equal(s.apks.rangs.url, '/apk/rangs-hotel-tv.apk');
  assert.equal(s.apks.atithi, null, 'uploading the Rangs APK leaves the Atithi slot alone');
  assert.equal((await up(fakeApk('com.atithitv.launcher', 16, '1.6'))).status, 200);
  s = (await call('GET', '/api/tv/settings')).body;
  assert.equal(s.apks.atithi.versionCode, 16);
  assert.equal(s.apks.rangs.versionCode, 15);
  assert.equal((await up(fakeApk('com.rangs.hotelmode', 14, '1.4'))).status, 400, 'an older version does not replace a newer one');
  assert.equal((await up(fakeApk('com.example.other', 99, '9'))).status, 400, 'another app is refused');
  assert.equal((await up(Buffer.concat([Buffer.from('PK'), Buffer.alloc(2000, 1)]))).status, 400, 'not readable as an APK');
  assert.equal((await fetch(base + '/apk/rangs-hotel-tv.apk')).status, 200);
  // Atithi Signage has its own slot and its own version numbers
  const sgUp = await up(fakeApk('com.atithitv.signage', 1, '1.0.0'));
  assert.equal(sgUp.status, 200, await sgUp.clone().text());
  assert.equal((await sgUp.json()).brand, 'signage');
  s = (await call('GET', '/api/tv/settings')).body;
  assert.equal(s.apks.signage.url, '/apk/atithi-signage.apk');
  assert.equal(s.apks.atithi.versionCode, 16, 'the signage APK leaves the Atithi slot alone');
  assert.equal((await fetch(base + '/apk/atithi-signage.apk')).status, 200);
  const r = await call('POST', '/api/tv/command', { rooms: ['101'], command: 'update' });
  assert.equal(r.status, 200);
});

test('signage media: R2 is off unless configured; a presigned upload is refused then', async () => {
  assert.deepEqual((await call('GET', '/api/media/cloud')).body, { configured: false, maxMb: 200 });
  assert.equal((await call('POST', '/api/media/presign', { type: 'video/mp4', size: 1000 })).status, 400);
});

// the entries of a stored (uncompressed) ZIP: name → bytes
function unzipEntries(zbuf) {
  const eocd = zbuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zbuf.readUInt16LE(eocd + 10);
  const entries = {};
  for (let i = 0, p = zbuf.readUInt32LE(eocd + 16); i < count; i++) {
    const size = zbuf.readUInt32LE(p + 24), nlen = zbuf.readUInt16LE(p + 28), elen = zbuf.readUInt16LE(p + 30), clen = zbuf.readUInt16LE(p + 32), at = zbuf.readUInt32LE(p + 42);
    const name = zbuf.slice(p + 46, p + 46 + nlen).toString();
    const ln = zbuf.readUInt16LE(at + 26), le = zbuf.readUInt16LE(at + 28);
    entries[name] = zbuf.slice(at + 30 + ln + le, at + 30 + ln + le + size);
    p += 46 + nlen + elen + clen;
  }
  return entries;
}

test('signage and showroom accounts: type on the TV state, media upload, hotel-only pages blocked by nothing', async () => {
  const made = await call('POST', '/api/hotels', { name: 'Cafe Screens', kind: 'signage', rooms: '1-3' });
  assert.equal(made.status, 200);
  assert.equal(made.body.hotel.kind, 'signage');
  assert.equal((await call('POST', '/api/hotels', { name: 'x', kind: 'nope' })).status, 400);
  const st = await call('GET', `/api/tv/state?hotel=${made.body.hotel.code}&room=1`);
  assert.equal(st.body.kind, 'signage');
  assert.equal(st.body.menu.length, 0, 'no sample room-service menu for signage');
  await call('POST', `/api/hotels/${made.body.hotel.id}/enter`);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(300, 7)]);
  const up = await fetch(base + '/api/upload-media', { method: 'POST', headers: { cookie, 'Content-Type': 'video/mp4' }, body: png });
  const body = await up.json();
  assert.equal(up.status, 200);
  assert.equal(body.type, 'video');
  assert.equal((await fetch(base + body.url)).status, 200);
  const bad = await fetch(base + '/api/upload-media', { method: 'POST', headers: { cookie, 'Content-Type': 'application/zip' }, body: png });
  assert.equal(bad.status, 400);
  await call('PUT', '/api/content', { content: { signage: { playlists: [{ id: 'p1', name: 'a', items: [{ type: 'video', url: body.url }] }], defaultPlaylist: 'p1' } } });
  const st2 = await call('GET', `/api/tv/state?hotel=${made.body.hotel.code}&room=1`);
  assert.equal(st2.body.content.signage.playlists[0].items[0].url, body.url);
  // a custom layout zone can hold different content per screen / group; the TV gets it unchanged
  const per = { 1: { playlist: 'p1' }, 2: { url: 'https://example.com/2', text: 'two' }, Gulshan: { text: 'g' } };
  await call('PUT', '/api/content', { content: { signage: { layout: 'custom:L1', layouts: [{ id: 'L1', name: 'x', orient: 'portrait', zones: [{ id: 'q', kind: 'qr', x: 0, y: 0, w: 50, h: 50, url: 'https://example.com', per }] }] } } });
  const st3 = await call('GET', `/api/tv/state?hotel=${made.body.hotel.code}&room=2`);
  assert.deepEqual(st3.body.content.signage.layouts[0].zones[0].per, per);
  // pendrive: the ZIP holds the settings with every file path pointing inside it, and the files themselves
  await call('PUT', '/api/content', { content: { signage: { ...st3.body.content.signage, playlists: [{ id: 'p1', name: 'a', items: [{ type: 'video', url: body.url }] }] } } });
  const zr = await fetch(base + '/api/signage/usb-export', { headers: { cookie } });
  assert.equal(zr.status, 200);
  assert.match(zr.headers.get('content-disposition') || '', /atithi-usb-.*\.zip/);
  const entries = unzipEntries(Buffer.from(await zr.arrayBuffer()));
  const man = JSON.parse(entries['ATITHI/atithi-usb.json'].toString());
  assert.equal(man.app, 'atithi-signage');
  const zoneItem = man.content.signage.layouts[0].zones[0];
  assert.match(zoneItem.url, /^https:\/\/example.com/, 'a QR link is not a file');
  const usbUrl = man.content.signage.playlists[0].items[0].url;
  assert.match(usbUrl, /^media\/1-[\w.]+$/);
  assert.deepEqual(entries['ATITHI/' + usbUrl], png, 'the uploaded file is inside the ZIP, byte for byte');
  // a ZIP for one screen holds only what that screen can show
  const up2 = await (await fetch(base + '/api/upload-media', { method: 'POST', headers: { cookie, 'Content-Type': 'image/png' }, body: Buffer.concat([png, Buffer.from('second')]) })).json();
  const cur = (await call('GET', '/api/content')).body.content.signage;
  await call('PUT', '/api/content', { content: { signage: { ...cur, layout: 'full', defaultPlaylist: 'p1',
    playlists: [{ id: 'p1', name: 'a', items: [{ type: 'video', url: body.url }] }, { id: 'p2', name: 'b', items: [{ type: 'image', url: up2.url }] }],
    screens: { 1: { playlist: 'p1' }, 2: { playlist: 'p2' } } } } });
  const one = unzipEntries(Buffer.from(await (await fetch(base + '/api/signage/usb-export?screen=2', { headers: { cookie } })).arrayBuffer()));
  const m2 = JSON.parse(one['ATITHI/atithi-usb.json'].toString()).content.signage;
  assert.deepEqual(m2.playlists.map((p) => p.id), ['p2'], 'only screen 2 playlist');
  assert.deepEqual(Object.keys(m2.screens), ['2']);
  assert.equal(Object.keys(one).filter((k) => k.startsWith('ATITHI/media/')).length, 1, 'only screen 2 file');
  assert.equal((await fetch(base + '/api/signage/usb-export?group=nope', { headers: { cookie } })).status, 400);
  // "the latest wins": the settings remember when they last changed; saving the same again does not move it
  const s1 = (await call('GET', '/api/content')).body.content.signage;
  assert.ok(s1.savedAt > 0);
  await call('PUT', '/api/content', { content: { signage: s1 } });
  assert.equal((await call('GET', '/api/content')).body.content.signage.savedAt, s1.savedAt);
  await call('PUT', '/api/content', { content: { signage: { ...s1, notice: 'new' } } });
  assert.ok((await call('GET', '/api/content')).body.content.signage.savedAt >= s1.savedAt);
  assert.equal((await call('POST', '/api/tv/command', { rooms: ['1'], command: 'usbOff' })).status, 200, 'back to the server content');
  assert.equal((await call('PUT', `/api/hotels/${made.body.hotel.id}`, { kind: 'showroom' })).status, 200);
  assert.equal((await call('GET', `/api/tv/state?hotel=${made.body.hotel.code}&room=1`)).body.kind, 'showroom');
});

test('signage: "show now" reaches only its screens and ends by itself; token counters call the next number', async () => {
  const h = (await call('POST', '/api/hotels', { name: 'Queue Bank', kind: 'signage', rooms: '1-3' })).body.hotel;
  await call('POST', `/api/hotels/${h.id}/enter`);
  await call('POST', '/api/rooms', { number: '2', floor: 'Branch A' });
  const st = async (room) => (await call('GET', `/api/tv/state?hotel=${h.code}&room=${room}`)).body;
  assert.equal((await call('POST', '/api/signage/alert', { text: '' })).status, 400);
  const sent = await call('POST', '/api/signage/alert', { text: 'Fire drill', target: 'Branch A', minutes: 5, bg: 'red' });
  assert.equal(sent.status, 200);
  assert.equal(sent.body.alert.bg, '#c4161f', 'a colour must be #rrggbb');
  assert.equal((await st('2')).alert.text, 'Fire drill', 'its group sees it');
  assert.equal((await st('1')).alert, null, 'other screens do not');
  const savedBefore = (await call('GET', '/api/content')).body.content.signage?.savedAt;
  assert.equal((await call('GET', '/api/content')).body.content.signage?.savedAt, savedBefore, 'not a change of the signage settings');
  await call('DELETE', '/api/signage/alert');
  assert.equal((await st('2')).alert, null, 'stopped');
  // tokens: one shared sequence, counters set up, next / recall / set / reset
  const q0 = await call('PUT', '/api/queue/setup', { prefix: 'A', counters: [{ name: 'Counter 1' }, { name: 'Counter 2' }] });
  assert.equal(q0.body.queue.counters.length, 2);
  const [c1, c2] = q0.body.queue.counters.map((c) => c.id);
  await call('POST', `/api/queue/${c1}/next`);
  const q2 = (await call('POST', `/api/queue/${c2}/next`)).body.queue;
  assert.deepEqual(q2.counters.map((c) => c.now), [1, 2]);
  assert.deepEqual([q2.call.counter, q2.call.number], [c2, 2]);
  assert.equal((await call('POST', `/api/queue/${c1}/set`, { number: 40 })).body.queue.last, 40);
  assert.equal((await call('POST', `/api/queue/${c2}/next`)).body.queue.counters[1].now, 41);
  assert.equal((await st('1')).queue.counters[1].now, 41, 'the screens get the numbers');
  assert.equal((await call('POST', `/api/queue/nope/next`)).status, 404);
  assert.equal((await call('POST', `/api/queue/${c1}/reset`)).body.queue.last, 0);
  await call('POST', '/api/hotels/leave');
});

test('screens list shows the TV\'s real internet address and its address in the shop network', async () => {
  const h = (await call('POST', '/api/hotels', { name: 'IP Shop', kind: 'signage', rooms: '1' })).body.hotel;
  await call('POST', '/api/hotels/' + h.id + '/enter');
  const st = await fetch(`${base}/api/tv/state?hotel=${h.code}&room=1&device=ipdev1&lan=192.168.1.57&version=1.3.3`, { headers: { 'cf-connecting-ip': '103.4.5.6' } });
  assert.equal(st.status, 200);
  let dev = (await call('GET', '/api/dashboard')).body.rooms.find((r) => r.number === '1').devices.find((d) => d.id === 'ipdev1');
  assert.equal(dev.ip, '103.4.5.6');
  assert.equal(dev.lan, '192.168.1.57');
  // only addresses of a local network are kept; a later visit without one keeps the old
  await fetch(`${base}/api/tv/state?hotel=${h.code}&room=1&device=ipdev1&lan=8.8.8.8`, { headers: { 'x-forwarded-for': '1.1.1.1, 103.9.9.9' } });
  dev = (await call('GET', '/api/dashboard')).body.rooms.find((r) => r.number === '1').devices.find((d) => d.id === 'ipdev1');
  assert.equal(dev.lan, '192.168.1.57');
  assert.equal(dev.ip, '103.9.9.9', 'the last X-Forwarded-For entry is the one the proxy added');
  await call('POST', '/api/hotels/leave');
});

test('the panel installs on a phone: manifest, icons and the small worker are served', async () => {
  const m = await fetch(`${base}/admin/manifest.webmanifest`);
  assert.equal(m.status, 200);
  const j = JSON.parse(await m.text());
  assert.equal(j.display, 'standalone');
  assert.ok(j.start_url.includes('#remote'));
  for (const ic of j.icons) assert.equal((await fetch(`${base}/admin/${ic.src}`)).status, 200);
  const sw = await fetch(`${base}/admin/sw.js`);
  assert.equal(sw.status, 200);
  assert.match(sw.headers.get('content-type'), /javascript/);
  assert.equal(sw.headers.get('x-frame-options'), 'DENY', 'panel security headers stay');
});

test('ready-made designs: saved as they are, their photo goes into the pendrive ZIP, the TV and panel files are served', async () => {
  const h = (await call('POST', '/api/hotels', { name: 'Design Cafe', kind: 'signage', rooms: '1' })).body.hotel;
  await call('POST', `/api/hotels/${h.id}/enter`);
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(400, 3)]);
  const photo = (await (await fetch(base + '/api/upload-media', { method: 'POST', headers: { cookie, 'Content-Type': 'image/jpeg' }, body: jpg })).json()).url;
  const tpl = { id: 't1', type: 'tpl', tpl: 'special', theme: 'dark', title: 'Kacchi Biryani', badge: "TODAY'S SPECIAL", image: photo, cur: '৳', items: [{ name: '', price: '399', old: '', desc: '' }], duration: 12 };
  const c = (await call('GET', '/api/content')).body.content;
  c.signage = { playlists: [{ id: 'p1', name: 'Specials', items: [tpl] }], defaultPlaylist: 'p1', layout: 'full' };
  assert.equal((await call('PUT', '/api/content', { content: c })).status, 200);
  const st = (await call('GET', `/api/tv/state?hotel=${h.code}&room=1`)).body;
  assert.deepEqual(st.content.signage.playlists[0].items[0], tpl, 'the screen gets the design as saved');
  const z = unzipEntries(Buffer.from(await (await fetch(base + '/api/signage/usb-export', { headers: { cookie } })).arrayBuffer()));
  const j = JSON.parse(z['ATITHI/atithi-usb.json'].toString());
  const img = JSON.stringify(j).match(/"image":"([^"]+)"/)[1];
  assert.match(img, /^media\//, 'the photo link points into the ZIP');
  assert.ok(z['ATITHI/' + img], 'and the photo itself is in it');
  assert.equal((await fetch(base + '/admin/templates.js')).status, 200);
  assert.match(await (await fetch(base + '/tv/tv.js')).text(), /tp-burst/, 'the TV page can draw designs');
  await call('POST', '/api/hotels/leave');
});

test('white-label brand and watermarks: only the super admin sets the brand, it reaches the panel, app manifest and screens', async () => {
  // not set: Atithi as before
  assert.match(await (await fetch(base + '/api/brand.js')).text(), /window\.BRAND=null;/);
  const set = await call('PUT', '/api/brand', { brand: { bn: 'স্ক্রিনপ্রো', en: 'ScreenPro<b>', color: '#0b1f44', logo: 'javascript:alert(1)', icon: '/uploads/abc.png', domain: 'https://screenpro.com' } });
  assert.equal(set.status, 200);
  assert.equal(set.body.brand.en, 'ScreenProb', 'no tags');
  assert.equal(set.body.brand.logo, '', 'only uploads or https links');
  assert.equal(set.body.brand.domain, 'screenpro.com');
  assert.match(await (await fetch(base + '/api/brand.js')).text(), /"en":"ScreenProb"/);
  const man = JSON.parse(await (await fetch(base + '/admin/manifest.webmanifest')).text());
  assert.equal(man.name, 'ScreenProb Remote');
  assert.equal(man.icons[0].src, '/uploads/abc.png');
  // a customer can't set it; the forced watermark and the brand reach the screen
  const h = (await call('POST', '/api/hotels', { name: 'WM Cafe', kind: 'signage', rooms: '1', managerUsername: 'wmcafe', managerPassword: 'wmcafe123' })).body.hotel;
  assert.equal((await call('PUT', `/api/hotels/${h.id}`, { wm: 'Powered by ScreenPro — Trial' })).status, 200);
  const st = (await call('GET', `/api/tv/state?hotel=${h.code}&room=1`)).body;
  assert.equal(st.forcedWm, 'Powered by ScreenPro — Trial');
  assert.equal(st.brand.en, 'ScreenProb');
  const admin = cookie; cookie = '';
  await call('POST', '/api/login', { username: 'wmcafe', password: 'wmcafe123' });
  assert.equal((await call('PUT', '/api/brand', { brand: { en: 'Hack' } })).status, 403);
  assert.equal((await call('PUT', `/api/hotels/${h.id}`, { wm: '' })).status, 403, 'nor remove the forced watermark');
  const c = (await call('GET', '/api/content')).body.content;
  c.signage = { playlists: [], watermark: { on: true, text: 'WM Cafe', pos: 'tl', opacity: 0.55, size: 48 } };
  await call('PUT', '/api/content', { content: c });
  assert.equal((await call('GET', `/api/tv/state?hotel=${h.code}&room=1`)).body.content.signage.watermark.text, 'WM Cafe');
  cookie = admin;
  assert.equal((await call('PUT', '/api/brand', { brand: null })).body.brand, null, 'back to Atithi');
  assert.match(await (await fetch(base + '/api/brand.js')).text(), /window\.BRAND=null;/);
});

test('a full disk cannot stop the server: unfinished copies go at start, safety copies only when space is short', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'disk-'));
  fs.mkdirSync(path.join(d, 'backups'));
  for (const f of ['snap-1-ab.tmp', 'pre-delete-3-20261224-0101.db', 'hotel-2026-12-24.db']) fs.writeFileSync(path.join(d, 'backups', f), 'x');
  const removed = freeDiskSpace(d);
  assert.deepEqual(removed, ['snap-1-ab.tmp']);
  assert.ok(fs.existsSync(path.join(d, 'backups', 'pre-delete-3-20261224-0101.db')), 'kept while there is room');
  assert.ok(fs.existsSync(path.join(d, 'backups', 'hotel-2026-12-24.db')), 'nightly copies are never touched');
  fs.rmSync(d, { recursive: true, force: true });
});

test('super admin deletes a customer for good: name to confirm, safety copy first, shared files kept', async () => {
  const mk = async (name) => (await call('POST', '/api/hotels', { name, kind: 'signage', rooms: '1-2', managerUsername: name.toLowerCase().replace(/\W/g, ''), managerPassword: 'secret123' })).body.hotel;
  const gone = await mk('Gone Shop'), stay = await mk('Stay Shop');
  const up = async (bytes) => (await (await fetch(base + '/api/upload-media', { method: 'POST', headers: { cookie, 'Content-Type': 'image/png' }, body: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(300, bytes)]) })).json()).url;
  await call('POST', `/api/hotels/${gone.id}/enter`);
  const onlyMine = await up(1), shared = await up(2);
  await call('PUT', '/api/content', { content: { signage: { playlists: [{ id: 'p', name: 'x', items: [{ type: 'image', url: onlyMine }, { type: 'image', url: shared }] }] } } });
  await call('POST', `/api/hotels/${stay.id}/enter`);
  await call('PUT', '/api/content', { content: { signage: { playlists: [{ id: 'p', name: 'y', items: [{ type: 'image', url: shared }] }] } } });
  await call('POST', `/api/hotels/${gone.id}/enter`); // the super admin is inside the account being deleted
  assert.equal((await call('DELETE', `/api/hotels/${gone.id}`, { confirm: 'gone shop' })).status, 400, 'the name must match exactly');
  assert.equal((await fetch(base + onlyMine)).status, 200, 'nothing deleted yet');
  const del = await call('DELETE', `/api/hotels/${gone.id}`, { confirm: 'Gone Shop' });
  assert.equal(del.status, 200);
  assert.match(del.body.safety, /^pre-delete-\d+-\d{8}-\d{4}\.db$/);
  assert.equal(del.body.filesRemoved, 1);
  assert.equal((await fetch(base + onlyMine)).status, 404, 'a file only it used is removed');
  assert.equal((await fetch(base + shared)).status, 200, 'a file another customer uses is kept');
  assert.ok(!(await call('GET', '/api/hotels')).body.hotels.some((h) => h.id === gone.id));
  assert.equal((await call('GET', `/api/tv/state?hotel=${gone.code}&room=1`)).status >= 400, true, 'its screens are cut off');
  const login = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'goneshop', password: 'secret123' }) });
  assert.equal(login.status, 401, 'its users are gone');
  assert.ok((await call('GET', '/api/backups')).body.safety.some((f) => f.name === del.body.safety || f === del.body.safety || (f.file || '') === del.body.safety), 'the safety copy can be restored');
  assert.equal((await call('GET', '/api/content')).status < 500, true, 'the super admin session still works');
  await call('POST', '/api/hotels/leave');
});

test('website demo requests: public form, honeypot, super-admin list', async () => {
  const post = (b) => fetch(base + '/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json', Host: 'atithitv.com' }, body: JSON.stringify(b) });
  assert.equal((await post({ name: 'Rahim', business: 'Hotel Test', contact: '01800000000', city: 'Sylhet', message: '20 rooms' })).status, 200);
  assert.equal((await post({ name: '', contact: '' })).status, 400);
  assert.equal((await post({ name: 'bot', contact: 'x', website: 'spam' })).status, 200);
  const list = await call('GET', '/api/leads');
  assert.equal(list.status, 200);
  assert.equal(list.body.leads.filter((l) => l.name === 'bot').length, 0, 'honeypot submissions are not saved');
  const l = list.body.leads.find((x) => x.name === 'Rahim');
  assert.equal(l.business, 'Hotel Test');
  assert.equal((await post({ name: 'Karim', business: 'Cafe Test', contact: '01700000000', product: 'signage', message: '6 screens' })).status, 200);
  assert.equal((await call('GET', '/api/leads')).body.leads.find((x) => x.name === 'Karim').message, '[Atithi Signage] 6 screens', 'the chosen product is kept');
  await call('POST', `/api/leads/${l.id}`, { done: true });
  assert.equal((await call('GET', '/api/leads')).body.leads.find((x) => x.id === l.id).done, 1);
  const me = await call('GET', '/api/me');
  assert.equal(me.body.supportPhone, '', 'no phone number built in');
});

test('users get the access chosen for them at creation', async () => {
  const demo = (await call('GET', '/api/hotels')).body.hotels.find((h) => h.name === 'ডেমো হোটেল');
  await call('POST', `/api/hotels/${demo.id}/enter`);
  const made = await call('POST', '/api/users', { username: 'cook2', password: 'secret12', role: 'kitchen', perms: ['orders.view', 'reports'] });
  assert.equal(made.status, 200);
  const list = await call('GET', '/api/users');
  const u = list.body.users.find((x) => x.username === 'cook2');
  assert.deepEqual(u.perms, ['orders.view', 'reports']);
  assert.equal(u.custom, true);
  assert.equal((await call('POST', '/api/users', { username: 'none1', password: 'secret12', role: 'reception', perms: [] })).status, 400);
  const admin = cookie;
  cookie = '';
  await call('POST', '/api/login', { username: 'cook2', password: 'secret12' });
  assert.deepEqual((await call('GET', '/api/me')).body.user.perms, ['orders.view', 'reports']);
  assert.equal((await call('GET', '/api/orders')).status, 200);
  assert.equal((await call('GET', '/api/sales')).status, 200);
  assert.equal((await call('GET', '/api/invoices')).status, 200, 'reports access can read invoices');
  assert.equal((await call('POST', '/api/menu', { name_bn: 'x', price: 1 })).status, 403, 'menu was not given');
  assert.equal((await call('POST', '/api/orders/1/status', { status: 'preparing' })).status, 403);
  cookie = admin;
});

test('check-out bill: rent, room service, other charges, discount %, service charge, VAT, payment', async () => {
  const demo = (await call('GET', '/api/hotels')).body.hotels.find((h) => h.name === 'ডেমো হোটেল');
  await call('POST', '/api/checkin', { room: '104', guestName: 'Karim', rate: 3000 });
  const dish = srv.roomState(demo.id, '104').menu[0];
  await fetch(`${base}/api/tv/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hotel: demo.code, room: '104', items: [{ id: dish.id, qty: 2 }], clientId: 'co-bill-1' }) });
  const pre = await call('GET', '/api/checkout/104');
  assert.equal(pre.body.nights, 1);
  assert.equal(pre.body.rate, 3000);
  assert.equal(pre.body.orderLines[0].qty, 2);
  const svc = dish.price * 2;
  const r = await call('POST', '/api/checkout', { room: '104', nights: 2, rate: 3000, extra: [{ desc: 'লন্ড্রি', qty: 1, price: 400 }],
    discount: 10, discountType: 'pct', discountNote: 'regular', servicePct: 10, vatPct: 15, payment: 'bkash' });
  assert.equal(r.status, 200);
  const inv = r.body.invoice;
  const sub = 6000 + svc + 400, disc = Math.round(sub * 0.1), sc = Math.round((sub - disc) * 0.1), vat = Math.round((sub - disc + sc) * 0.15);
  assert.equal(inv.subtotal, sub);
  assert.equal(inv.discount, disc);
  assert.equal(inv.service_charge, sc);
  assert.equal(inv.vat, vat);
  assert.equal(inv.total, sub - disc + sc + vat);
  assert.equal(inv.payment, 'bkash');
  assert.equal(inv.lines.filter((l) => l.kind === 'room')[0].amount, 6000);
  assert.equal((await call('GET', '/api/rooms')).body.rooms.find((x) => x.number === '104').guest_name, null);

  // the sales report finds it by room and by guest, and exports to Excel
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const s = await call('GET', `/api/sales?from=${today}&to=${today}`);
  const room = s.body.byRoom.find((x) => x.room === '104');
  assert.equal(room.rent, 6000);
  assert.equal(room.service, svc);
  assert.equal(room.other, 400);
  assert.equal(room.total, inv.total);
  assert.ok(s.body.byGuest.some((g) => g.guest === 'Karim' && g.total === inv.total));
  assert.ok(s.body.invoices.some((i) => i.id === inv.id && i.payment === 'bkash'));
  assert.equal((await call('GET', '/api/sales?from=2026-13-01')).status, 400);
  const x = await fetch(`${base}/api/sales.xlsx?from=${today}&to=${today}`, { headers: { cookie } });
  assert.equal(x.status, 200);
  const buf = Buffer.from(await x.arrayBuffer());
  assert.equal(buf.subarray(0, 2).toString(), 'PK', 'an xlsx is a zip file');
  assert.ok(buf.includes(Buffer.from('xl/worksheets/sheet4.xml')));
});

test('login: password guessing is slowed down, security headers are set', async () => {
  const admin = cookie;
  const tries = [];
  for (let i = 0; i < 9; i++) tries.push((await call('POST', '/api/login', { username: 'cook2', password: 'wrong-' + i })).status);
  assert.deepEqual(tries.slice(0, 8), Array(8).fill(401));
  assert.equal(tries[8], 429);
  assert.equal((await call('POST', '/api/login', { username: 'cook2', password: 'secret12' })).status, 429, 'locked for 15 minutes');
  cookie = admin;
  const r = await fetch(base + '/admin/');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});

test('stay: guest ID at check-in, advance + part payment, orders billed one by one, due collected later', async () => {
  const demo = (await call('GET', '/api/hotels')).body.hotels.find((h) => h.name === 'ডেমো হোটেল');
  await call('POST', `/api/hotels/${demo.id}/enter`);
  const ci = await call('POST', '/api/checkin', { room: '105', guestName: 'Shafiq', rate: 2000, phone: '01711-000000', nid: '1990123456789', passport: '', advance: 1000, advanceMethod: 'bkash' });
  assert.equal(ci.status, 200);
  assert.equal((await call('POST', '/api/checkin', { room: '106', guestName: 'X', phone: 'abc' })).status, 400, 'bad mobile number');
  const dish = srv.roomState(demo.id, '105').menu[0];
  const order = async (cid, qty) => (await (await fetch(`${base}/api/tv/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hotel: demo.code, room: '105', items: [{ id: dish.id, qty }], clientId: cid }) })).json()).order;
  const o1 = await order('stay-1', 1);
  const o2 = await order('stay-2', 2);
  // kitchen marks the first one delivered: it gets its bill number
  const d = await call('POST', `/api/orders/${o1.id}/status`, { status: 'delivered' });
  assert.match(d.body.order.bill_label, /^RS-\d{5}$/);
  // a part payment during the stay
  const pp = await call('POST', '/api/stay-payments', { room: '105', amount: 500, method: 'cash' });
  assert.equal(pp.body.payments.length, 2);
  const pre = await call('GET', '/api/checkout/105');
  assert.equal(pre.body.room.guest_nid, '1990123456789');
  assert.equal(pre.body.payments.reduce((t, p) => t + p.amount, 0), 1500);
  // the two orders stay separate on the bill, each with its bill number and time
  const ol = pre.body.orderLines;
  assert.equal(ol.length, 2);
  assert.notEqual(ol[0].orderId, ol[1].orderId);
  assert.ok(ol.every((l) => l.billNo && l.at));
  // check out paying 300 now, leaving the rest due
  const co = await call('POST', '/api/checkout', { room: '105', nights: 1, rate: 2000, extra: [], payNow: 300, payment: 'cash' });
  const inv = co.body.invoice;
  const total = 2000 + dish.price * 3;
  assert.equal(inv.total, total);
  assert.equal(inv.paid, 1800);
  assert.equal(inv.due, total - 1800);
  assert.equal(inv.payments.length, 3);
  assert.equal(inv.guest_info.phone, '01711-000000');
  assert.equal(new Set(inv.lines.filter((l) => l.kind === 'order').map((l) => l.billNo)).size, 2, 'both orders have their own bill number');
  const room = (await call('GET', '/api/rooms')).body.rooms.find((x) => x.number === '105');
  assert.equal(room.guest_phone, null, 'guest details leave the room at check-out');
  // the due is collected later
  const col = await call('POST', `/api/invoices/${inv.id}/payments`, { amount: inv.due, method: 'card' });
  assert.equal(col.body.invoice.due, 0);
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const s = await call('GET', `/api/sales?from=${today}&to=${today}`);
  const si = s.body.invoices.find((i) => i.id === inv.id);
  assert.equal(si.paid, total);
  assert.equal(si.due, 0);
  assert.ok(s.body.byPayment.some((p) => p.payment === 'bkash' && p.total >= 1000));
});

test('invoice link for the guest: opens without login, tampered links fail, no ID numbers', async () => {
  const list = (await call('GET', '/api/invoices')).body.invoices;
  const inv = (await call('GET', `/api/invoices/${list[0].id}`)).body.invoice;
  assert.match(inv.share, /^\/i\/\d+\.[a-f0-9]{16}$/);
  const tok = inv.share.slice(3);
  const ok = await fetch(`${base}/api/guest/invoice/${tok}`);
  assert.equal(ok.status, 200);
  const j = await ok.json();
  assert.equal(j.invoice.label, inv.label);
  assert.equal(j.invoice.total, inv.total);
  assert.ok(!JSON.stringify(j).includes('1990123456789'), 'no NID on the public page');
  assert.equal((await fetch(`${base}/api/guest/invoice/${tok.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a'))}`)).status, 404);
  assert.equal((await fetch(`${base}/api/guest/invoice/${Number(tok.split('.')[0]) + 1}.${tok.split('.')[1]}`)).status, 404);
  assert.equal((await fetch(`${base}/i/${tok}`)).status, 200, 'the page itself');
});

test('advance bookings: no double booking, reminders, no-show alert, check-in moves the advance', async () => {
  const H = 3600000, now = Date.now();
  const mk = (b) => call('POST', '/api/bookings', b);
  const a = await mk({ room: '201', guestName: 'Tania', phone: '01911-111111', checkinAt: new Date(now + 26 * H).toISOString(), checkoutAt: new Date(now + 50 * H).toISOString(),
    rate: 3000, advance: 1500, advanceMethod: 'bkash', reminders: [1440, 180] });
  assert.equal(a.status, 200);
  assert.equal(a.body.booking.advance, 1500);
  // the same room for overlapping dates is refused, the next day is fine
  assert.equal((await mk({ room: '201', guestName: 'X', checkinAt: new Date(now + 40 * H).toISOString(), checkoutAt: new Date(now + 60 * H).toISOString() })).status, 400);
  const b2 = await mk({ room: '201', guestName: 'Next', checkinAt: new Date(now + 50 * H).toISOString(), checkoutAt: new Date(now + 70 * H).toISOString() });
  assert.equal(b2.status, 200);
  assert.equal((await mk({ room: '201', guestName: 'X', checkinAt: new Date(now + 5 * H).toISOString(), checkoutAt: new Date(now + 2 * H).toISOString() })).status, 400);
  // reminders: nothing yet; 1 day before; 3 hours before
  const alerts = async () => (await call('GET', '/api/dashboard')).body.alerts.filter((x) => x.kind.startsWith('booking') && x.message.includes('Tania'));
  srv.bookingTick(now);
  assert.equal((await alerts()).length, 0);
  srv.bookingTick(now + 3 * H);
  assert.equal((await alerts()).length, 1);
  srv.bookingTick(now + 3 * H + 60000);
  assert.equal((await alerts()).length, 1, 'not repeated');
  srv.bookingTick(now + 24 * H);
  assert.equal((await alerts()).length, 2);
  srv.bookingTick(now + 30 * H);
  assert.ok((await alerts()).some((x) => x.kind === 'booking_noshow'), 'not arrived alert');
  // check-in from the booking: booking done, the advance is on the stay
  const ci = await call('POST', '/api/checkin', { room: '201', guestName: 'Tania', bookingId: a.body.booking.id, rate: 3000 });
  assert.equal(ci.status, 200);
  const co = await call('GET', '/api/checkout/201');
  assert.equal(co.body.payments.reduce((t, p) => t + p.amount, 0), 1500);
  const all = (await call('GET', '/api/bookings?scope=all')).body.bookings;
  assert.equal(all.find((x) => x.id === a.body.booking.id).status, 'checked_in');
  assert.equal((await call('POST', `/api/bookings/${b2.body.booking.id}/cancel`, { reason: 'plan changed' })).status, 200);
  await call('POST', '/api/checkout', { room: '201' });
});

test('TV tokens: one token per TV, made by the super admin, old TVs switched over automatically', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoteltv-tok-'));
  // a server without tokens first, with one TV already connected the old way
  let s1 = createServer({ dataDir: dir, noBackup: true, adminCidrs: '', tvCidrs: '', tvTokens: false });
  await new Promise((r) => s1.server.listen(0, '127.0.0.1', r));
  let b = `http://127.0.0.1:${s1.server.address().port}`;
  const code = s1.db.prepare('SELECT code FROM hotels').get().code;
  await fetch(`${b}/api/tv/state?hotel=${code}&room=101&device=old-tv-1`);
  await s1.close();
  // now with tokens
  const s2 = createServer({ dataDir: dir, noBackup: true, adminCidrs: '', tvCidrs: '' });
  await new Promise((r) => s2.server.listen(0, '127.0.0.1', r));
  b = `http://127.0.0.1:${s2.server.address().port}`;
  let ck = '';
  const c2 = async (m, p, body) => {
    const r = await fetch(b + p, { method: m, headers: { 'Content-Type': 'application/json', cookie: ck }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const st = (q) => fetch(`${b}/api/tv/state?${new URLSearchParams(q)}`).then(async (r) => ({ status: r.status, body: await r.json() }));
  // the old TV still works with the hotel code and is told its own token
  const old = await st({ hotel: code, room: '101', device: 'old-tv-1' });
  assert.equal(old.status, 200);
  assert.match(old.body.tvToken, /^\d{6}$/);
  // a new TV cannot join with the hotel code
  assert.equal((await st({ hotel: code, room: '102', device: 'new-tv' })).status, 403);
  // the super admin makes tokens; the hotel's manager cannot
  await c2('POST', '/api/login', { username: 'admin', password: 'admin123' });
  const hid = s2.db.prepare('SELECT id FROM hotels').get().id;
  assert.equal((await c2('PUT', `/api/hotels/${hid}/tv-limit`, { limit: 2 })).status, 200);
  const made = await c2('POST', `/api/hotels/${hid}/tokens`, { count: 1 });
  assert.equal(made.status, 200);
  assert.equal((await c2('POST', `/api/hotels/${hid}/tokens`, { count: 1 })).status, 400, 'limit 2: the old TV + one new');
  const tok = made.body.tokens[0].token;
  // first TV takes the token; another TV cannot use it
  assert.equal((await st({ hotel: tok, room: '102', device: 'new-tv' })).status, 200);
  assert.equal((await st({ hotel: tok, room: '103', device: 'other-tv' })).status, 403);
  assert.equal((await st({ hotel: tok, room: '102', device: 'new-tv' })).status, 200, 'same TV keeps working');
  // wrong tokens
  assert.equal((await st({ hotel: '000001', room: '1', device: 'x' })).status, 404);
  // revoke: the TV is out; reset: free for a replacement TV
  const list = (await c2('GET', `/api/hotels/${hid}/tokens`)).body.tokens;
  const t = list.find((x) => x.token === tok);
  assert.equal(t.status, 'active');
  assert.equal(t.room, '102');
  await c2('POST', `/api/tokens/${t.id}/revoke`);
  assert.equal((await st({ hotel: tok, room: '102', device: 'new-tv' })).status, 403);
  await c2('POST', `/api/tokens/${t.id}/reset`);
  assert.equal((await st({ hotel: tok, room: '102', device: 'replacement-tv' })).status, 200);
  // the demo link token works in any browser
  const demo = (await c2('POST', `/api/hotels/${hid}/demo-token`)).body.token;
  assert.equal((await st({ hotel: demo, room: '101', device: 'browser-a' })).status, 200);
  assert.equal((await st({ hotel: demo, room: '101', device: 'browser-b' })).status, 200);
  // expired unused token
  const exp = s2.createToken(hid, {});
  s2.db.prepare('UPDATE tv_tokens SET expires_at = ? WHERE id = ?').run(Date.now() - 1000, exp.id);
  assert.equal((await st({ hotel: exp.token, room: '104', device: 'late-tv' })).status, 403);
  await s2.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('backups: S3 signature matches the AWS test vectors', async () => {
  const { signV4 } = await import('../src/backup.js');
  const common = { method: 'GET', host: 'example.amazonaws.com', path: '/', id: 'AKIDEXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY',
    region: 'us-east-1', service: 'service', date: new Date('2015-08-30T12:36:00Z'), payloadHash: sha256('') };
  assert.match(signV4(common).authorization, /Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31$/);
  assert.match(signV4({ ...common, query: { Param2: 'value2', Param1: 'value1' } }).authorization, /Signature=b97d918cfa904a5beff61c982a1b6f458b799221646efd99d3219ec94cdf2500$/);
});

test('backups: encrypted cloud copy, keep-N, restore from cloud / file with password + RESTORE, safety copy', async () => {
  const http = await import('node:http');
  const crypto = await import('node:crypto');
  // a tiny in-memory S3 that checks the payload hash it is told about
  const store = new Map();
  const s3 = http.createServer(async (req, res) => {
    const c = []; for await (const x of req) c.push(x);
    const body = Buffer.concat(c);
    const u = new URL(req.url, 'http://x');
    assert.match(req.headers.authorization || '', /^AWS4-HMAC-SHA256 Credential=KID\/\d{8}\/us-west-004\/s3\/aws4_request/);
    const key = decodeURIComponent(u.pathname).replace(/^\/bkt\/?/, '');
    if (req.method === 'PUT') {
      assert.equal(req.headers['x-amz-content-sha256'], crypto.createHash('sha256').update(body).digest('hex'));
      store.set(key, body); return res.end();
    }
    if (req.method === 'DELETE') { store.delete(key); res.statusCode = 204; return res.end(); }
    if (u.searchParams.get('list-type') === '2') {
      const pre = u.searchParams.get('prefix') || '';
      const items = [...store.keys()].filter((k) => k.startsWith(pre)).sort();
      return res.end(`<?xml version="1.0"?><ListBucketResult><IsTruncated>false</IsTruncated>${items.map((k) => `<Contents><Key>${k}</Key><LastModified>2026-01-01T00:00:00.000Z</LastModified><Size>${store.get(k).length}</Size></Contents>`).join('')}</ListBucketResult>`);
    }
    if (!store.has(key)) { res.statusCode = 404; return res.end('<Error><Code>NoSuchKey</Code><Message>not found</Message></Error>'); }
    res.end(store.get(key));
  });
  await new Promise((r) => s3.listen(0, '127.0.0.1', r));
  const { s3ConfigFromEnv } = await import('../src/backup.js');
  const cfg = s3ConfigFromEnv({ BACKUP_S3_ENDPOINT: `http://127.0.0.1:${s3.address().port}`, BACKUP_S3_BUCKET: 'bkt', BACKUP_S3_KEY_ID: 'KID', BACKUP_S3_SECRET: 'sec', BACKUP_S3_REGION: 'us-west-004' });
  assert.equal(s3ConfigFromEnv({ BACKUP_S3_ENDPOINT: 's3.us-west-004.backblazeb2.com', BACKUP_S3_BUCKET: 'b', BACKUP_S3_KEY_ID: 'k', BACKUP_S3_SECRET: 's' }).region, 'us-west-004');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoteltv-bk-'));
  let restarted = false;
  const s2 = createServer({ dataDir: dir, noBackup: true, adminCidrs: '', tvCidrs: '', tvTokens: false, cloud: cfg, backupKey: 'a-long-test-passphrase-123', onRestored: () => { restarted = true; } });
  await new Promise((r) => s2.server.listen(0, '127.0.0.1', r));
  const b2 = `http://127.0.0.1:${s2.server.address().port}`;
  let ck = '';
  const c2 = async (method, p, body, raw) => {
    const r = await fetch(b2 + p, { method, headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', cookie: ck }, body: raw || (body ? JSON.stringify(body) : undefined) });
    const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  await c2('POST', '/api/login', { username: 'admin', password: 'admin123' });
  fs.writeFileSync(path.join(dir, 'uploads', 'logo-test.png'), 'PNGDATA');

  // cloud backup: encrypted (no plain SQLite inside), daily + monthly
  const run = await c2('POST', '/api/cloud-backups/run');
  assert.equal(run.status, 200, JSON.stringify(run.body));
  assert.ok(run.body.cloud.lastOk);
  const keys = [...store.keys()];
  assert.equal(keys.filter((k) => k.startsWith('atithi-tv/daily/')).length, 1);
  assert.equal(keys.filter((k) => k.startsWith('atithi-tv/monthly/')).length, 1);
  const blob = store.get(keys[0]);
  assert.equal(blob.subarray(0, 8).toString(), 'ATTVBAK1');
  assert.ok(!blob.includes(Buffer.from('SQLite format 3')) && !blob.includes(Buffer.from('ডেমো হোটেল')));
  // keep 30 daily: old ones are deleted
  for (let i = 1; i <= 32; i++) store.set(`atithi-tv/daily/atithi-2020-01-${String(i).padStart(2, '0')}.atb`, blob);
  await c2('POST', '/api/cloud-backups/run');
  assert.equal([...store.keys()].filter((k) => k.startsWith('atithi-tv/daily/')).length, 30);
  const listed = await c2('GET', '/api/cloud-backups');
  assert.ok(listed.body.files.length >= 31);

  // change something after the backup, then restore the cloud copy
  const hotel = (await c2('GET', '/api/me')).body.hotel;
  s2.db.prepare('UPDATE hotels SET name = ? WHERE id = ?').run('বদলে যাওয়া নাম', hotel.id);
  fs.rmSync(path.join(dir, 'uploads', 'logo-test.png'));
  const latest = listed.body.files.find((f) => f.kind === 'daily' && !f.name.includes('2020'));
  const st = await c2('POST', '/api/restore/from', { source: 'cloud', name: latest.key });
  assert.equal(st.status, 200, JSON.stringify(st.body));
  assert.equal(st.body.staged.hotelNames[0], 'ডেমো হোটেল');
  assert.equal(st.body.staged.uploads, 1);
  assert.equal((await c2('POST', '/api/restore/apply', { id: st.body.staged.id, password: 'wrong', confirm: 'RESTORE' })).status, 400);
  assert.equal((await c2('POST', '/api/restore/apply', { id: st.body.staged.id, password: 'admin123', confirm: 'restore' })).status, 400);
  const ap = await c2('POST', '/api/restore/apply', { id: st.body.staged.id, password: 'admin123', confirm: 'RESTORE' });
  assert.equal(ap.status, 200);
  assert.equal((await c2('GET', '/api/me')).status, 503, 'locked while swapping');
  for (let i = 0; i < 50 && !restarted; i++) await new Promise((r) => setTimeout(r, 50));
  assert.ok(restarted);
  await s2.close();
  assert.ok(fs.existsSync(path.join(dir, 'backups', ap.body.safety)), 'safety copy kept');
  assert.equal(fs.readFileSync(path.join(dir, 'uploads', 'logo-test.png'), 'utf8'), 'PNGDATA');

  // "restart": the restored data is there and the restore is noted
  const s3b = createServer({ dataDir: dir, noBackup: true, adminCidrs: '', tvCidrs: '', tvTokens: false, cloud: cfg, backupKey: 'a-long-test-passphrase-123' });
  assert.equal(s3b.db.prepare('SELECT name FROM hotels WHERE id = ?').get(hotel.id).name, 'ডেমো হোটেল');
  await new Promise((r) => s3b.server.listen(0, '127.0.0.1', r));
  const b3 = `http://127.0.0.1:${s3b.server.address().port}`;
  ck = '';
  const c3 = async (method, p, body, raw) => {
    const r = await fetch(b3 + p, { method, headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', cookie: ck }, body: raw || (body ? JSON.stringify(body) : undefined) });
    const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  await c3('POST', '/api/login', { username: 'admin', password: 'admin123' });
  const info = (await c3('GET', '/api/backups')).body;
  assert.equal(info.lastRestore.by, 'admin');
  assert.equal(info.safety.length, 1);
  // upload: the safety copy (.tar.gz) checks out; junk and a wrong key are refused
  const up = await c3('POST', '/api/restore/upload?name=x.tar.gz', null, fs.readFileSync(path.join(dir, 'backups', ap.body.safety)));
  assert.equal(up.status, 200, JSON.stringify(up.body));
  assert.equal(up.body.staged.hotelNames[0], 'বদলে যাওয়া নাম');
  assert.equal((await c3('POST', '/api/restore/upload?name=junk', null, Buffer.from('hello world, not a backup'))).status, 400);
  await s3b.close();
  const s4 = createServer({ dataDir: dir, noBackup: true, adminCidrs: '', tvCidrs: '', tvTokens: false, cloud: cfg, backupKey: 'some-other-passphrase-xyz' });
  await new Promise((r) => s4.server.listen(0, '127.0.0.1', r));
  const r4 = await fetch(`http://127.0.0.1:${s4.server.address().port}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) });
  const ck4 = r4.headers.get('set-cookie').split(';')[0];
  const bad = await fetch(`http://127.0.0.1:${s4.server.address().port}/api/restore/from`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck4 }, body: JSON.stringify({ source: 'cloud', name: latest.key }) });
  assert.equal(bad.status, 400);
  assert.match((await bad.json()).error, /চাবি/);
  await s4.close();
  s3.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('housekeeping: TV / phone requests, take → done, do-not-disturb, wake-up, late alert, check-out makes the room dirty', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoteltv-hk-'));
  const s2 = createServer({ dataDir: dir, noBackup: true, adminCidrs: '', tvCidrs: '', tvTokens: false });
  await new Promise((r) => s2.server.listen(0, '127.0.0.1', r));
  const b2 = `http://127.0.0.1:${s2.server.address().port}`;
  const jar = { a: '', h: '' };
  const c2 = (who) => async (method, p, body) => {
    const r = await fetch(b2 + p, { method, headers: { 'Content-Type': 'application/json', cookie: jar[who] }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const adm = c2('a'), hk = c2('h');
  await adm('POST', '/api/login', { username: 'admin', password: 'admin123' });
  // a housekeeping user: sees only housekeeping
  assert.equal((await adm('POST', '/api/users', { username: 'rahim', displayName: 'Rahim Mia', role: 'housekeeping', password: 'secret12' })).status, 200);
  await hk('POST', '/api/login', { username: 'rahim', password: 'secret12' });
  assert.equal((await hk('GET', '/api/dashboard')).status, 403);
  assert.equal((await hk('GET', '/api/housekeeping')).status, 200);

  // no guest: the TV cannot ask
  assert.equal((await adm('POST', '/api/tv/service', { room: '101', type: 'water', qty: 2 })).status, 400);
  await adm('POST', '/api/checkin', { room: '101', guestName: 'Karim' });
  let st = (await adm('GET', '/api/tv/state?room=101')).body;
  assert.ok(st.service.on && st.service.items.some((i) => i.id === 'towels' && i.options.length === 4 && i.qty === 4));
  const w = await adm('POST', '/api/tv/service', { room: '101', type: 'towels', detail: 'তোয়ালে', qty: 9, clientId: 'tv1-a' });
  assert.equal(w.status, 200);
  assert.equal(w.body.request.qty, 4, 'capped');
  assert.equal((await adm('POST', '/api/tv/service', { room: '101', type: 'towels', detail: 'তোয়ালে', qty: 2, clientId: 'tv1-a' })).body.duplicate, true);
  assert.equal((await adm('POST', '/api/tv/service', { room: '101', type: 'towels', detail: 'নেই', clientId: 'tv1-b' })).status, 400);
  const again = await adm('POST', '/api/tv/service', { room: '101', type: 'towels', detail: 'তোয়ালে', qty: 2, clientId: 'tv1-c' });
  assert.equal(again.body.request.id, w.body.request.id, 'same open request: number updated');
  assert.equal(again.body.request.qty, 2);
  const wake = await adm('POST', '/api/tv/service', { room: '101', type: 'wakeup', detail: '06:30', clientId: 'tv1-d' });
  assert.ok(wake.body.request.dueAt > Date.now());
  // phone (QR) works too
  const q = new URLSearchParams(st.menuUrl.split('?')[1]);
  const ph = await adm('POST', '/api/guest/service', { ...Object.fromEntries(q), type: 'repair', detail: 'AC', clientId: 'p1' });
  assert.equal(ph.status, 200);
  assert.equal(ph.body.request.maint, true);
  // do not disturb
  await adm('POST', '/api/tv/dnd', { room: '101', on: true });
  st = (await adm('GET', '/api/tv/state?room=101')).body;
  assert.equal(st.service.dnd, true);
  assert.equal(st.service.requests.length, 3);

  // staff: take, done → the TV sees it
  let hkData = (await hk('GET', '/api/housekeeping')).body;
  assert.equal(hkData.requests.filter((x) => x.status === 'new').length, 3);
  assert.equal(hkData.rooms.find((r) => r.number === '101').dnd, true);
  const tw = hkData.requests.find((x) => x.type === 'towels');
  const t1 = await hk('POST', `/api/housekeeping/requests/${tw.id}`, { action: 'take' });
  assert.equal(t1.body.request.status, 'taken');
  assert.equal(t1.body.request.assignedName, 'Rahim Mia');
  st = (await adm('GET', '/api/tv/state?room=101')).body;
  assert.equal(st.service.requests.find((x) => x.id === tw.id).by, 'Rahim');
  await hk('POST', `/api/housekeeping/requests/${tw.id}`, { action: 'done' });
  // guest cancels a new one; can't cancel a done one
  assert.equal((await adm('POST', '/api/tv/service/cancel', { room: '101', id: tw.id })).status, 400);
  assert.equal((await adm('POST', '/api/tv/service/cancel', { room: '101', id: ph.body.request.id })).status, 200);
  // asking for cleaning ends do-not-disturb
  await adm('POST', '/api/tv/service', { room: '101', type: 'clean', clientId: 'tv1-e' });
  assert.equal((await adm('GET', '/api/tv/state?room=101')).body.service.dnd, false);

  // late: nobody took the cleaning within 15 min → alert; wake-up due → alert
  s2.db.prepare("UPDATE service_requests SET created_at = created_at - 20 * 60000 WHERE type = 'clean'").run();
  s2.db.prepare("UPDATE service_requests SET due_at = ? WHERE type = 'wakeup'").run(Date.now() - 1000);
  s2.serviceTick();
  const kinds = s2.db.prepare('SELECT kind FROM alerts').all().map((a) => a.kind);
  assert.ok(kinds.includes('service_late') && kinds.includes('wakeup'));
  s2.serviceTick();
  assert.equal(s2.db.prepare("SELECT COUNT(*) AS n FROM alerts WHERE kind IN ('service_late','wakeup')").get().n, 2, 'alerted once');

  // check-out: guest's open small requests dropped, room dirty, a cleaning job made; inspection on → inspect → ready
  await adm('PUT', '/api/housekeeping/settings', { enabled: true, slaMinutes: 10, inspection: true, items: [{ id: 'luggage', on: false }], custom: [{ bn: 'ইস্ত্রি', en: 'Ironing' }] });
  assert.ok(!(await adm('GET', '/api/tv/state?room=101')).body.service.items.some((i) => i.id === 'luggage'));
  assert.ok((await adm('GET', '/api/tv/state?room=101')).body.service.items.some((i) => i.label.bn === 'ইস্ত্রি'));
  await adm('POST', '/api/checkout', { room: '101' });
  hkData = (await hk('GET', '/api/housekeeping')).body;
  assert.equal(hkData.rooms.find((r) => r.number === '101').status, 'dirty');
  const job = hkData.requests.find((x) => x.type === 'checkout_clean' && x.status === 'new');
  assert.ok(job);
  assert.ok(!hkData.requests.some((x) => x.type === 'clean' && x.status === 'new'), 'guest request dropped at check-out');
  await hk('POST', `/api/housekeeping/requests/${job.id}`, { action: 'take' });
  assert.equal((await hk('GET', '/api/housekeeping')).body.rooms.find((r) => r.number === '101').status, 'cleaning');
  await hk('POST', `/api/housekeeping/requests/${job.id}`, { action: 'done' });
  assert.equal((await hk('GET', '/api/housekeeping')).body.rooms.find((r) => r.number === '101').status, 'inspect');
  assert.equal((await hk('PUT', '/api/housekeeping/settings', { enabled: false })).status, 403, 'settings need content permission');
  await hk('POST', '/api/housekeeping/rooms/101', { status: 'ready' });
  // check-in into a room under repair warns
  await hk('POST', '/api/housekeeping/rooms/102', { status: 'ooo' });
  assert.match((await adm('POST', '/api/checkin', { room: '102', guestName: 'X' })).body.hkWarning, /মেরামত/);
  // marking a room dirty makes a cleaning job
  await hk('POST', '/api/housekeeping/rooms/103', { status: 'dirty' });
  assert.ok((await hk('GET', '/api/housekeeping')).body.requests.some((x) => x.room === '103' && x.type === 'room_clean'));
  const rep = (await adm('GET', '/api/reports?days=1')).body.service;
  assert.equal(rep.total, 3, 'requests cancelled at check-out are not counted');
  assert.equal(rep.byStaff[0].name, 'Rahim Mia');
  await s2.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('presigned URLs match the AWS Signature V4 reference example', async () => {
  const bk = await import('../src/backup.js');
  const u = bk.presignV4({ method: 'GET', host: 'examplebucket.s3.amazonaws.com', path: '/test.txt', id: 'AKIAIOSFODNN7EXAMPLE',
    secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', expires: 86400, date: new Date('2013-05-24T00:00:00Z') });
  assert.match(u, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
});

test('signage reports, screenshots and screen power commands', async () => {
  for (const u of ['/api/signage/plays.xlsx?from=2026-01-01&to=2026-01-31', '/api/signage/log.xlsx']) {
    const r = await fetch(base + u, { headers: { cookie } });
    assert.equal(r.status, 200, u);
    assert.match(r.headers.get('content-type'), /spreadsheetml/);
    const b = Buffer.from(await r.arrayBuffer());
    assert.equal(b.slice(0, 2).toString(), 'PK');
  }
  assert.equal((await call('GET', '/api/signage/plays')).status, 200);
  assert.equal((await fetch(base + '/api/signage/shot/101', { headers: { cookie } })).status, 404, 'no screenshot yet');
  for (const command of ['screenOff', 'screenOn', 'screenshot', 'identify']) assert.equal((await call('POST', '/api/tv/command', { rooms: ['101'], command })).status, 200, command);
  const pdf = await fetch(base + '/vendor/pdf.min.js');
  assert.equal(pdf.status, 200, 'pdf.js is served by the server itself');
});

test('TV design: Royal Heritage by default, only the super admin can change it', async () => {
  const keep = cookie; // super admin
  const created = await call('POST', '/api/hotels', { name: 'Theme Inn', rooms: '1-2', managerUsername: 'themeinn', managerPassword: 'theme123' });
  assert.equal(created.status, 200);
  const { id: hid, code } = created.body.hotel;
  const tvTheme = async () => (await (await fetch(`${base}/api/tv/state?room=1&device=th&hotel=${code}`)).json()).content.tvTheme || 'royal';
  assert.equal(await tvTheme(), 'royal');

  // The owner saves the content page: other fields change, the design cannot.
  cookie = '';
  await call('POST', '/api/login', { username: 'themeinn', password: 'theme123' });
  assert.equal((await call('PUT', '/api/content', { content: { checkoutTime: '11:00 AM', tvTheme: 'royal' } })).status, 200);
  const denied = await call('PUT', '/api/content', { content: { tvTheme: 'navy' } });
  assert.equal(denied.status, 403);
  assert.equal(await tvTheme(), 'royal');

  // The super admin enters the hotel and picks a design; unknown names are refused.
  cookie = keep;
  assert.equal((await call('POST', `/api/hotels/${hid}/enter`)).status, 200);
  assert.equal((await call('PUT', '/api/content', { content: { tvTheme: 'disco' } })).status, 400);
  for (const th of ['navy', 'resort', 'night', 'golden', 'aurora', 'ocean', 'sand', 'neon', 'cinema', 'garden', 'business', 'classic', 'royal', 'maroon']) {
    assert.equal((await call('PUT', '/api/content', { content: { tvTheme: th } })).status, 200);
  }
  assert.equal(await tvTheme(), 'maroon');

  // The owner can still save the page while the super admin's choice stays.
  cookie = '';
  await call('POST', '/api/login', { username: 'themeinn', password: 'theme123' });
  assert.equal((await call('PUT', '/api/content', { content: { checkoutTime: '12:00 PM', tvTheme: 'maroon' } })).status, 200);
  assert.equal(await tvTheme(), 'maroon');
  cookie = keep;
});
