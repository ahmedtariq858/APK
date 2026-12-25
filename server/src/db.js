import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { hashPassword, sha256 } from './util.js';

const SCHEMA_VERSION = 2;

/** All tables are per hotel (hotel_id); users with role 'superadmin' belong to no hotel. */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS hotels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER REFERENCES hotels(id),
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    pass_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('superadmin','reception','kitchen','manager','technician','housekeeping')),
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hotel_id INTEGER,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS rooms (
    hotel_id INTEGER NOT NULL,
    number TEXT NOT NULL,
    floor TEXT NOT NULL DEFAULT '',
    guest_name TEXT,
    language TEXT NOT NULL DEFAULT 'bn',
    checkin_at INTEGER,
    checkout_at INTEGER,
    PRIMARY KEY (hotel_id, number)
  );
  CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    hotel_id INTEGER NOT NULL DEFAULT 1,
    room TEXT,
    ip TEXT,
    version TEXT,
    model TEXT,
    last_seen INTEGER
  );
  CREATE TABLE IF NOT EXISTS offline_minutes (
    hotel_id INTEGER NOT NULL,
    day TEXT NOT NULL,
    room TEXT NOT NULL,
    minutes INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (hotel_id, day, room)
  );
  CREATE TABLE IF NOT EXISTS notices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL DEFAULT 1,
    target_type TEXT NOT NULL CHECK (target_type IN ('all','floor','room')),
    target TEXT NOT NULL DEFAULT '',
    style TEXT NOT NULL CHECK (style IN ('ticker','popup')),
    text_bn TEXT NOT NULL DEFAULT '',
    text_en TEXT NOT NULL DEFAULT '',
    starts_at INTEGER,
    ends_at INTEGER,
    created_by TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL DEFAULT 1,
    category TEXT NOT NULL DEFAULT '',
    name_bn TEXT NOT NULL,
    name_en TEXT NOT NULL DEFAULT '',
    description_bn TEXT NOT NULL DEFAULT '',
    description_en TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL DEFAULT 0,
    image TEXT,
    available INTEGER NOT NULL DEFAULT 1,
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL DEFAULT 1,
    client_id TEXT UNIQUE,
    room TEXT NOT NULL,
    guest_name TEXT,
    items TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    total INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','preparing','delivered','cancelled')),
    billed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER,
    at INTEGER NOT NULL,
    username TEXT,
    action TEXT NOT NULL,
    detail TEXT
  );
  CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL DEFAULT 1,
    at INTEGER NOT NULL,
    room TEXT,
    kind TEXT NOT NULL,
    message TEXT NOT NULL,
    seen INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL,
    number INTEGER NOT NULL,
    room TEXT NOT NULL,
    guest_name TEXT NOT NULL DEFAULT '',
    period_from INTEGER,
    period_to INTEGER,
    lines TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    discount INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at INTEGER NOT NULL,
    UNIQUE (hotel_id, number)
  );
  CREATE TABLE IF NOT EXISTS hotel_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    months INTEGER NOT NULL DEFAULT 1,
    paid_until INTEGER,
    note TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    business TEXT NOT NULL DEFAULT '',
    contact TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    lang TEXT NOT NULL DEFAULT '',
    done INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_orders_hotel ON orders(hotel_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_devices_hotel ON devices(hotel_id, room);
  CREATE INDEX IF NOT EXISTS idx_notices_hotel ON notices(hotel_id);
`;

export function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'hotel.db'));
  db.exec('PRAGMA journal_mode = WAL;');
  const version = db.prepare('PRAGMA user_version').get().user_version;
  const hasOldRooms = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='rooms'").get();
  if (version < SCHEMA_VERSION && hasOldRooms) migrateFromSingleHotel(db);
  db.exec(SCHEMA);
  addColumns(db);
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}; PRAGMA foreign_keys = ON;`);
  seed(db);
  return db;
}

/** Columns added after schema v2 (subscription per hotel, room rate per night). Safe to run every start. */
function addColumns(db) {
  const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  const h = cols('hotels');
  if (!h.includes('fee')) db.exec('ALTER TABLE hotels ADD COLUMN fee INTEGER NOT NULL DEFAULT 0');
  if (!h.includes('plan')) db.exec("ALTER TABLE hotels ADD COLUMN plan TEXT NOT NULL DEFAULT ''");
  if (!h.includes('paid_until')) db.exec('ALTER TABLE hotels ADD COLUMN paid_until INTEGER');
  // What the account's screens are: hotel rooms, digital signage, or a showroom's demo TVs.
  if (!h.includes('kind')) db.exec("ALTER TABLE hotels ADD COLUMN kind TEXT NOT NULL DEFAULT 'hotel'");
  // Signage proof of play: what each screen showed, when and for how long.
  db.exec(`CREATE TABLE IF NOT EXISTS plays (id INTEGER PRIMARY KEY AUTOINCREMENT, hotel_id INTEGER NOT NULL, room TEXT NOT NULL,
    cid TEXT, name TEXT, type TEXT, started_at INTEGER NOT NULL, seconds INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_plays_hotel ON plays(hotel_id, started_at);`);
  if (!cols('rooms').includes('rate')) db.exec('ALTER TABLE rooms ADD COLUMN rate INTEGER');
  // a watermark the platform owner puts on a customer's screens (e.g. "Powered by …" on a trial); the customer can't remove it
  if (!cols('hotels').includes('wm')) db.exec("ALTER TABLE hotels ADD COLUMN wm TEXT NOT NULL DEFAULT ''");
  // the TV's own address in the shop's network (192.168.x.x), reported by the app — for ADB / finding the TV
  if (!cols('devices').includes('lan_ip')) db.exec('ALTER TABLE devices ADD COLUMN lan_ip TEXT');
  // Per-user access: a JSON list of permissions chosen when the user is created (null = the role's defaults).
  if (!cols('users').includes('perms')) db.exec('ALTER TABLE users ADD COLUMN perms TEXT');
  // Check-out bill: discount reason, service charge and VAT, how the guest paid.
  const inv = cols('invoices');
  if (!inv.includes('discount_note')) db.exec("ALTER TABLE invoices ADD COLUMN discount_note TEXT NOT NULL DEFAULT ''");
  if (!inv.includes('service_pct')) db.exec('ALTER TABLE invoices ADD COLUMN service_pct REAL NOT NULL DEFAULT 0');
  if (!inv.includes('service_charge')) db.exec('ALTER TABLE invoices ADD COLUMN service_charge INTEGER NOT NULL DEFAULT 0');
  if (!inv.includes('vat_pct')) db.exec('ALTER TABLE invoices ADD COLUMN vat_pct REAL NOT NULL DEFAULT 0');
  if (!inv.includes('vat')) db.exec('ALTER TABLE invoices ADD COLUMN vat INTEGER NOT NULL DEFAULT 0');
  if (!inv.includes('payment')) db.exec("ALTER TABLE invoices ADD COLUMN payment TEXT NOT NULL DEFAULT ''");
  db.exec('CREATE INDEX IF NOT EXISTS idx_invoices_hotel ON invoices(hotel_id, created_at)');
  // Room-service bill number (per hotel, given when the order is delivered) and when it was delivered.
  const o = cols('orders');
  if (!o.includes('bill_no')) db.exec('ALTER TABLE orders ADD COLUMN bill_no INTEGER');
  if (!o.includes('delivered_at')) db.exec('ALTER TABLE orders ADD COLUMN delivered_at INTEGER');
  // Guest's mobile and ID documents (all optional), kept for the stay and copied onto the invoice.
  const r = cols('rooms');
  for (const c of ['guest_phone', 'guest_nid', 'guest_passport', 'guest_license']) if (!r.includes(c)) db.exec(`ALTER TABLE rooms ADD COLUMN ${c} TEXT`);
  const inv2 = cols('invoices');
  if (!inv2.includes('guest_info')) db.exec('ALTER TABLE invoices ADD COLUMN guest_info TEXT');
  if (!inv2.includes('paid')) db.exec('ALTER TABLE invoices ADD COLUMN paid INTEGER'); // NULL = invoice from before payments were recorded
  if (!inv2.includes('due')) db.exec('ALTER TABLE invoices ADD COLUMN due INTEGER');
  // Money received from a guest: advance at check-in, part payments during the stay, the final payment, dues collected later.
  db.exec(`CREATE TABLE IF NOT EXISTS guest_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL,
    room TEXT NOT NULL,
    stay INTEGER,
    invoice_id INTEGER,
    kind TEXT NOT NULL,
    amount INTEGER NOT NULL,
    method TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS idx_gpay_stay ON guest_payments(hotel_id, room, stay)');
  if (!cols('guest_payments').includes('booking_id')) db.exec('ALTER TABLE guest_payments ADD COLUMN booking_id INTEGER');
  // Advance bookings: a room reserved for a guest from a future date, with reminders for the staff.
  db.exec(`CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL,
    room TEXT NOT NULL,
    guest_name TEXT NOT NULL,
    phone TEXT, nid TEXT, passport TEXT, license TEXT,
    checkin_at INTEGER NOT NULL,
    checkout_at INTEGER NOT NULL,
    rate INTEGER,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'booked',
    reminders TEXT NOT NULL DEFAULT '[]',
    reminded TEXT NOT NULL DEFAULT '[]',
    noshow_alerted INTEGER NOT NULL DEFAULT 0,
    created_by TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS idx_bookings ON bookings(hotel_id, status, checkin_at)');
  // Every TV connects with its own 6-digit token, made by the super admin (kind 'demo' = the shared token of a demo link).
  db.exec(`CREATE TABLE IF NOT EXISTS tv_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL,
    token TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL DEFAULT 'tv',
    status TEXT NOT NULL DEFAULT 'new',
    device_id TEXT,
    room TEXT,
    model TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at INTEGER NOT NULL,
    expires_at INTEGER,
    activated_at INTEGER,
    last_seen INTEGER
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS idx_tokens_hotel ON tv_tokens(hotel_id, status)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_tokens_device ON tv_tokens(device_id)');
  if (!cols('hotels').includes('tv_limit')) db.exec('ALTER TABLE hotels ADD COLUMN tv_limit INTEGER'); // NULL = no limit
  // New role "housekeeping": the role list is a CHECK on the users table, so older databases get the table rebuilt
  // (same columns and rows; foreign keys off meanwhile, so logins are kept).
  const usersSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get()?.sql || '';
  if (usersSql && !usersSql.includes("'housekeeping'")) {
    const next = usersSql.replace(/^CREATE TABLE\s+("?)users\1/i, 'CREATE TABLE users_new').replace("'technician')", "'technician','housekeeping')");
    if (next.includes('users_new') && next.includes("'housekeeping'")) {
      db.exec('PRAGMA foreign_keys = OFF'); // node:sqlite turns them on by default: dropping users would delete every login
      db.exec('BEGIN');
      try {
        db.exec(next);
        db.exec('INSERT INTO users_new SELECT * FROM users; DROP TABLE users; ALTER TABLE users_new RENAME TO users;');
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    }
  }
  // Housekeeping: each room's cleaning state, "do not disturb", and guests' service requests.
  const rh = cols('rooms');
  if (!rh.includes('hk_status')) db.exec("ALTER TABLE rooms ADD COLUMN hk_status TEXT NOT NULL DEFAULT 'ready'"); // ready|dirty|cleaning|inspect|ooo
  if (!rh.includes('hk_by')) db.exec('ALTER TABLE rooms ADD COLUMN hk_by TEXT');
  if (!rh.includes('hk_at')) db.exec('ALTER TABLE rooms ADD COLUMN hk_at INTEGER');
  if (!rh.includes('dnd')) db.exec('ALTER TABLE rooms ADD COLUMN dnd INTEGER NOT NULL DEFAULT 0');
  db.exec(`CREATE TABLE IF NOT EXISTS service_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hotel_id INTEGER NOT NULL,
    room TEXT NOT NULL,
    guest_name TEXT,
    type TEXT NOT NULL,
    label TEXT NOT NULL,
    label_en TEXT,
    qty INTEGER NOT NULL DEFAULT 1,
    detail TEXT,
    detail_en TEXT,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    source TEXT NOT NULL DEFAULT 'tv',
    client_id TEXT,
    maint INTEGER NOT NULL DEFAULT 0,
    due_at INTEGER,
    assigned_to TEXT,
    assigned_name TEXT,
    created_by TEXT,
    created_at INTEGER NOT NULL,
    taken_at INTEGER,
    done_at INTEGER,
    alerted INTEGER NOT NULL DEFAULT 0
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS idx_sr_hotel ON service_requests(hotel_id, status, created_at)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_sr_room ON service_requests(hotel_id, room, created_at)');
}

/** Version 1 (one hotel per server) → version 2: everything becomes hotel #1, 'admin' becomes the super admin. */
function migrateFromSingleHotel(db) {
  const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  if (cols('rooms').includes('hotel_id')) return;
  console.log('[migrate] এক-হোটেল ডেটাবেস → অনেক-হোটেল (সব ডেটা হোটেল #১-এ)');
  db.exec('PRAGMA foreign_keys = OFF; BEGIN;');
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS hotels (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, code TEXT UNIQUE NOT NULL,
      note TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL)`);
    const content = getKv(db, 'content');
    const name = content?.hotelName?.bn || 'হোটেল ১';
    db.prepare('INSERT INTO hotels (id, name, code, created_at) VALUES (1, ?, ?, ?)').run(name, newHotelCode(db), Date.now());

    db.exec(`ALTER TABLE rooms RENAME TO rooms_v1;
      CREATE TABLE rooms (hotel_id INTEGER NOT NULL, number TEXT NOT NULL, floor TEXT NOT NULL DEFAULT '', guest_name TEXT,
        language TEXT NOT NULL DEFAULT 'bn', checkin_at INTEGER, checkout_at INTEGER, PRIMARY KEY (hotel_id, number));
      INSERT INTO rooms SELECT 1, number, floor, guest_name, language, checkin_at, checkout_at FROM rooms_v1;
      DROP TABLE rooms_v1;`);

    db.exec(`ALTER TABLE users RENAME TO users_v1;
      CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, hotel_id INTEGER REFERENCES hotels(id), username TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL DEFAULT '', pass_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('superadmin','reception','kitchen','manager','technician','housekeeping')),
        active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL);
      INSERT INTO users SELECT id, CASE WHEN username = 'admin' THEN NULL ELSE 1 END, username, display_name, pass_hash,
        CASE WHEN username = 'admin' THEN 'superadmin' ELSE role END, active, created_at FROM users_v1;
      DROP TABLE users_v1;`);

    db.exec(`DROP TABLE IF EXISTS sessions;
      ALTER TABLE offline_minutes RENAME TO offline_v1;
      CREATE TABLE offline_minutes (hotel_id INTEGER NOT NULL, day TEXT NOT NULL, room TEXT NOT NULL, minutes INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (hotel_id, day, room));
      INSERT INTO offline_minutes SELECT 1, day, room, minutes FROM offline_v1;
      DROP TABLE offline_v1;`);

    for (const t of ['devices', 'notices', 'menu_items', 'orders', 'alerts']) {
      if (!cols(t).includes('hotel_id')) db.exec(`ALTER TABLE ${t} ADD COLUMN hotel_id INTEGER NOT NULL DEFAULT 1`);
    }
    if (!cols('audit_log').includes('hotel_id')) db.exec('ALTER TABLE audit_log ADD COLUMN hotel_id INTEGER');
    db.exec('UPDATE audit_log SET hotel_id = 1');

    for (const k of ['content', 'tv']) {
      const v = getKv(db, k);
      if (v) { setKv(db, `${k}:1`, v); db.prepare('DELETE FROM kv WHERE key = ?').run(k); }
    }
    db.exec('COMMIT;');
  } catch (e) {
    db.exec('ROLLBACK;');
    throw e;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

export const DEFAULT_CONTENT = {
  hotelName: { bn: 'হোটেল সোনারগাঁও প্যালেস', en: 'Sonargaon Palace Hotel' },
  welcome: { bn: 'আপনার থাকা আনন্দময় হোক', en: 'We hope you enjoy your stay' },
  logo: '',
  background: '',
  wifi: { ssid: 'Hotel-Guest', password: 'welcome123' },
  receptionPhone: '0',
  checkoutTime: '12:00',
  services: [
    { icon: '🍽', name: { bn: 'রেস্টুরেন্ট', en: 'Restaurant' }, hours: '07:00 – 23:00', note: { bn: 'নিচতলা', en: 'Ground floor' } },
    { icon: '🏊', name: { bn: 'সুইমিং পুল', en: 'Swimming pool' }, hours: '06:00 – 21:00', note: { bn: 'ছাদ', en: 'Rooftop' } },
    { icon: '🏋', name: { bn: 'জিম', en: 'Gym' }, hours: '24 ঘণ্টা / 24 hours', note: { bn: '২য় তলা', en: '2nd floor' } },
    { icon: '💆', name: { bn: 'স্পা', en: 'Spa' }, hours: '10:00 – 20:00', note: { bn: 'আগে বুকিং দিন', en: 'Booking required' } },
    { icon: '👕', name: { bn: 'লন্ড্রি', en: 'Laundry' }, hours: '08:00 – 18:00', note: { bn: 'রিসেপশনে ফোন করুন', en: 'Call reception' } }
  ],
  nearby: [
    { icon: '🏛', name: { bn: 'জাতীয় জাদুঘর', en: 'National Museum' }, distance: '2.5 km' },
    { icon: '🛍', name: { bn: 'বসুন্ধরা সিটি', en: 'Bashundhara City' }, distance: '1.8 km' },
    { icon: '🏥', name: { bn: 'স্কয়ার হাসপাতাল', en: 'Square Hospital' }, distance: '1.2 km' },
    { icon: '🌳', name: { bn: 'রমনা পার্ক', en: 'Ramna Park' }, distance: '3.0 km' }
  ],
  liveTv: { mode: 'tuner', package: '', channels: [] },
  weather: { city: { bn: 'ঢাকা', en: 'Dhaka' }, lat: 23.8103, lon: 90.4125 },
  address: '',
  email: '',
  invoiceFooter: 'আমাদের সাথে থাকার জন্য ধন্যবাদ · Thank you for staying with us',
  // Promo / ad slides: on the home screen and as a screensaver when nobody touches the remote.
  promos: [],
  promo: { interval: 8, screensaver: 5, home: true },
  // Guest-screen features the hotel can switch off.
  qr: { wifi: true, menu: true },
  showBill: true,
  cast: true,
  // Check-out bill defaults (percent); 0 = not charged.
  billing: { vatPct: 0, servicePct: 0 }
};

export const DEFAULT_TV_SETTINGS = {
  pin: '1234',
  combo: ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'],
  maxVolume: 80,
  clearPackages: ['com.netflix.ninja', 'com.netflix.mediaclient', 'com.google.android.youtube.tv', 'com.amazon.amazonvideo.livingroom'],
  kiosk: false
};

const SAMPLE_MENU = [
  ['নাস্তা / Breakfast', 'পরোটা ও ডিম ভাজি', 'Paratha & omelette', 250],
  ['নাস্তা / Breakfast', 'কন্টিনেন্টাল ব্রেকফাস্ট', 'Continental breakfast', 550],
  ['প্রধান খাবার / Mains', 'কাচ্চি বিরিয়ানি', 'Kacchi biryani', 650],
  ['প্রধান খাবার / Mains', 'চিকেন কারি ও ভাত', 'Chicken curry & rice', 480],
  ['প্রধান খাবার / Mains', 'ভেজিটেবল ফ্রাইড রাইস', 'Vegetable fried rice', 380],
  ['পানীয় / Drinks', 'চা', 'Tea', 80],
  ['পানীয় / Drinks', 'কফি', 'Coffee', 150],
  ['পানীয় / Drinks', 'ফ্রেশ জুস', 'Fresh juice', 220]
];

/** Six-character code staff type into a TV to join it to a hotel (no 0/O/1/I to avoid mix-ups). */
export function newHotelCode(db) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    const code = Array.from(crypto.randomBytes(6), (b) => abc[b % abc.length]).join('');
    if (!db.prepare('SELECT 1 FROM hotels WHERE code = ?').get(code)) return code;
  }
}

/** "101-106, 201-206, 301" → [{number:'101', floor:'1'}, …] */
export function parseRooms(spec) {
  const out = [];
  for (const part of String(spec || '').split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    const nums = m ? range(+m[1], +m[2]) : [part];
    for (const n of nums) {
      const s = String(n);
      if (!/^[\w-]{1,10}$/.test(s)) throw Object.assign(new Error(`রুম নম্বর ঠিক নয়: ${s}`), { status: 400, expose: true });
      out.push({ number: s, floor: /^\d{3,4}$/.test(s) ? s.slice(0, s.length - 2) : '' });
    }
  }
  if (out.length > 1000) throw Object.assign(new Error('একবারে ১০০০-এর বেশি রুম নয়'), { status: 400, expose: true });
  return out;
}
const range = (a, b) => (b >= a && b - a < 1000 ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : []);

/** New hotel with its own content, TV settings, rooms and a sample menu. Returns the hotel row. */
export const KINDS = ['hotel', 'signage', 'showroom'];

export function createHotel(db, { name, rooms = '101-106, 201-206', note = '', fee = 0, plan = '', paidUntil = null, code: fixedCode = null, kind = 'hotel' }) {
  const now = Date.now();
  const code = fixedCode && !db.prepare('SELECT 1 FROM hotels WHERE code = ?').get(fixedCode) ? fixedCode : newHotelCode(db);
  const k = KINDS.includes(kind) ? kind : 'hotel';
  const id = Number(db.prepare('INSERT INTO hotels (name, code, note, fee, plan, paid_until, kind, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(name, code, note, fee, plan, paidUntil, k, now).lastInsertRowid);
  setKv(db, `content:${id}`, { ...DEFAULT_CONTENT, hotelName: { bn: name, en: name } });
  const { pin, ...tv } = DEFAULT_TV_SETTINGS;
  const salt = sha256(crypto.randomBytes(16).toString('hex')).slice(0, 16);
  setKv(db, `tv:${id}`, { ...tv, pinSalt: salt, pinHash: sha256(salt + pin), pinIsDefault: true });
  const insRoom = db.prepare('INSERT OR IGNORE INTO rooms (hotel_id, number, floor) VALUES (?,?,?)');
  for (const r of parseRooms(rooms)) insRoom.run(id, r.number, r.floor);
  if (k === 'hotel') {
    const insMenu = db.prepare('INSERT INTO menu_items (hotel_id, category, name_bn, name_en, price, sort) VALUES (?,?,?,?,?,?)');
    SAMPLE_MENU.forEach((m, i) => insMenu.run(id, ...m, i));
  }
  return db.prepare('SELECT * FROM hotels WHERE id = ?').get(id);
}

function seed(db) {
  const now = Date.now();
  if (!db.prepare("SELECT 1 FROM users WHERE role = 'superadmin'").get()) {
    const pw = process.env.ADMIN_PASSWORD || 'admin123';
    const taken = db.prepare("SELECT 1 FROM users WHERE username = 'admin'").get();
    const username = taken ? 'superadmin' : 'admin';
    db.prepare('INSERT INTO users (hotel_id, username, display_name, pass_hash, role, created_at) VALUES (NULL,?,?,?,?,?)')
      .run(username, 'Super Admin', hashPassword(pw), 'superadmin', now);
    console.log(`[seed] সুপার অ্যাডমিন: ${username} / ${process.env.ADMIN_PASSWORD ? '(ADMIN_PASSWORD)' : 'admin123'} — প্রথম লগইনের পর পাসওয়ার্ড বদলান।`);
  }
  if (!db.prepare('SELECT 1 FROM hotels').get()) {
    // SEED_HOTEL_* (optional): on a server without a disk (Render free plan) the database is new after every
    // restart; a fixed code keeps the TVs connected to the re-created hotel without setting them up again.
    const code = String(process.env.SEED_HOTEL_CODE || '').trim().toUpperCase();
    const h = createHotel(db, {
      name: String(process.env.SEED_HOTEL_NAME || '').trim() || 'ডেমো হোটেল',
      rooms: String(process.env.SEED_ROOMS || '').trim() || '101-106, 201-206, 301-306',
      note: 'পরীক্ষার জন্য',
      code: /^[A-Z0-9]{4,10}$/.test(code) ? code : null
    });
    console.log(`[seed] হোটেল তৈরি — টিভি কোড: ${h.code}`);
  }
  // Hotels created by older versions may lack settings.
  for (const h of db.prepare('SELECT id, name FROM hotels').all()) {
    if (!getKv(db, `content:${h.id}`)) setKv(db, `content:${h.id}`, { ...DEFAULT_CONTENT, hotelName: { bn: h.name, en: h.name } });
    if (!getKv(db, `tv:${h.id}`)) {
      const { pin, ...tv } = DEFAULT_TV_SETTINGS;
      const salt = sha256(String(Math.random()) + now).slice(0, 16);
      setKv(db, `tv:${h.id}`, { ...tv, pinSalt: salt, pinHash: sha256(salt + pin), pinIsDefault: true });
    }
  }
}

export function getKv(db, key) {
  const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
  return row ? JSON.parse(row.value) : null;
}

export function setKv(db, key, value) {
  db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}
