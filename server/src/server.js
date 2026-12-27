import { apkInfo as readApk } from './apkinfo.js';
import express from 'express';
import compression from 'compression';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { openDb, getKv, setKv, createHotel, newHotelCode, parseRooms, KINDS } from './db.js';
import { xlsx } from './xlsx.js';
import { zipWriter } from './zipstream.js';
import * as bk from './backup.js';
import {
  sha256, hashPassword, verifyPassword, randomToken,
  parseCidrs, ipAllowed, normalizeIp, todayKey
} from './util.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const SESSION_TTL = 12 * 60 * 60 * 1000;
const OFFLINE_AFTER = 150 * 1000; // TV pings every 60 s; 2.5 min without one = offline
const DAY = 86400000;
const GRACE_DAYS = 5; // after the paid period ends the hotel keeps working this long, with a warning

/**
 * Subscription state of a hotel. paid_until NULL = no limit.
 *   ok (more than 7 days left) · due (7 days or less) · grace (ended, still working) · expired (blocked)
 */
export function licenseOf(h, now = Date.now()) {
  if (!h || h.paid_until == null) return { status: 'ok', paidUntil: null, daysLeft: null, fee: h?.fee || 0, plan: h?.plan || '' };
  const daysLeft = Math.ceil((h.paid_until - now) / DAY);
  const status = daysLeft > 7 ? 'ok' : daysLeft > 0 ? 'due' : now < h.paid_until + GRACE_DAYS * DAY ? 'grace' : 'expired';
  return { status, paidUntil: h.paid_until, daysLeft, graceUntil: h.paid_until + GRACE_DAYS * DAY, fee: h.fee, plan: h.plan };
}
const BD_OFFSET = 6 * 3600000; // Bangladesh time (UTC+6, no daylight saving): subscription dates end at local midnight
/** 23:59:59 Bangladesh time on the given day ('2026-12-31' or a timestamp). */
function endOfDay(v) {
  let y, m, d;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) [y, m, d] = v.slice(0, 10).split('-').map(Number);
  else {
    const t = new Date(Number(v) + BD_OFFSET);
    if (!Number.isFinite(t.getTime())) return NaN;
    [y, m, d] = [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()];
  }
  return Date.UTC(y, m - 1, d, 23, 59, 59) - BD_OFFSET;
}
/** paid_until moved on by whole calendar months, counted from today if the old period already ended. */
function addMonths(from, months) {
  const d = new Date(from);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0); // 31 Jan + 1 month = 28/29 Feb, not 3 Mar
  return d.getTime();
}

/** Guest-TV designs (content.tvTheme). Unset means 'royal' (Royal Heritage), the default for every hotel. */
const TV_THEMES = ['royal', 'classic', 'navy', 'resort', 'night', 'maroon',
  'golden', 'aurora', 'ocean', 'sand', 'neon', 'cinema', 'garden', 'business'];

/**
 * Roles. 'superadmin' is the platform owner: manages hotels and can enter any hotel.
 * Everyone else belongs to exactly one hotel and only ever sees that hotel.
 * 'hotels' and 'apk' are platform-level permissions only the super admin has.
 */
const ROLE_PERMS = {
  superadmin: ['*', 'hotels', 'apk'],
  manager: ['*'],
  reception: ['dashboard', 'checkin', 'notices', 'orders.view', 'housekeeping'],
  kitchen: ['dashboard', 'orders.view', 'orders.manage', 'menu'],
  technician: ['dashboard', 'tv', 'housekeeping'],
  housekeeping: ['housekeeping']
};
const PLATFORM_PERMS = ['hotels', 'apk'];
/** Everything a hotel user can be given, one by one, when the user is created. */
const HOTEL_PERMS = ['dashboard', 'checkin', 'orders.view', 'orders.manage', 'housekeeping', 'notices', 'menu', 'content', 'tv', 'reports', 'users', 'queue'];
/** A user's own permission list (chosen at creation) wins over the role's defaults; managers always have all. */
const permsOf = (user) => {
  if (!user) return [];
  if (user.role === 'superadmin' || user.role === 'manager' || user.perms == null) return ROLE_PERMS[user.role] || [];
  try {
    const p = typeof user.perms === 'string' ? JSON.parse(user.perms) : user.perms;
    return Array.isArray(p) ? p.filter((x) => HOTEL_PERMS.includes(x)) : ROLE_PERMS[user.role] || [];
  } catch { return ROLE_PERMS[user.role] || []; }
};
const can = (user, perm) => {
  const p = permsOf(user);
  if (PLATFORM_PERMS.includes(perm)) return p.includes(perm);
  return p.includes('*') || p.includes(perm);
};
const HOTEL_ROLES = ['manager', 'reception', 'kitchen', 'technician', 'housekeeping'];
/** Requests a guest can send from the TV / phone (the hotel can switch each off and add its own). */
const SERVICE_DEFS = [
  { id: 'clean', icon: 'clean', bn: 'রুম পরিষ্কার করুন', en: 'Clean my room', clean: true },
  { id: 'towels', icon: 'towel', bn: 'তোয়ালে / বিছানা', en: 'Towels / bedding', qty: 4,
    options: [{ bn: 'তোয়ালে', en: 'Towels' }, { bn: 'বিছানার চাদর', en: 'Bed sheet' }, { bn: 'বালিশ', en: 'Pillow' }, { bn: 'কম্বল', en: 'Blanket' }] },
  { id: 'toiletries', icon: 'soap', bn: 'সাবান / শ্যাম্পু / টুথব্রাশ', en: 'Soap / shampoo / toothbrush', qty: 4,
    options: [{ bn: 'সাবান', en: 'Soap' }, { bn: 'শ্যাম্পু', en: 'Shampoo' }, { bn: 'টুথব্রাশ ও পেস্ট', en: 'Toothbrush & paste' }, { bn: 'টয়লেট পেপার', en: 'Toilet paper' }] },
  { id: 'water', icon: 'water', bn: 'খাবার পানি', en: 'Drinking water', qty: 6 },
  { id: 'repair', icon: 'repair', bn: 'কিছু নষ্ট হয়েছে', en: 'Something is broken', maint: true,
    options: [{ bn: 'AC', en: 'AC' }, { bn: 'লাইট / ফ্যান', en: 'Light / fan' }, { bn: 'পানি / বাথরুম', en: 'Water / bathroom' }, { bn: 'টিভি', en: 'TV' },
      { bn: 'দরজা / তালা', en: 'Door / lock' }, { bn: 'অন্য কিছু', en: 'Something else' }] },
  { id: 'wakeup', icon: 'alarm', bn: 'ঘুম ভাঙানোর কল', en: 'Wake-up call', wakeup: true },
  { id: 'luggage', icon: 'bag', bn: 'লাগেজ নিতে আসুন', en: 'Pick up my luggage' },
  { id: 'dnd', icon: 'dnd', bn: 'বিরক্ত করবেন না', en: 'Do not disturb', dnd: true }
];

/**
 * A full disk stops the database and with it the whole server. Before it opens: leftovers of unfinished copies
 * go, and while less than 250 MB is free, the extra safety copies (before a delete / before a restore, oldest
 * first; never the nightly database copies) and recycled files of deleted customers go too.
 */
export function freeDiskSpace(dataDir) {
  const bdir = path.join(dataDir, 'backups');
  const free = () => { try { const s = fs.statfsSync(dataDir); return s.bavail * s.bsize; } catch { return Infinity; } };
  const removed = [];
  let names = [];
  try { names = fs.readdirSync(bdir); } catch { return removed; }
  for (const f of names) if (/^snap-.*\.tmp$/.test(f)) { fs.rmSync(path.join(bdir, f), { force: true }); removed.push(f); }
  const extra = names.filter((f) => /^(pre-delete-|pre-restore-|deleted-)/.test(f))
    .map((f) => { const p = path.join(bdir, f); let t = 0; try { t = fs.statSync(p).mtimeMs; } catch { /* gone */ } return { f, p, t }; })
    .sort((a, b) => a.t - b.t);
  for (const x of extra) {
    if (free() >= 250 * 1048576) break;
    fs.rmSync(x.p, { recursive: true, force: true }); removed.push(x.f);
  }
  if (removed.length) console.warn('[disk] freed space, removed:', removed.join(', '));
  return removed;
}

export function createServer(opts = {}) {
  const dataDir = opts.dataDir || process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  freeDiskSpace(dataDir);
  const db = openDb(dataDir);
  const uploadDir = path.join(dataDir, 'uploads');
  const apkDir = path.join(dataDir, 'apk');
  const backupDir = path.join(dataDir, 'backups');
  for (const d of [uploadDir, apkDir, backupDir]) fs.mkdirSync(d, { recursive: true });

  const adminCidrs = parseCidrs(opts.adminCidrs ?? process.env.ADMIN_ALLOWED_CIDRS);
  const tvCidrs = parseCidrs(opts.tvCidrs ?? process.env.TV_ALLOWED_CIDRS);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);

  // ---------- helpers (every one takes the hotel id `hid`) ----------
  const audit = (hid, user, action, detail) =>
    db.prepare('INSERT INTO audit_log (hotel_id, at, username, action, detail) VALUES (?,?,?,?,?)')
      .run(hid ?? null, Date.now(), user?.username ?? null, action, detail == null ? null : JSON.stringify(detail));

  const getHotel = (hid) => db.prepare('SELECT * FROM hotels WHERE id = ?').get(hid);
  const getRoom = (hid, n) => db.prepare('SELECT * FROM rooms WHERE hotel_id = ? AND number = ?').get(hid, String(n));
  const content = (hid) => getKv(db, `content:${hid}`);
  const platform = () => ({ supportPhone: '', ...(getKv(db, 'platform') || {}) });
  let guestSecret = getKv(db, 'guestSecret');
  if (!guestSecret) { guestSecret = crypto.randomBytes(32).toString('hex'); setKv(db, 'guestSecret', guestSecret); }
  /** Key in the phone-menu QR: tied to hotel, room and this stay, so it stops working at check-out. */
  /** Link a guest can open to see their invoice: invoice id + signature (no login; cannot be guessed). */
  const invoiceToken = (hid, id) => `${id}.${crypto.createHmac('sha256', guestSecret).update(`invoice:${hid}:${id}`).digest('hex').slice(0, 16)}`;
  const guestToken = (hid, room) => crypto.createHmac('sha256', guestSecret).update(`${hid}:${room.number}:${room.checkin_at}`).digest('hex').slice(0, 20);
  const guestPath = (hid, room) => {
    if (!room?.guest_name || !room.checkin_at) return null;
    return `/m/?${new URLSearchParams({ h: getHotel(hid).code, r: room.number, k: guestToken(hid, room) })}`;
  };
  const tvSettings = (hid) => getKv(db, `tv:${hid}`);

  const activeNotices = (hid, room, now = Date.now()) => {
    const rows = db.prepare(`SELECT * FROM notices WHERE hotel_id = ?
      AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at > ?) ORDER BY id`).all(hid, now, now);
    if (!room) return rows;
    return rows.filter((n) => n.target_type === 'all'
      || (n.target_type === 'floor' && n.target === room.floor)
      || (n.target_type === 'room' && n.target === room.number));
  };

  const billLabel = (n) => (n ? `RS-${String(n).padStart(5, '0')}` : '');
  const mapOrder = (o) => ({ ...o, items: JSON.parse(o.items), billed: !!o.billed, bill_label: billLabel(o.bill_no) });
  // paid/due are NULL on invoices made before payments were recorded: those count as fully paid.
  const mapInvoice = (i) => ({ ...i, lines: JSON.parse(i.lines), label: invoiceLabel(i), guest_info: i.guest_info ? JSON.parse(i.guest_info) : null,
    paid: i.paid == null ? i.total : i.paid, due: i.due == null ? 0 : i.due });
  /** Gives an order its room-service bill number (next per hotel) if it has none yet. */
  function ensureBillNo(hid, o) {
    if (o.bill_no) return o.bill_no;
    const n = db.prepare('SELECT COALESCE(MAX(bill_no), 0) + 1 AS n FROM orders WHERE hotel_id = ?').get(hid).n;
    db.prepare('UPDATE orders SET bill_no = ? WHERE id = ? AND bill_no IS NULL').run(n, o.id);
    o.bill_no = n; o.bill_label = billLabel(n);
    return n;
  }
  const invoiceLabel = (i) => `INV-${new Date(i.created_at).getFullYear()}-${String(i.number).padStart(4, '0')}`;

  /**
   * Room-service orders as invoice lines, order by order (oldest first), so the guest sees which order is which:
   * every line carries its order's bill number, date and time. Orders without a bill number get one here.
   */
  function orderLines(orders, hid = null) {
    const lines = [];
    for (const o of [...orders].sort((a, b) => a.created_at - b.created_at || a.id - b.id)) {
      if (hid) ensureBillNo(hid, o);
      for (const it of o.items) {
        lines.push({ desc: it.name_bn + (it.name_en && it.name_en !== it.name_bn ? ` (${it.name_en})` : ''), en: it.name_en || '', qty: it.qty, price: it.price, amount: it.qty * it.price,
          kind: 'order', orderId: o.id, billNo: o.bill_label || billLabel(o.bill_no) || `#${o.id}`, at: o.created_at });
      }
    }
    return lines;
  }

  const PAYMENTS = ['cash', 'card', 'bkash', 'nagad', 'bank', 'due', 'other'];
  const pct = (v, name) => {
    const n = v === '' || v == null ? 0 : Number(v);
    if (!(n >= 0 && n <= 100)) throw bad(`${name} ০–১০০%`);
    return Math.round(n * 100) / 100;
  };
  /** Extra bill lines typed by staff: [{desc, qty, price}] → invoice lines. */
  function extraLines(extra) {
    if (extra == null) return [];
    if (!Array.isArray(extra)) throw bad('অতিরিক্ত লাইন ঠিক নয়');
    const out = [];
    for (const x of extra.slice(0, 30)) {
      const desc = String(x.desc || '').trim().slice(0, 120);
      const qty = Number(x.qty) || 1;
      const price = Math.round(Number(x.price));
      if (!desc) continue;
      if (!(qty > 0) || !Number.isFinite(price)) throw bad(`লাইন ঠিক নয়: ${desc}`);
      out.push({ desc, qty, price, amount: Math.round(qty * price), kind: x.kind === 'room' ? 'room' : 'extra' });
    }
    return out;
  }

  /**
   * The money on an invoice: subtotal − discount (taka, or percent with discountType 'pct'),
   * then service charge on that, then VAT on (after discount + service charge).
   */
  function billTotals(lines, { discount = 0, discountType = 'amount', servicePct = 0, vatPct = 0 } = {}) {
    const subtotal = lines.reduce((t, l) => t + l.amount, 0);
    const d = Number(discount) || 0;
    if (d < 0) throw bad('ছাড় ঠিক নয়');
    const disc = Math.min(subtotal, Math.round(discountType === 'pct' ? (subtotal * pct(d, 'ছাড়')) / 100 : d));
    const sp = pct(servicePct, 'সার্ভিস চার্জ'), vp = pct(vatPct, 'ভ্যাট');
    const service = Math.round(((subtotal - disc) * sp) / 100);
    const vat = Math.round(((subtotal - disc + service) * vp) / 100);
    return { subtotal, discount: disc, servicePct: sp, serviceCharge: service, vatPct: vp, vat, total: subtotal - disc + service + vat };
  }

  /** Saves an invoice (number counts up per hotel) and returns it. */
  function createInvoice(hid, user, { room, guestName = '', from = null, to = null, lines, note = '', discountNote = '', payment = '', guestInfo = null, ...money }) {
    const m = billTotals(lines, money);
    const pay = PAYMENTS.includes(payment) ? payment : '';
    const number = db.prepare('SELECT COALESCE(MAX(number), 0) + 1 AS n FROM invoices WHERE hotel_id = ?').get(hid).n;
    const info = db.prepare(`INSERT INTO invoices (hotel_id, number, room, guest_name, period_from, period_to, lines, subtotal, discount, total, note, created_by, created_at,
        discount_note, service_pct, service_charge, vat_pct, vat, payment)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(hid, number, String(room), String(guestName).slice(0, 80), from, to, JSON.stringify(lines),
      m.subtotal, m.discount, m.total, String(note).slice(0, 300), user?.username ?? null, Date.now(),
      String(discountNote).slice(0, 120), m.servicePct, m.serviceCharge, m.vatPct, m.vat, pay);
    db.prepare('UPDATE invoices SET guest_info = ?, paid = 0, due = total WHERE id = ?')
      .run(guestInfo && Object.values(guestInfo).some(Boolean) ? JSON.stringify(guestInfo) : null, info.lastInsertRowid);
    const inv = mapInvoice(db.prepare('SELECT * FROM invoices WHERE id = ?').get(info.lastInsertRowid));
    audit(hid, user, 'invoice.create', { id: inv.id, label: inv.label, room, total: inv.total });
    return inv;
  }

  function roomOrders(hid, room) {
    if (!room?.checkin_at) return [];
    return db.prepare('SELECT * FROM orders WHERE hotel_id = ? AND room = ? AND created_at >= ? ORDER BY id DESC')
      .all(hid, room.number, room.checkin_at).map(mapOrder);
  }

  /** What the guest owes so far: room rent (nights × rate, if set at check-in) + unbilled room-service orders. */
  function roomBill(hid, room) {
    if (!room?.guest_name || !room.checkin_at) return null;
    const orders = roomOrders(hid, room).filter((o) => !o.billed && o.status !== 'cancelled');
    const lines = orderLines(orders);
    if (room.rate > 0) {
      const nights = Math.max(1, Math.ceil((Date.now() - room.checkin_at) / DAY));
      lines.unshift({ desc: `রুম ভাড়া (Room) — ${nights} রাত`, qty: nights, price: room.rate, amount: nights * room.rate, kind: 'room' });
    }
    const total = lines.reduce((t, l) => t + l.amount, 0);
    const paid = stayPayments(hid, room).reduce((t, x) => t + x.amount, 0);
    return { lines, total, orders, paid, due: total - paid };
  }

  /** The room's current bill with bill numbers given to its orders. */
  function orderLinesBill(hid, bill) {
    const rent = bill.lines.filter((l) => l.kind === 'room');
    return [...rent, ...orderLines(bill.orders, hid)];
  }

  /** Advance and part payments taken during the current stay (not yet on an invoice). */
  function stayPayments(hid, room) {
    if (!room?.checkin_at) return [];
    return db.prepare('SELECT * FROM guest_payments WHERE hotel_id = ? AND room = ? AND stay = ? AND invoice_id IS NULL ORDER BY id')
      .all(hid, room.number, room.checkin_at);
  }
  const PAY_KINDS = ['advance', 'partial', 'final', 'collection'];
  function addPayment(hid, user, { room, stay = null, invoiceId = null, bookingId = null, kind, amount, method = '', note = '' }) {
    const a = Math.round(Number(amount));
    if (!(a > 0)) throw bad('টাকার পরিমাণ ঠিক নয়');
    if (!PAY_KINDS.includes(kind)) throw bad('পেমেন্টের ধরন ঠিক নয়');
    const m = PAYMENTS.includes(method) && method !== 'due' ? method : 'cash';
    const info = db.prepare(`INSERT INTO guest_payments (hotel_id, room, stay, invoice_id, booking_id, kind, amount, method, note, created_by, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(hid, String(room), stay, invoiceId, bookingId, kind, a, m, String(note || '').slice(0, 200), user?.username ?? null, Date.now());
    audit(hid, user, 'payment.add', { room, kind, amount: a, method: m, invoiceId });
    return db.prepare('SELECT * FROM guest_payments WHERE id = ?').get(info.lastInsertRowid);
  }
  /** An invoice with the payments made against it (for printing). */
  function invoiceFull(hid, id) {
    const row = db.prepare('SELECT * FROM invoices WHERE id = ? AND hotel_id = ?').get(Number(id), hid);
    if (!row) return null;
    return { ...mapInvoice(row), payments: db.prepare('SELECT * FROM guest_payments WHERE hotel_id = ? AND invoice_id = ? ORDER BY id').all(hid, row.id),
      share: `/i/${invoiceToken(hid, row.id)}` };
  }
  function settleInvoice(hid, invId) {
    const inv = db.prepare('SELECT total FROM invoices WHERE id = ?').get(invId);
    const paid = db.prepare('SELECT COALESCE(SUM(amount), 0) AS p FROM guest_payments WHERE hotel_id = ? AND invoice_id = ?').get(hid, invId).p;
    db.prepare('UPDATE invoices SET paid = ?, due = ? WHERE id = ?').run(paid, inv.total - paid, invId);
  }

  // One APK per brand on the server (Atithi TV and Rangs Hotel TV can share a server).
  const APKS = { atithi: { kv: 'apk', file: 'hotel-launcher.apk' }, rangs: { kv: 'apk:rangs', file: 'rangs-hotel-tv.apk' },
    signage: { kv: 'apk:signage', file: 'atithi-signage.apk' } };
  const apkInfo = (brand) => {
    const a = getKv(db, APKS[brand].kv);
    return a ? { ...a, url: `/apk/${APKS[brand].file}` } : null;
  };

  function tvPublicSettings(hid) {
    const tv = tvSettings(hid);
    const apk = getKv(db, 'apk');
    return {
      pinSalt: tv.pinSalt, pinHash: tv.pinHash, combo: tv.combo, maxVolume: tv.maxVolume,
      clearPackages: tv.clearPackages, kiosk: !!tv.kiosk,
      latestApk: apk ? { versionCode: apk.versionCode, versionName: apk.versionName, url: '/apk/hotel-launcher.apk', sha256: apk.sha256 } : null
    };
  }

  function roomState(hid, number) {
    const room = getRoom(hid, number);
    const menu = db.prepare('SELECT * FROM menu_items WHERE hotel_id = ? ORDER BY sort, id').all(hid)
      .map((m) => ({ ...m, available: !!m.available }));
    return {
      kind: getHotel(hid)?.kind || 'hotel',
      room: number,
      known: !!room,
      floor: room?.floor ?? '',
      guest: room?.guest_name
        ? { name: room.guest_name, language: room.language, checkinAt: room.checkin_at, checkoutAt: room.checkout_at }
        : null,
      content: content(hid),
      notices: room ? activeNotices(hid, room).map(({ id, style, text_bn, text_en, starts_at, ends_at }) =>
        ({ id, style, text: { bn: text_bn, en: text_en }, startsAt: starts_at, endsAt: ends_at })) : [],
      menu,
      orders: roomOrders(hid, room),
      service: serviceState(hid, room),
      bill: (() => { const b = roomBill(hid, room); return b ? { lines: b.lines, total: b.total, paid: b.paid, due: b.due } : null; })(),
      menuUrl: guestPath(hid, room),
      license: { ordersOff: licenseOf(getHotel(hid)).status === 'expired' },
      tv: tvPublicSettings(hid),
      alert: alertFor(hid, room, number),
      forcedWm: getHotel(hid)?.wm || '',
      brand: getKv(db, 'brand', null),
      queue: getKv(db, `queue:${hid}`, null),
      serverTime: Date.now()
    };
  }
  /** "Show now": the urgent full-screen message, if one is running and meant for this screen (all / its group / it). */
  function alertFor(hid, room, number) {
    const a = getKv(db, `alert:${hid}`, null);
    if (!a || !(a.until > Date.now())) return null;
    const t = String(a.target || '').trim();
    if (t && t !== String(number) && t !== String((room && room.floor) || '')) return null;
    return { id: a.id, text: a.text, bg: a.bg, color: a.color, until: a.until };
  }

  // ---------- realtime hubs ----------
  const key = (hid, room) => `${hid}:${room}`;
  const tvSockets = new Map(); // "hid:room" -> Set<ws>
  const adminSockets = new Set(); // ws with ws.hid
  const pendingCommands = new Map(); // "hid:room" -> [{id, command, args}] for TVs that only poll

  const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };

  function pushRoom(hid, number) {
    const set = tvSockets.get(key(hid, number));
    if (!set || set.size === 0) return;
    const state = roomState(hid, String(number));
    for (const ws of set) send(ws, { type: 'state', state });
  }
  function pushAllRooms(hid) {
    for (const k of tvSockets.keys()) {
      const [h, room] = [Number(k.slice(0, k.indexOf(':'))), k.slice(k.indexOf(':') + 1)];
      if (h === hid) pushRoom(h, room);
    }
  }
  function notifyAdmins(hid, msg) {
    for (const ws of adminSockets) if (ws.hid === hid || (ws.isSuper && msg.type === 'hotels.changed')) send(ws, msg);
  }
  // Signage screens report what they show and whether the picture is on (in memory: it changes every few seconds).
  const screenStatus = new Map(); // key(hid, room) → { now, type, power, at }
  const screenShots = new Map(); // key(hid, room) → { at, jpeg }
  let cmdSeq = 0;
  function sendCommand(hid, rooms, command, args = {}) {
    const cmd = { id: `${Date.now()}-${++cmdSeq}`, command, args };
    let delivered = 0;
    for (const r of rooms) {
      const set = tvSockets.get(key(hid, r));
      if (set && set.size) {
        for (const ws of set) send(ws, { type: 'command', ...cmd });
        delivered++;
      } else {
        const q = pendingCommands.get(key(hid, r)) || [];
        q.push(cmd);
        pendingCommands.set(key(hid, r), q.slice(-10));
      }
    }
    return { delivered, queued: rooms.length - delivered };
  }

  function touchDevice(hid, { id, room, ip, version, model, lan }) {
    if (!id) return;
    const lanIp = /^(10|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}(\.\d{1,3})?$/.test(String(lan || '')) ? String(lan) : null;
    db.prepare(`INSERT INTO devices (id, hotel_id, room, ip, version, model, last_seen, lan_ip) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET hotel_id=excluded.hotel_id, room=excluded.room, ip=excluded.ip,
        version=COALESCE(excluded.version, devices.version), model=COALESCE(excluded.model, devices.model),
        last_seen=excluded.last_seen, lan_ip=COALESCE(excluded.lan_ip, devices.lan_ip)`)
      .run(String(id), hid, room == null ? null : String(room), normalizeIp(ip), version ?? null, model ?? null, Date.now(), lanIp);
  }
  /**
   * The address shown in the panel. Behind Cloudflare and Render the socket only sees their internal 10.x
   * addresses; Cloudflare puts the visitor's in CF-Connecting-IP, and Render adds it last to X-Forwarded-For.
   * For showing only — the network allow-lists keep using the socket address (headers can be faked).
   */
  const IP_RE = /^(\d{1,3}(\.\d{1,3}){3}|[0-9a-f:]{2,39})$/i;
  function shownIp(req) {
    const cf = String(req.headers['cf-connecting-ip'] || '').trim();
    if (IP_RE.test(cf)) return cf;
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean);
    const last = xff[xff.length - 1];
    return last && IP_RE.test(last) ? last : req.socket.remoteAddress;
  }

  function addAlert(hid, room, kind, message) {
    db.prepare('INSERT INTO alerts (hotel_id, at, room, kind, message) VALUES (?,?,?,?,?)').run(hid, Date.now(), room ?? null, kind, message);
    notifyAdmins(hid, { type: 'alert', room, kind, message });
  }

  // ---------- middleware ----------
  // while a restore swaps the database in, nothing else may touch it
  let restoring = false;
  app.use((req, res, next) => (restoring ? res.status(503).json({ error: 'ব্যাকআপ ফেরানো হচ্ছে — সার্ভার রিস্টার্ট হচ্ছে, এক মিনিট পর আবার চেষ্টা করুন' }) : next()));
  app.use(express.json({ limit: '12mb' }));

  const cookieToken = (req) => {
    const m = /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
    return m ? m[1] : null;
  };
  /** The logged-in user plus `hid`: their hotel, or for the super admin the hotel they entered (may be null). */
  function sessionUser(token) {
    if (!token) return null;
    const row = db.prepare(`SELECT u.id, u.username, u.display_name, u.role, u.perms, u.hotel_id AS user_hotel,
        s.hotel_id AS session_hotel, s.expires_at
      FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND u.active = 1`).get(token);
    if (!row || row.expires_at < Date.now()) return null;
    const hid = row.role === 'superadmin' ? row.session_hotel : row.user_hotel;
    if (row.role !== 'superadmin') {
      const h = getHotel(hid);
      if (!h || !h.active) return null; // hotel switched off by the platform owner
    }
    return { ...row, token, hid: hid ?? null };
  }

  const staffOnly = (req, res, next) => {
    if (!ipAllowed(adminCidrs, req.socket.remoteAddress)) return res.status(403).send('অ্যাডমিন প্যানেল শুধু স্টাফ নেটওয়ার্ক থেকে খোলা যায়।');
    next();
  };
  const tvOnly = (req, res, next) => {
    if (!ipAllowed(tvCidrs, req.socket.remoteAddress)) return res.status(403).json({ error: 'forbidden' });
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  };
  const platform_ = () => platform();
  /** auth(perm) for hotel pages (needs a hotel); auth(perm, { platform: true }) for super-admin pages. perm may be a list (any of). */
  const auth = (perm, { platform = false } = {}) => (req, res, next) => {
    const user = sessionUser(cookieToken(req));
    if (!user) return res.status(401).json({ error: 'লগইন করুন' });
    if (perm && ![].concat(perm).some((p) => can(user, p))) return res.status(403).json({ error: 'এই কাজের অনুমতি নেই' });
    if (!platform && !user.hid) return res.status(409).json({ error: 'আগে একটা হোটেল বাছুন', needHotel: true });
    if (!platform && user.role !== 'superadmin' && licenseOf(getHotel(user.hid)).status === 'expired') {
      return res.status(402).json({ error: `সেবার মেয়াদ শেষ হয়েছে। নবায়নের জন্য সেবাদাতার সাথে যোগাযোগ করুন: ${platform_().supportPhone}`, expired: true });
    }
    req.user = user;
    req.hid = user.hid;
    next();
  };
  const wrap = (fn) => (req, res) => {
    try { fn(req, res); } catch (e) {
      if (!e.expose) console.error(e);
      res.status(e.status || 500).json({ error: e.expose ? e.message : 'সার্ভারে সমস্যা হয়েছে' });
    }
  };
  const awrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) {
      if (!e.expose) console.error(e);
      if (!res.headersSent) res.status(e.status || 500).json({ error: e.expose ? e.message : 'সার্ভারে সমস্যা হয়েছে' });
    }
  };
  const bad = (msg) => Object.assign(new Error(msg), { status: 400, expose: true });

  /** Which hotel a TV belongs to: its hotel code, or the only hotel if there is just one. */
  function tvHotel(code) {
    if (code) {
      const h = db.prepare('SELECT * FROM hotels WHERE code = ?').get(String(code).trim().toUpperCase());
      if (!h) throw Object.assign(new Error('হোটেল কোড ঠিক নয়'), { status: 404, expose: true });
      if (!h.active) throw Object.assign(new Error('এই হোটেলের সেবা বন্ধ আছে'), { status: 403, expose: true });
      return h.id;
    }
    const all = db.prepare('SELECT id, active FROM hotels').all();
    if (all.length === 1 && all[0].active) return all[0].id;
    throw bad('হোটেল কোড দিন (টিভি-অ্যাডমিন মেনুতে)');
  }

  // ---------- per-TV tokens ----------
  const TOKENS_ON = opts.tvTokens !== false;
  const TOKEN_DAYS = 30; // an unused token can be put on a TV for 30 days
  function newTokenValue() {
    for (;;) {
      const t = String(100000 + crypto.randomInt(900000));
      if (!db.prepare('SELECT 1 FROM tv_tokens WHERE token = ?').get(t)) return t;
    }
  }
  function createToken(hid, { kind = 'tv', status = 'new', deviceId = null, room = null, model = null, note = '', by = null } = {}) {
    const now = Date.now();
    const token = newTokenValue();
    db.prepare(`INSERT INTO tv_tokens (hotel_id, token, kind, status, device_id, room, model, note, created_by, created_at, expires_at, activated_at, last_seen)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(hid, token, kind, status, deviceId, room, model, note, by, now,
      kind === 'tv' && status === 'new' ? now + TOKEN_DAYS * 86400000 : null, status === 'active' ? now : null, status === 'active' ? now : null);
    return db.prepare('SELECT * FROM tv_tokens WHERE token = ?').get(token);
  }
  // First start with tokens: every TV already connected gets its own token (it switches to it on its next connection).
  if (TOKENS_ON) {
    for (const d of db.prepare(`SELECT d.* FROM devices d JOIN hotels h ON h.id = d.hotel_id WHERE d.id NOT LIKE 'anon-%'
        AND d.id NOT IN (SELECT device_id FROM tv_tokens WHERE device_id IS NOT NULL)`).all()) {
      createToken(d.hotel_id, { status: 'active', deviceId: d.id, room: d.room, model: d.model, note: 'আগে থেকে চালু টিভি — নিজে থেকে দেওয়া', by: 'system' });
    }
  }
  const tokenFails = new Map(); // ip -> timestamps of wrong tokens (stops guessing)
  const tokenErr = (status, message) => Object.assign(new Error(message), { status, expose: true });
  /**
   * Who is this TV? `code` is its 6-digit token (or, for TVs from before tokens, the hotel code — then the
   * device must already hold a token, which is handed back so the TV switches to it).
   * Returns { hid, token, assign }.
   */
  function tvAuth(code, device, room, ip, { clientId } = {}) {
    if (!TOKENS_ON) return { hid: tvHotel(code) };
    const c = String(code || '').trim().toUpperCase();
    const dev = device ? String(device) : '';
    const now = Date.now();
    if (/^\d{6}$/.test(c)) {
      const k = normalizeIp(ip) || '?';
      const fails = (tokenFails.get(k) || []).filter((t) => now - t < 30 * 60000);
      if (fails.length >= 20) throw tokenErr(429, 'অনেকবার ভুল টোকেন — ৩০ মিনিট পর আবার চেষ্টা করুন');
      const t = db.prepare('SELECT * FROM tv_tokens WHERE token = ?').get(c);
      if (!t) { tokenFails.set(k, [...fails, now]); throw tokenErr(404, 'টোকেন ঠিক নয় — সুপার অ্যাডমিনের কাছ থেকে টিভির ৬ অঙ্কের টোকেন নিন'); }
      const h = getHotel(t.hotel_id);
      if (!h || !h.active) throw tokenErr(403, 'এই হোটেলের সেবা বন্ধ আছে');
      if (t.status === 'revoked') throw tokenErr(403, 'এই টিভির টোকেন বন্ধ করা হয়েছে — সুপার অ্যাডমিনের সাথে যোগাযোগ করুন');
      if (t.kind === 'demo') return { hid: t.hotel_id, token: t };
      if (t.status === 'new') {
        if (t.expires_at && t.expires_at < now) throw tokenErr(403, 'টোকেনের মেয়াদ শেষ (৩০ দিন) — নতুন টোকেন নিন');
        if (!dev) throw tokenErr(403, 'টোকেনটি এখনো কোনো টিভিতে চালু হয়নি');
        if (db.prepare("SELECT 1 FROM tv_tokens WHERE device_id = ? AND status = 'active' AND id != ?").get(dev, t.id)) {
          // the TV had another token (moved hotel / re-installed): that one is released
          db.prepare("UPDATE tv_tokens SET status = 'revoked', note = note || ' · অন্য টোকেনে বদলেছে' WHERE device_id = ? AND status = 'active'").run(dev);
        }
        db.prepare("UPDATE tv_tokens SET status = 'active', device_id = ?, room = ?, activated_at = ?, last_seen = ? WHERE id = ?").run(dev, room ? String(room) : null, now, now, t.id);
        audit(t.hotel_id, { username: 'tv' }, 'token.activate', { token: t.token, room, device: dev });
        notifyAdmins(t.hotel_id, { type: 'tokens.changed' });
        return { hid: t.hotel_id, token: { ...t, status: 'active', device_id: dev } };
      }
      if (dev && t.device_id !== dev) throw tokenErr(403, 'এই টোকেন অন্য একটি টিভিতে চালু আছে — এই টিভির জন্য আলাদা টোকেন নিন');
      if (!dev && clientId && !String(clientId).startsWith(t.device_id + '-') && !String(clientId).startsWith('ph-')) throw tokenErr(403, 'এই টোকেন অন্য একটি টিভির');
      db.prepare('UPDATE tv_tokens SET last_seen = ?, room = COALESCE(?, room) WHERE id = ?').run(now, room ? String(room) : null, t.id);
      return { hid: t.hotel_id, token: t };
    }
    // Old way (hotel code / nothing): only for a TV that already has a token — it gets told its token.
    const hid = tvHotel(c);
    let t = dev ? db.prepare("SELECT * FROM tv_tokens WHERE device_id = ? AND hotel_id = ? AND status = 'active'").get(dev, hid) : null;
    if (!t && !dev && clientId) {
      t = db.prepare("SELECT * FROM tv_tokens WHERE hotel_id = ? AND status = 'active' AND ? LIKE device_id || '-%'").get(hid, String(clientId));
    }
    if (!t && dev) throw tokenErr(403, 'এই টিভির জন্য টোকেন লাগবে — সুপার অ্যাডমিনের কাছ থেকে ৬ অঙ্কের টোকেন নিয়ে টিভি-অ্যাডমিনে দিন');
    if (!t && !dev && !clientId) return { hid }; // alerts / command results carry no device: harmless
    if (!t) throw tokenErr(403, 'এই টিভির জন্য টোকেন লাগবে');
    db.prepare('UPDATE tv_tokens SET last_seen = ? WHERE id = ?').run(now, t.id);
    return { hid, token: t, assign: t.token };
  }

  // Health check first: Render may probe it on any domain (even atithitv.com, the landing site).
  app.get('/health', (req, res) => res.json({ ok: true, time: Date.now() }));
  app.use(compression()); // gzip: smaller pages, faster loads (WebSockets are not affected)
  // Browser security headers: no MIME sniffing, no referrer leaks to other sites, HTTPS only once seen over
  // HTTPS, and the admin panel can never be shown inside another site's frame (clickjacking).
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.headers['x-forwarded-proto'] === 'https') res.set('Strict-Transport-Security', 'max-age=15552000');
    if (req.path.startsWith('/admin') || req.path.startsWith('/api/')) res.set('X-Frame-Options', 'DENY');
    next();
  });

  // ---------- landing page (atithitv.com) ----------
  // Requests for the bare domain get the marketing site; the admin panel and TVs live on app.atithitv.com.
  const SITE_DIR = path.join(PUBLIC_DIR, 'site');
  const SITE_HOSTS = String(opts.siteHosts ?? process.env.SITE_HOSTS ?? 'atithitv.com,www.atithitv.com')
    .split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  const APP_URL = String(opts.appUrl ?? process.env.APP_URL ?? 'https://app.atithitv.com').replace(/\/+$/, '');
  const siteStatic = express.static(SITE_DIR, {
    setHeaders: (res, file) => res.set('Cache-Control', file.endsWith('.html') ? 'no-cache' : 'public, max-age=2592000')
  });
  app.use((req, res, next) => {
    const host = String(req.headers.host || '').split(':')[0].toLowerCase();
    if (!SITE_HOSTS.includes(host) || req.path === '/api/leads') return next();
    if (host.startsWith('www.')) return res.redirect(301, `https://${host.slice(4)}${req.originalUrl}`);
    if (/^\/(admin|api|tv|ws|apk|uploads|m|i|demo|vendor|setup)(\/|$)/.test(req.path)) return res.redirect(302, APP_URL + req.originalUrl);
    siteStatic(req, res, () => res.status(404).sendFile(path.join(SITE_DIR, 'index.html')));
  });
  app.use('/site', siteStatic); // preview on any address: /site/

  // ---------- static ----------
  const noCache = { setHeaders: (res) => res.set('Cache-Control', 'no-cache') };
  app.get('/', (req, res) => res.redirect('/admin/'));
  app.use('/tv', express.static(path.join(PUBLIC_DIR, 'tv'), noCache));
  app.get('/admin/manifest.webmanifest', staffOnly, (req, res, next) => {
    const b = getKv(db, 'brand', null);
    if (!b) return next();
    let m; try { m = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'admin', 'manifest.webmanifest'), 'utf8')); } catch { return next(); }
    m.name = m.short_name = b.appName || `${b.en} Remote`;
    if (b.color) m.theme_color = b.color;
    if (b.icon) m.icons = [{ src: b.icon, sizes: '512x512', type: 'image/png' }, { src: b.icon, sizes: '192x192', type: 'image/png' }];
    res.set('Cache-Control', 'no-cache').type('application/manifest+json').send(JSON.stringify(m));
  });
  app.use('/admin', staffOnly, express.static(path.join(PUBLIC_DIR, 'admin'), noCache));
  app.use('/uploads', express.static(uploadDir, { maxAge: '7d', setHeaders: (res) => res.set('Access-Control-Allow-Origin', '*') }));
  app.use('/apk', express.static(apkDir, noCache));
  // Phone setup tool (Termux): curl -fsSL <server>/setup/install.sh | bash
  app.use('/setup', express.static(path.join(PUBLIC_DIR, 'setup'), { setHeaders: (res) => res.set({ 'Cache-Control': 'no-cache', 'Content-Type': 'text/plain; charset=utf-8' }) }));

  // ---------- housekeeping: guests' service requests and each room's cleaning state ----------
  const HK_STATUSES = ['ready', 'dirty', 'cleaning', 'inspect', 'ooo'];
  const CLEAN_TYPES = ['clean', 'checkout_clean', 'room_clean'];
  const SYSTEM_TYPES = {
    checkout_clean: { id: 'checkout_clean', icon: 'clean', bn: 'চেক-আউট পরিষ্কার', en: 'Check-out cleaning', clean: true },
    room_clean: { id: 'room_clean', icon: 'clean', bn: 'রুম পরিষ্কার', en: 'Room cleaning', clean: true }
  };
  /** The hotel's settings, with the built-in requests filled in (new ones show up switched on). */
  function serviceCfg(hid) {
    const c = (content(hid) || {}).service || {};
    const custom = Array.isArray(c.custom) ? c.custom.filter((x) => x && x.id && x.bn) : [];
    const known = new Set([...SERVICE_DEFS.map((d) => d.id), ...custom.map((x) => x.id)]);
    const items = (Array.isArray(c.items) ? c.items : []).filter((x) => x && known.has(x.id));
    for (const id of known) if (!items.some((x) => x.id === id)) items.push({ id, on: true });
    const sla = Number(c.slaMinutes);
    return { enabled: c.enabled !== false, slaMinutes: Number.isFinite(sla) && sla >= 0 ? Math.min(sla, 600) : 15, inspection: !!c.inspection, items, custom };
  }
  /** Requests the guest can choose, in the hotel's order. */
  function serviceItems(hid) {
    const cfg = serviceCfg(hid);
    const defs = new Map([...SERVICE_DEFS, ...cfg.custom.map((x) => ({ id: x.id, icon: x.icon || 'bell', bn: x.bn, en: x.en || x.bn, maint: !!x.maint, custom: true }))].map((d) => [d.id, d]));
    return cfg.items.filter((x) => x.on !== false && defs.has(x.id)).map((x) => defs.get(x.id));
  }
  const serviceDef = (hid, type) => SYSTEM_TYPES[type] || serviceItems(hid).find((d) => d.id === type)
    || [...SERVICE_DEFS, ...serviceCfg(hid).custom].find((d) => d.id === type);
  const mapRequest = (q) => ({ id: q.id, room: q.room, guestName: q.guest_name, type: q.type, label: q.label, labelEn: q.label_en || q.label, qty: q.qty,
    detail: q.detail, detailEn: q.detail_en || q.detail, note: q.note, status: q.status, source: q.source, maint: !!q.maint, dueAt: q.due_at,
    assignedTo: q.assigned_to, assignedName: q.assigned_name, createdBy: q.created_by, createdAt: q.created_at, takenAt: q.taken_at, doneAt: q.done_at,
    icon: (SYSTEM_TYPES[q.type] || SERVICE_DEFS.find((d) => d.id === q.type) || {}).icon || 'bell', late: !!q.alerted && !q.due_at });
  const getRequest = (hid, id) => db.prepare('SELECT * FROM service_requests WHERE id = ? AND hotel_id = ?').get(Number(id), hid);

  /** What the TV / phone shows: the choices, this stay's requests and do-not-disturb. */
  function serviceState(hid, room) {
    const cfg = serviceCfg(hid);
    if (!cfg.enabled) return { on: false };
    const since = room?.checkin_at || Date.now() - DAY;
    const reqs = room ? db.prepare(`SELECT * FROM service_requests WHERE hotel_id = ? AND room = ? AND created_at >= ? AND source IN ('tv','phone')
      ORDER BY (status IN ('new','taken')) DESC, created_at DESC LIMIT 10`).all(hid, room.number, since).map(mapRequest) : [];
    return {
      on: true, dnd: !!room?.dnd,
      items: serviceItems(hid).map((d) => ({ id: d.id, icon: d.icon, label: { bn: d.bn, en: d.en }, qty: d.qty || 0,
        options: (d.options || []).map((o) => ({ bn: o.bn, en: o.en })), wakeup: !!d.wakeup, dnd: !!d.dnd })),
      requests: reqs.map((q) => ({ id: q.id, type: q.type, icon: q.icon, label: { bn: q.label, en: q.labelEn }, qty: q.qty, detail: q.detail ? { bn: q.detail, en: q.detailEn } : null,
        status: q.status, by: q.assignedName ? q.assignedName.split(' ')[0] : '', at: q.createdAt, takenAt: q.takenAt, doneAt: q.doneAt, dueAt: q.dueAt }))
    };
  }
  /** Next time (Bangladesh clock) a "HH:MM" wake-up call falls on. */
  function nextBdTime(hhmm, now = Date.now()) {
    const [h, m] = hhmm.split(':').map(Number);
    const bd = new Date(now + BD_OFFSET);
    let at = Date.UTC(bd.getUTCFullYear(), bd.getUTCMonth(), bd.getUTCDate(), h, m) - BD_OFFSET;
    if (at <= now + 60000) at += DAY;
    return at;
  }
  function hkChanged(hid, room) {
    notifyAdmins(hid, { type: 'service.changed' });
    if (room) pushRoom(hid, room);
  }
  function setRoomHk(hid, number, status, by) {
    db.prepare('UPDATE rooms SET hk_status = ?, hk_by = ?, hk_at = ? WHERE hotel_id = ? AND number = ?').run(status, by || null, Date.now(), hid, String(number));
  }
  /** A new request — from the guest (TV / phone), from staff, or made by the system (check-out). */
  function createRequest(hid, r, { type, qty, detail, note = '', source = 'tv', clientId = null, by = null }) {
    const d = serviceDef(hid, type);
    if (!d || d.dnd) throw bad('এই সেবা এখন বন্ধ আছে');
    if ((source === 'tv' || source === 'phone') && !serviceCfg(hid).enabled) throw bad('এই সেবা এখন বন্ধ আছে');
    if (clientId) {
      const dup = db.prepare('SELECT * FROM service_requests WHERE hotel_id = ? AND client_id = ?').get(hid, String(clientId));
      if (dup) return { request: mapRequest(dup), duplicate: true };
    }
    let det = null, detEn = null, due = null;
    if (d.wakeup) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(detail || ''))) throw bad('ঘুম ভাঙানোর সময় দিন (যেমন 06:30)');
      det = detEn = String(detail);
      due = nextBdTime(det);
    } else if (d.options && d.options.length) {
      const o = d.options.find((x) => x.bn === detail || x.en === detail);
      if (detail && !o) throw bad('বিকল্পটি ঠিক নয়');
      if (o) { det = o.bn; detEn = o.en; }
    } else if (detail) det = detEn = String(detail).slice(0, 60);
    const n = d.qty ? Math.max(1, Math.min(d.qty, Math.round(Number(qty) || 1))) : 1;
    // the same thing asked again while still open: just update the number
    const open = db.prepare(`SELECT * FROM service_requests WHERE hotel_id = ? AND room = ? AND type = ? AND COALESCE(detail,'') = ? AND status IN ('new','taken')`)
      .get(hid, r.number, d.id, det || '');
    if (open && !d.wakeup) {
      if (n !== open.qty) db.prepare('UPDATE service_requests SET qty = ? WHERE id = ?').run(n, open.id);
      hkChanged(hid, r.number);
      return { request: mapRequest(getRequest(hid, open.id)), duplicate: true };
    }
    if (source === 'tv' || source === 'phone') {
      const openN = db.prepare("SELECT COUNT(*) AS n FROM service_requests WHERE hotel_id = ? AND room = ? AND status IN ('new','taken')").get(hid, r.number).n;
      if (openN >= 8) throw bad('অনেকগুলো অনুরোধ এখনো খোলা আছে — রিসেপশনে ফোন করুন');
    }
    const info = db.prepare(`INSERT INTO service_requests (hotel_id, room, guest_name, type, label, label_en, qty, detail, detail_en, note, source, client_id, maint, due_at, created_by, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(hid, r.number, r.guest_name || null, d.id, d.bn, d.en || d.bn, n, det, detEn,
      String(note || '').slice(0, 200), source, clientId ? String(clientId).slice(0, 80) : null, d.maint ? 1 : 0, due, by, Date.now());
    if (d.clean && r.dnd) db.prepare('UPDATE rooms SET dnd = 0 WHERE hotel_id = ? AND number = ?').run(hid, r.number); // asking for cleaning ends "do not disturb"
    const request = mapRequest(getRequest(hid, info.lastInsertRowid));
    if (source === 'tv' || source === 'phone') notifyAdmins(hid, { type: 'service.new', request });
    hkChanged(hid, r.number);
    return { request };
  }
  /** Staff moves a request on: take · assign · release · done · cancel. */
  function requestAction(hid, q, action, user, assignee) {
    const now = Date.now();
    const isClean = CLEAN_TYPES.includes(q.type);
    if (action === 'take' || action === 'assign') {
      if (!['new', 'taken'].includes(q.status)) throw bad('এই অনুরোধ আর খোলা নেই');
      const u = action === 'assign' ? db.prepare('SELECT * FROM users WHERE hotel_id = ? AND username = ? AND active = 1').get(hid, String(assignee || '')) : user;
      if (!u) throw bad('কর্মী পাওয়া যায়নি');
      db.prepare("UPDATE service_requests SET status = 'taken', assigned_to = ?, assigned_name = ?, taken_at = COALESCE(taken_at, ?) WHERE id = ?")
        .run(u.username, u.display_name || u.displayName || u.username, now, q.id);
      if (isClean) setRoomHk(hid, q.room, 'cleaning', u.display_name || u.displayName || u.username);
    } else if (action === 'release') {
      if (q.status !== 'taken') throw bad('এই অনুরোধ কেউ নেয়নি');
      db.prepare("UPDATE service_requests SET status = 'new', assigned_to = NULL, assigned_name = NULL, taken_at = NULL WHERE id = ?").run(q.id);
      if (isClean) setRoomHk(hid, q.room, 'dirty', null);
    } else if (action === 'done') {
      if (!['new', 'taken'].includes(q.status)) throw bad('এই অনুরোধ আর খোলা নেই');
      const who = user.display_name || user.displayName || user.username;
      db.prepare("UPDATE service_requests SET status = 'done', done_at = ?, taken_at = COALESCE(taken_at, ?), assigned_to = COALESCE(assigned_to, ?), assigned_name = COALESCE(assigned_name, ?) WHERE id = ?")
        .run(now, now, user.username, who, q.id);
      if (isClean) setRoomHk(hid, q.room, serviceCfg(hid).inspection ? 'inspect' : 'ready', who);
    } else if (action === 'cancel') {
      if (!['new', 'taken'].includes(q.status)) throw bad('এই অনুরোধ আর খোলা নেই');
      db.prepare("UPDATE service_requests SET status = 'cancelled', done_at = ? WHERE id = ?").run(now, q.id);
    } else throw bad('কাজটি ঠিক নয়');
    audit(hid, user, 'service.' + action, { id: q.id, room: q.room, type: q.type, to: assignee || undefined });
    hkChanged(hid, q.room);
    return mapRequest(getRequest(hid, q.id));
  }
  /** Check-out: room needs cleaning, guest's open small requests are dropped, "do not disturb" ends. */
  function hkOnCheckout(hid, r) {
    db.prepare("UPDATE service_requests SET status = 'cancelled', done_at = ? WHERE hotel_id = ? AND room = ? AND status = 'new' AND source IN ('tv','phone')")
      .run(Date.now(), hid, r.number);
    db.prepare('UPDATE rooms SET dnd = 0 WHERE hotel_id = ? AND number = ?').run(hid, r.number);
    setRoomHk(hid, r.number, 'dirty', null);
    const open = db.prepare(`SELECT 1 FROM service_requests WHERE hotel_id = ? AND room = ? AND type IN ('checkout_clean','room_clean') AND status IN ('new','taken')`).get(hid, r.number);
    if (!open) createRequest(hid, { ...getRoom(hid, r.number), guest_name: null }, { type: 'checkout_clean', source: 'auto', by: 'system' });
    else hkChanged(hid, r.number);
  }
  /** Every minute: requests nobody took in time, and wake-up calls that are due. */
  function serviceTick(now = Date.now()) {
    for (const h of db.prepare('SELECT id FROM hotels WHERE active = 1').all()) {
      const cfg = serviceCfg(h.id);
      let changed = false;
      if (cfg.slaMinutes > 0) {
        for (const q of db.prepare(`SELECT * FROM service_requests WHERE hotel_id = ? AND status = 'new' AND alerted = 0 AND due_at IS NULL
          AND source IN ('tv','phone') AND created_at < ?`).all(h.id, now - cfg.slaMinutes * 60000)) {
          db.prepare('UPDATE service_requests SET alerted = 1 WHERE id = ?').run(q.id);
          addAlert(h.id, q.room, 'service_late', `রুম ${q.room}: “${q.label}${q.detail ? ' · ' + q.detail : ''}” ${cfg.slaMinutes} মিনিটেও কেউ নেয়নি`);
          changed = true;
        }
      }
      for (const q of db.prepare("SELECT * FROM service_requests WHERE hotel_id = ? AND status IN ('new','taken') AND alerted = 0 AND due_at IS NOT NULL AND due_at <= ?").all(h.id, now)) {
        db.prepare('UPDATE service_requests SET alerted = 1 WHERE id = ?').run(q.id);
        addAlert(h.id, q.room, 'wakeup', `⏰ রুম ${q.room}: ঘুম ভাঙানোর সময় (${q.detail}) — এখন ফোন করুন`);
        changed = true;
      }
      if (changed) notifyAdmins(h.id, { type: 'service.changed' });
    }
  }
  function setDnd(hid, r, on) {
    db.prepare('UPDATE rooms SET dnd = ? WHERE hotel_id = ? AND number = ?').run(on ? 1 : 0, hid, r.number);
    notifyAdmins(hid, { type: 'service.changed', dnd: { room: r.number, on: !!on } });
    pushRoom(hid, r.number);
  }

  // ---------- TV API (used by the launcher) ----------
  const tv = express.Router();
  tv.use(tvOnly);

  tv.get('/state', wrap((req, res) => {
    const room = String(req.query.room || '');
    if (!room) throw bad('room দরকার');
    const auth_ = tvAuth(req.query.hotel, req.query.device, room, req.socket.remoteAddress);
    const hid = auth_.hid;
    touchDevice(hid, { id: req.query.device, room, ip: shownIp(req), version: req.query.version, model: req.query.model, lan: req.query.lan });
    const commands = pendingCommands.get(key(hid, room)) || [];
    pendingCommands.delete(key(hid, room));
    res.json({ ...roomState(hid, room), hotelName: getHotel(hid).name, commands, ...(auth_.assign ? { tvToken: auth_.assign } : {}) });
  }));

  tv.post('/heartbeat', wrap((req, res) => {
    const { device, room, version, model, hotel, lan } = req.body || {};
    touchDevice(tvAuth(hotel, device, room, req.socket.remoteAddress).hid, { id: device, room, ip: shownIp(req), version, model, lan });
    res.json({ ok: true });
  }));

  tv.post('/orders', wrap((req, res) => {
    const { room, items, note = '', clientId, hotel, device } = req.body || {};
    const hid = tvAuth(hotel, device, null, req.socket.remoteAddress, { clientId: clientId || 'x' }).hid;
    const r = getRoom(hid, room);
    if (!r) throw bad('অজানা রুম');
    res.json(placeOrder(hid, r, { items, note, clientId }));
  }));

  // Housekeeping / service requests from the TV (only while a guest is checked in).
  const tvGuestRoom = (b, ip) => {
    const hid = tvAuth(b.hotel, b.device, null, ip, { clientId: b.clientId || (b.device ? b.device + '-x' : 'x') }).hid;
    const r = getRoom(hid, b.room);
    if (!r) throw bad('অজানা রুম');
    if (!r.guest_name) throw bad('এই রুমে এখন কোনো অতিথি চেক-ইন নেই');
    return { hid, r };
  };
  tv.post('/service', wrap((req, res) => {
    const b = req.body || {};
    const { hid, r } = tvGuestRoom(b, req.socket.remoteAddress);
    res.json(createRequest(hid, r, { type: String(b.type || ''), qty: b.qty, detail: b.detail, source: 'tv', clientId: b.clientId }));
  }));
  tv.post('/service/cancel', wrap((req, res) => {
    const b = req.body || {};
    const { hid, r } = tvGuestRoom(b, req.socket.remoteAddress);
    const q = getRequest(hid, b.id);
    if (!q || q.room !== r.number || q.status !== 'new' || !['tv', 'phone'].includes(q.source)) throw bad('এই অনুরোধ আর বাতিল করা যায় না');
    db.prepare("UPDATE service_requests SET status = 'cancelled', done_at = ? WHERE id = ?").run(Date.now(), q.id);
    hkChanged(hid, r.number);
    res.json({ ok: true });
  }));
  tv.post('/dnd', wrap((req, res) => {
    const b = req.body || {};
    const { hid, r } = tvGuestRoom(b, req.socket.remoteAddress);
    setDnd(hid, r, !!b.on);
    res.json({ ok: true, dnd: !!b.on });
  }));

  /** A room-service order from the TV or from the guest's phone (prices always from the menu). */
  function placeOrder(hid, r, { items, note = '', clientId }) {
    if (licenseOf(getHotel(hid)).status === 'expired') throw bad('রুম সার্ভিস অর্ডার এখন বন্ধ — রিসেপশনে ফোন করুন');
    if (clientId) {
      const dup = db.prepare('SELECT * FROM orders WHERE client_id = ?').get(String(clientId));
      if (dup) return { order: mapOrder(dup), duplicate: true };
    }
    if (!Array.isArray(items) || items.length === 0) throw bad('অর্ডারে কিছু নেই');
    const lines = [];
    let total = 0;
    for (const it of items) {
      const m = db.prepare('SELECT * FROM menu_items WHERE id = ? AND hotel_id = ?').get(Number(it.id), hid);
      const qty = Math.max(1, Math.min(20, Math.floor(Number(it.qty) || 0)));
      if (!m) throw bad('মেনুতে নেই এমন খাবার');
      if (!m.available) throw bad(`${m.name_bn} এখন পাওয়া যাচ্ছে না`);
      lines.push({ id: m.id, name_bn: m.name_bn, name_en: m.name_en, price: m.price, qty });
      total += m.price * qty;
    }
    const now = Date.now();
    const info = db.prepare(`INSERT INTO orders (hotel_id, client_id, room, guest_name, items, note, total, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(hid, clientId ? String(clientId) : null, r.number, r.guest_name, JSON.stringify(lines), String(note).slice(0, 300), total, now, now);
    const order = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(info.lastInsertRowid));
    notifyAdmins(hid, { type: 'order.new', order });
    pushRoom(hid, r.number);
    return { order };
  }

  tv.post('/alert', wrap((req, res) => {
    const { room, kind, message, hotel } = req.body || {};
    const hid = tvAuth(hotel, null, null, req.socket.remoteAddress).hid;
    const allowed = { pin_lockout: 'টিভি-অ্যাডমিন পিন ৫ বার ভুল দেওয়া হয়েছে', clear_failed: 'অতিথির লগইন মোছা যায়নি', exit: 'টিভিতে লঞ্চার থেকে বের হওয়া হয়েছে' };
    if (!allowed[kind]) throw bad('unknown alert');
    addAlert(hid, room ? String(room) : null, kind, message ? String(message).slice(0, 200) : allowed[kind]);
    res.json({ ok: true });
  }));

  // Command results from TVs that poll instead of using the WebSocket.
  tv.post('/result', wrap((req, res) => {
    const { room, id, command, ok, message, hotel } = req.body || {};
    const hid = tvAuth(hotel, null, null, req.socket.remoteAddress).hid;
    notifyAdmins(hid, { type: 'command.result', room, id, ok: !!ok, message: String(message || '').slice(0, 200) });
    if (command === 'clearGuestData' && !ok) addAlert(hid, room ? String(room) : null, 'clear_failed', 'অতিথির লগইন মোছা যায়নি (Device Owner চালু নেই?)');
    res.json({ ok: true });
  }));

  app.use('/api/tv', tv);

  // ---------- guest phone (QR on the TV → menu, order, bill on the guest's own phone) ----------
  const guest = express.Router();
  const guestLimit = new Map(); // "hid:room" -> [timestamps] (max 15 orders an hour per room)
  function guestRoom(q) {
    const h = db.prepare('SELECT * FROM hotels WHERE code = ?').get(String(q.h || '').trim().toUpperCase());
    if (!h || !h.active) throw Object.assign(new Error('হোটেল পাওয়া যায়নি'), { status: 404, expose: true });
    const r = getRoom(h.id, q.r);
    const expired = () => Object.assign(new Error('এই QR কোডের মেয়াদ শেষ — টিভিতে নতুন QR কোড স্ক্যান করুন'), { status: 403, expose: true });
    if (!r || !r.guest_name || !r.checkin_at) throw expired();
    const want = Buffer.from(guestToken(h.id, r)), got = Buffer.from(String(q.k || ''));
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) throw expired();
    return { h, r };
  }
  guest.get('/state', wrap((req, res) => {
    const { h, r } = guestRoom(req.query);
    const c = content(h.id) || {};
    const bill = roomBill(h.id, r);
    res.json({
      hotelName: c.hotelName || { bn: h.name, en: h.name }, logo: c.logo || '', room: r.number,
      guestName: r.guest_name, language: r.language, receptionPhone: c.receptionPhone || '',
      wifi: c.qr?.wifi === false ? null : c.wifi, showBill: c.showBill !== false,
      menu: db.prepare('SELECT id, category, name_bn, name_en, description_bn, description_en, price, image, available FROM menu_items WHERE hotel_id = ? ORDER BY sort, id').all(h.id)
        .map((m) => ({ ...m, available: !!m.available })),
      orders: roomOrders(h.id, r).slice(0, 20), bill: bill ? { lines: bill.lines, total: bill.total, paid: bill.paid, due: bill.due } : null,
      service: serviceState(h.id, r),
      ordersOff: licenseOf(h).status === 'expired'
    });
  }));
  guest.post('/orders', wrap((req, res) => {
    const b = req.body || {};
    const { h, r } = guestRoom(b);
    const k = key(h.id, r.number);
    const recent = (guestLimit.get(k) || []).filter((t) => t > Date.now() - 3600000);
    if (recent.length >= 15) throw bad('এক ঘণ্টায় অনেক অর্ডার হয়েছে — রিসেপশনে ফোন করুন');
    const out = placeOrder(h.id, r, { items: b.items, note: b.note, clientId: b.clientId ? `ph-${String(b.clientId).slice(0, 40)}` : null });
    if (!out.duplicate) { recent.push(Date.now()); guestLimit.set(k, recent); }
    res.json(out);
  }));
  guest.post('/service', wrap((req, res) => {
    const b = req.body || {};
    const { h, r } = guestRoom(b);
    const k = key(h.id, r.number) + ':sr';
    const recent = (guestLimit.get(k) || []).filter((t) => t > Date.now() - 3600000);
    if (recent.length >= 20) throw bad('এক ঘণ্টায় অনেক অনুরোধ হয়েছে — রিসেপশনে ফোন করুন');
    const out = b.type === 'dnd' ? (setDnd(h.id, r, !!b.on), { ok: true, dnd: !!b.on })
      : createRequest(h.id, r, { type: String(b.type || ''), qty: b.qty, detail: b.detail, source: 'phone', clientId: b.clientId ? `ph-${String(b.clientId).slice(0, 40)}` : null });
    if (!out.duplicate) { recent.push(Date.now()); guestLimit.set(k, recent); }
    res.json(out);
  }));
  guest.post('/service/cancel', wrap((req, res) => {
    const b = req.body || {};
    const { h, r } = guestRoom(b);
    const q = getRequest(h.id, b.id);
    if (!q || q.room !== r.number || q.status !== 'new' || !['tv', 'phone'].includes(q.source)) throw bad('এই অনুরোধ আর বাতিল করা যায় না');
    db.prepare("UPDATE service_requests SET status = 'cancelled', done_at = ? WHERE id = ?").run(Date.now(), q.id);
    hkChanged(h.id, r.number);
    res.json({ ok: true });
  }));
  // The guest's invoice from a link (WhatsApp / SMS). No ID numbers, no staff names.
  guest.get('/invoice/:t', wrap((req, res) => {
    const m = /^(\d+)\.([a-f0-9]{16})$/.exec(String(req.params.t));
    const row = m && db.prepare('SELECT id, hotel_id FROM invoices WHERE id = ?').get(Number(m[1]));
    const want = row && invoiceToken(row.hotel_id, row.id);
    if (!row || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[0].padEnd(want.length).slice(0, want.length)))) {
      return res.status(404).json({ error: 'ইনভয়েস পাওয়া যায়নি · Invoice not found' });
    }
    const inv = invoiceFull(row.hotel_id, row.id);
    const c = content(row.hotel_id);
    const gi = inv.guest_info || {};
    res.set('Cache-Control', 'no-store');
    res.json({
      hotel: { name: c.hotelName || { bn: getHotel(row.hotel_id).name }, logo: c.logo || '', address: c.address || '', phone: c.receptionPhone && c.receptionPhone !== '0' ? c.receptionPhone : '',
        email: c.email || '', footer: c.invoiceFooter || '' },
      invoice: { label: inv.label, created_at: inv.created_at, room: inv.room, guest_name: inv.guest_name, phone: gi.phone || '', period_from: inv.period_from, period_to: inv.period_to,
        lines: inv.lines, subtotal: inv.subtotal, discount: inv.discount, discount_note: inv.discount_note, service_pct: inv.service_pct, service_charge: inv.service_charge,
        vat_pct: inv.vat_pct, vat: inv.vat, total: inv.total, paid: inv.paid, due: inv.due, payment: inv.payment,
        payments: inv.payments.map((x) => ({ created_at: x.created_at, kind: x.kind, method: x.method, amount: x.amount })) }
    });
  }));
  app.use('/api/guest', guest);
  app.get(['/i', '/i/:t'], (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(PUBLIC_DIR, 'i', 'index.html')));
  app.use('/m', express.static(path.join(PUBLIC_DIR, 'm'), noCache));
  // Live demo in any browser: the guest screen with an on-screen remote (no TV needed).
  app.use('/demo', express.static(path.join(PUBLIC_DIR, 'demo'), noCache));
  const qrLib = path.join(__dirname, '..', 'node_modules', 'qrcode-generator', 'qrcode.js');
  app.get('/vendor/qrcode.js', (req, res) => (fs.existsSync(qrLib) ? res.set('Cache-Control', 'public, max-age=86400').sendFile(qrLib) : res.sendStatus(404)));
  // pdf.js for the admin panel (a PDF's pages become pictures in the browser) — served from here, no CDN needed
  const pdfLib = (f) => path.join(__dirname, '..', 'vendor', f); // pdf.js 3.11.174 (Apache-2.0), copied in
  app.get(['/vendor/pdf.min.js', '/vendor/pdf.worker.min.js'], (req, res) => {
    const f = pdfLib(path.basename(req.path));
    return fs.existsSync(f) ? res.set('Cache-Control', 'public, max-age=604800').type('application/javascript').sendFile(f) : res.sendStatus(404);
  });

  // ---------- free demo requests from the website (public) ----------
  const leadHits = new Map(); // ip -> [timestamps]
  app.post('/api/leads', express.json({ limit: '16kb' }), (req, res) => {
    const b = req.body || {};
    if (b.website) return res.json({ ok: true }); // honeypot filled in: a bot
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const recent = (leadHits.get(ip) || []).filter((t) => t > Date.now() - 3600000);
    if (recent.length >= 5) return res.status(429).json({ error: 'too many requests' });
    const f = (k, n) => String(b[k] || '').trim().slice(0, n);
    // the product they ask about goes first in the message (no new column needed)
    const prod = { signage: 'Atithi Signage', tv: 'Atithi TV', both: 'Atithi TV + Signage' }[f('product', 10)] || '';
    const lead = { name: f('name', 80), business: f('business', 120), contact: f('contact', 120), city: f('city', 60), message: ((prod ? '[' + prod + '] ' : '') + f('message', 1000)).trim(), lang: f('lang', 5) };
    if (!lead.name || !lead.contact) return res.status(400).json({ error: 'নাম আর ফোন/ইমেইল দিন' });
    recent.push(Date.now()); leadHits.set(ip, recent);
    db.prepare('INSERT INTO leads (name, business, contact, city, message, lang, created_at) VALUES (?,?,?,?,?,?,?)')
      .run(lead.name, lead.business, lead.contact, lead.city, lead.message, lead.lang, Date.now());
    for (const ws of adminSockets) if (ws.isSuper) send(ws, { type: 'lead.new' });
    res.json({ ok: true });
  });

  // ---------- staff API ----------
  const api = express.Router();
  api.use(staffOnly);

  const publicUser = (u) => ({
    id: u.id, username: u.username, displayName: u.display_name, role: u.role,
    perms: permsOf(u)
  });
  const publicHotel = (h) => (h ? { id: h.id, name: h.name, code: h.code, active: !!h.active, kind: h.kind || 'hotel' } : null);

  // Password guessing: after 8 wrong passwords for one username from one address, or 30 from one address,
  // that address waits 15 minutes; 30 wrong passwords for one username from anywhere pause that username for 15 minutes.
  const loginFails = new Map(); // key → timestamps of recent failures
  const LOGIN_WINDOW = 15 * 60000;
  const failsOf = (k, now) => (loginFails.get(k) || []).filter((t) => now - t < LOGIN_WINDOW);
  api.post('/login', wrap((req, res) => {
    const { username, password } = req.body || {};
    const now = Date.now();
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const name = String(username || '').toLowerCase();
    const kUser = `${ip}|${name}`, kIp = `ip|${ip}`, kName = `u|${name}`; // kName: also caps guessing from many addresses
    if (failsOf(kUser, now).length >= 8 || failsOf(kIp, now).length >= 30 || failsOf(kName, now).length >= 30) {
      return res.status(429).json({ error: 'অনেকবার ভুল পাসওয়ার্ড — ১৫ মিনিট পর আবার চেষ্টা করুন' });
    }
    const u = db.prepare('SELECT * FROM users WHERE username = ? AND active = 1').get(String(username || ''));
    if (!u || !verifyPassword(password || '', u.pass_hash)) {
      audit(u?.hotel_id, { username: String(username || '') }, 'login.failed');
      for (const k of [kUser, kIp, kName]) loginFails.set(k, [...failsOf(k, now), now]);
      if (loginFails.size > 5000) for (const [k, v] of loginFails) if (!v.some((t) => now - t < LOGIN_WINDOW)) loginFails.delete(k);
      return res.status(401).json({ error: 'ইউজারনেম বা পাসওয়ার্ড ভুল' });
    }
    loginFails.delete(kUser);
    if (u.role !== 'superadmin') {
      const h = getHotel(u.hotel_id);
      if (!h || !h.active) return res.status(403).json({ error: 'আপনার হোটেলের অ্যাকাউন্ট এখন বন্ধ। সেবাদাতার সাথে যোগাযোগ করুন।' });
    }
    const token = randomToken();
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    // The super admin starts in the only hotel if there is just one, otherwise on the hotel list.
    let startHotel = null;
    if (u.role === 'superadmin') {
      const all = db.prepare('SELECT id FROM hotels').all();
      if (all.length === 1) startHotel = all[0].id;
    }
    db.prepare('INSERT INTO sessions (token, user_id, hotel_id, expires_at) VALUES (?,?,?,?)').run(token, u.id, startHotel, Date.now() + SESSION_TTL);
    res.set('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL / 1000}`);
    audit(u.hotel_id, u, 'login');
    res.json({ user: publicUser(u) });
  }));

  api.post('/logout', wrap((req, res) => {
    const t = cookieToken(req);
    if (t) db.prepare('DELETE FROM sessions WHERE token = ?').run(t);
    res.set('Set-Cookie', 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    res.json({ ok: true });
  }));

  api.get('/me', auth(null, { platform: true }), wrap((req, res) => {
    const hotel = req.hid ? getHotel(req.hid) : null;
    const tvs = req.hid ? tvSettings(req.hid) : null;
    res.json({ user: publicUser(req.user), hotel: publicHotel(hotel), warnings: { defaultPin: !!tvs?.pinIsDefault },
      license: hotel ? licenseOf(hotel) : null, supportPhone: platform().supportPhone });
  }));

  api.post('/me/password', auth(null, { platform: true }), wrap((req, res) => {
    const { current, next } = req.body || {};
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!verifyPassword(current || '', u.pass_hash)) throw bad('বর্তমান পাসওয়ার্ড ভুল');
    if (!next || String(next).length < 6) throw bad('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষর');
    db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(next), u.id);
    audit(req.hid, req.user, 'password.change');
    res.json({ ok: true });
  }));

  // ----- platform: hotels (super admin only) -----
  api.get('/hotels', auth('hotels', { platform: true }), wrap((req, res) => {
    const now = Date.now();
    const hotels = db.prepare('SELECT * FROM hotels ORDER BY id').all().map((h) => {
      const rooms = db.prepare('SELECT COUNT(*) AS n, SUM(guest_name IS NOT NULL) AS g FROM rooms WHERE hotel_id = ?').get(h.id);
      const dev = db.prepare('SELECT COUNT(*) AS n, SUM(last_seen > ?) AS on_ FROM devices WHERE hotel_id = ?').get(now - OFFLINE_AFTER, h.id);
      const orders = db.prepare("SELECT COUNT(*) AS n FROM orders WHERE hotel_id = ? AND status IN ('new','preparing')").get(h.id).n;
      const users = db.prepare('SELECT COUNT(*) AS n FROM users WHERE hotel_id = ?').get(h.id).n;
      const managers = db.prepare("SELECT username FROM users WHERE hotel_id = ? AND role = 'manager' ORDER BY id").all(h.id).map((u) => u.username);
      return { ...publicHotel(h), note: h.note, wm: h.wm || '', createdAt: h.created_at, rooms: rooms.n, guests: rooms.g || 0, license: licenseOf(h, now),
        paidTotal: db.prepare('SELECT COALESCE(SUM(amount), 0) AS t FROM hotel_payments WHERE hotel_id = ?').get(h.id).t,
        tvs: dev.n, tvsOnline: dev.on_ || 0, activeOrders: orders, users, managers };
    });
    res.json({ hotels, current: req.hid, platform: platform() });
  }));

  api.post('/hotels', auth('hotels', { platform: true }), wrap((req, res) => {
    const { name, rooms = '101-106', note = '', managerUsername, managerPassword, managerName = '', fee = 0, plan = '', trialDays = '', kind = 'hotel' } = req.body || {};
    if (!KINDS.includes(kind)) throw bad('ধরন ঠিক নয়');
    const feeN = Math.max(0, Math.round(Number(fee) || 0));
    const days = String(trialDays).trim() === '' ? null : Math.round(Number(trialDays));
    if (days != null && !(days >= 1 && days <= 3660)) throw bad('প্রথম মেয়াদ ১–৩৬৬০ দিন (খালি = সীমাহীন)');
    if (!String(name || '').trim()) throw bad('হোটেলের নাম দিন');
    if (managerUsername != null && managerUsername !== '') {
      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(String(managerUsername))) throw bad('ম্যানেজারের ইউজারনেম ৩–৩০ অক্ষর (a-z, 0-9)');
      if (!managerPassword || String(managerPassword).length < 6) throw bad('ম্যানেজারের পাসওয়ার্ড কমপক্ষে ৬ অক্ষর');
      if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(managerUsername)) throw bad('এই ইউজারনেম আগেই আছে');
    }
    parseRooms(rooms); // validate before creating anything
    db.exec('BEGIN');
    let hotel;
    try {
      hotel = createHotel(db, { name: String(name).trim().slice(0, 80), rooms, note: String(note).slice(0, 200),
        fee: feeN, plan: String(plan).slice(0, 40), paidUntil: days == null ? null : Date.now() + days * DAY, kind });
      if (managerUsername) {
        db.prepare('INSERT INTO users (hotel_id, username, display_name, pass_hash, role, created_at) VALUES (?,?,?,?,?,?)')
          .run(hotel.id, managerUsername, managerName || 'Manager', hashPassword(managerPassword), 'manager', Date.now());
      }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    audit(hotel.id, req.user, 'hotel.create', { name: hotel.name, managerUsername });
    res.json({ hotel: publicHotel(hotel) });
  }));

  // ---- brand (white-label): the name, logo and colour this server's panel, screens and phone app show.
  // Not set = Atithi as before. Only the super admin changes it.
  const hexOr = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : '');
  const urlOr = (v) => { const s = String(v || '').trim(); return /^\/uploads\/[\w.-]+$/.test(s) || /^https:\/\/[^\s"'<>]{4,300}$/.test(s) ? s : ''; };
  const txt = (v, n) => String(v || '').replace(/[<>]/g, '').trim().slice(0, n);
  function cleanBrand(b) {
    const o = { bn: txt(b.bn, 40), en: txt(b.en, 40), tvBn: txt(b.tvBn, 40), tvEn: txt(b.tvEn, 40), sgBn: txt(b.sgBn, 40), sgEn: txt(b.sgEn, 40),
      appName: txt(b.appName, 30), domain: txt(b.domain, 80).replace(/^https?:\/\//, ''), logo: urlOr(b.logo), mark: urlOr(b.mark), icon: urlOr(b.icon), color: hexOr(b.color) };
    if (!o.en && !o.bn) return null;
    if (!o.en) o.en = o.bn; if (!o.bn) o.bn = o.en;
    return o;
  }
  app.get('/api/brand.js', (req, res) => res.set({ 'Cache-Control': 'no-cache', 'Content-Type': 'application/javascript; charset=utf-8' })
    .send(`window.BRAND=${JSON.stringify(getKv(db, 'brand', null)).replace(/</g, '\\u003c')};`));
  api.get('/brand', wrap((req, res) => res.json({ brand: getKv(db, 'brand', null) })));
  api.put('/brand', auth('hotels', { platform: true }), wrap((req, res) => {
    const b = req.body && req.body.brand ? cleanBrand(req.body.brand) : null;
    setKv(db, 'brand', b);
    audit(null, req.user, 'brand.set', { name: b ? b.en : '(Atithi)' });
    for (const h of db.prepare('SELECT id FROM hotels').all()) pushAllRooms(h.id);
    res.json({ brand: b });
  }));

  // ---- signage: "Show now" — one urgent message on every screen / a group / one screen, for a few minutes.
  // Kept apart from the signage settings, so it does not count as a change of them (pendrive screens stay).
  const hexc = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d);
  api.post('/signage/alert', auth('content'), wrap((req, res) => {
    const b = req.body || {};
    const text = String(b.text || '').trim().slice(0, 300);
    if (!text) throw bad('বার্তা লিখুন');
    const minutes = Math.max(1, Math.min(1440, Math.round(Number(b.minutes) || 5)));
    const a = { id: crypto.randomBytes(4).toString('hex'), text, bg: hexc(b.bg, '#c4161f'), color: hexc(b.color, '#ffffff'),
      target: String(b.target || '').trim().slice(0, 60), until: Date.now() + minutes * 60000, by: req.user.username };
    setKv(db, `alert:${req.hid}`, a);
    audit(req.hid, req.user, 'signage.alert', { text: text.slice(0, 60), minutes, target: a.target });
    pushAllRooms(req.hid);
    res.json({ alert: a });
  }));
  api.get('/signage/alert', auth('content'), wrap((req, res) => {
    const a = getKv(db, `alert:${req.hid}`, null);
    res.json({ alert: a && a.until > Date.now() ? a : null });
  }));
  api.delete('/signage/alert', auth('content'), wrap((req, res) => {
    setKv(db, `alert:${req.hid}`, null);
    audit(req.hid, req.user, 'signage.alertOff', {});
    pushAllRooms(req.hid);
    res.json({ ok: true });
  }));

  // ---- signage: token / queue display. Counters call the next number of one shared sequence ("token 42 → counter 3").
  // Sent to the screens as a small message of its own (not the whole state), so it shows at once.
  const queueOf = (hid) => getKv(db, `queue:${hid}`, null) || { counters: [{ id: 'c1', name: 'কাউন্টার ১', now: 0 }], last: 0, call: null, prefix: '' };
  const queuePush = (hid, q) => {
    setKv(db, `queue:${hid}`, q);
    for (const [k, set] of tvSockets) if (k.startsWith(hid + ':')) for (const ws of set) send(ws, { type: 'queue', queue: q });
    notifyAdmins(hid, { type: 'queue', queue: q });
  };
  api.get('/queue', auth('queue'), wrap((req, res) => res.json({ queue: queueOf(req.hid) })));
  api.put('/queue/setup', auth('content'), wrap((req, res) => {
    const b = req.body || {}, q = queueOf(req.hid);
    const list = Array.isArray(b.counters) ? b.counters.slice(0, 30) : [];
    if (!list.length) throw bad('অন্তত একটা কাউন্টার দিন');
    q.counters = list.map((c, i) => {
      const id = /^[\w-]{1,20}$/.test(String(c.id || '')) ? String(c.id) : 'c' + (i + 1);
      const old = (q.counters || []).find((x) => x.id === id);
      return { id, name: String(c.name || `কাউন্টার ${i + 1}`).trim().slice(0, 40), now: old ? old.now : 0 };
    });
    q.prefix = String(b.prefix || '').trim().slice(0, 4);
    queuePush(req.hid, q);
    audit(req.hid, req.user, 'queue.setup', { counters: q.counters.length });
    res.json({ queue: q });
  }));
  api.post('/queue/:counter/:action', auth('queue'), wrap((req, res) => {
    const q = queueOf(req.hid), c = (q.counters || []).find((x) => x.id === req.params.counter);
    const act = req.params.action;
    if (act === 'reset') { q.last = 0; q.counters.forEach((x) => { x.now = 0; }); q.call = null; }
    else {
      if (!c) return res.status(404).json({ error: 'কাউন্টার নেই' });
      if (act === 'next') { q.last = (Number(q.last) || 0) + 1; c.now = q.last; }
      else if (act === 'set') { const n = Math.max(0, Math.min(99999, Math.round(Number((req.body || {}).number) || 0))); c.now = n; q.last = Math.max(Number(q.last) || 0, n); }
      else if (act !== 'recall') throw bad('অজানা কাজ');
      q.call = { counter: c.id, number: c.now, at: Date.now() };
    }
    queuePush(req.hid, q);
    res.json({ queue: q });
  }));

  // Delete a customer for good (super admin): the account's name must be typed to confirm, a full safety copy
  // (database + files) is made first, then every row of the account goes; uploaded files only when no other
  // account uses them. The account's screens and sign-ins are cut off at once.
  const HOTEL_TABLES = ['service_requests', 'tv_tokens', 'bookings', 'guest_payments', 'plays', 'hotel_payments', 'invoices', 'alerts',
    'orders', 'menu_items', 'notices', 'offline_minutes', 'devices', 'rooms', 'audit_log'];
  api.delete('/hotels/:id', auth('hotels', { platform: true }), awrap(async (req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'কাস্টমার নেই' });
    if (String((req.body || {}).confirm || '').trim() !== String(h.name).trim()) throw bad('নিশ্চিত করতে কাস্টমারের পুরো নাম হুবহু লিখুন');
    // the files this account uses, and whether anything else still points at them
    const mine = new Set(), others = [];
    const own = [getKv(db, `content:${h.id}`, {}), db.prepare('SELECT * FROM menu_items WHERE hotel_id = ?').all(h.id)];
    JSON.stringify(own).replace(/\/uploads\/([\w.-]+)/g, (m, f) => { mine.add(f); return m; });
    for (const r of db.prepare("SELECT key, value FROM kv WHERE key LIKE 'content:%' AND key <> ?").all(`content:${h.id}`)) others.push(r.value);
    others.push(JSON.stringify(db.prepare('SELECT image FROM menu_items WHERE hotel_id <> ?').all(h.id)));
    const elsewhere = others.join('\n');
    // safety copy: the database only (small); the customer's own files are moved, not copied (see below)
    const stamp = bdStamp(), safety = `pre-delete-${h.id}-${stamp}.db`;
    const dbSize = (() => { try { return fs.statSync(path.join(dataDir, 'hotel.db')).size; } catch { return 0; } })();
    try { const st = fs.statfsSync(dataDir); if (st.bavail * st.bsize < dbSize * 2 + 50 * 1048576) throw bad('সার্ভারের ডিস্কে জায়গা কম — আগে জায়গা খালি করুন বা Render-এ ডিস্ক বাড়ান'); } catch (e) { if (e.expose) throw e; }
    db.exec(`VACUUM INTO '${path.join(backupDir, safety).replace(/'/g, "''")}'`);
    const old = fs.readdirSync(backupDir).filter((f) => /^pre-delete-\d+-\d{8}-\d{4}\.(db|tar\.gz)$/.test(f)).sort();
    for (const f of old.slice(0, -10)) fs.rmSync(path.join(backupDir, f), { force: true });
    const users = db.prepare('SELECT id FROM users WHERE hotel_id = ?').all(h.id).map((u) => u.id);
    db.exec('BEGIN');
    try {
      for (const t of HOTEL_TABLES) db.prepare(`DELETE FROM ${t} WHERE hotel_id = ?`).run(h.id);
      for (const u of users) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u);
      db.prepare('UPDATE sessions SET hotel_id = NULL WHERE hotel_id = ?').run(h.id); // the super admin was inside it
      db.prepare('DELETE FROM users WHERE hotel_id = ?').run(h.id);
      db.prepare('DELETE FROM kv WHERE key IN (?, ?, ?, ?)').run(`content:${h.id}`, `tv:${h.id}`, `alert:${h.id}`, `queue:${h.id}`);
      db.prepare('DELETE FROM hotels WHERE id = ?').run(h.id);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    // its own files go to a recycle folder (a move on the same disk, no extra space), emptied after 14 days
    let removed = 0;
    const bin = path.join(backupDir, `deleted-${h.id}-${stamp}`);
    for (const f of mine) {
      if (elsewhere.includes('/uploads/' + f)) continue;
      const from = path.join(uploadDir, path.basename(f));
      if (!fs.existsSync(from)) continue;
      try { fs.mkdirSync(bin, { recursive: true }); fs.renameSync(from, path.join(bin, path.basename(f))); removed++; } catch { /* already gone */ }
    }
    for (const [k, set] of tvSockets) if (k.startsWith(h.id + ':')) for (const ws of set) { try { ws.close(4004, 'deleted'); } catch { /* ignore */ } }
    audit(null, req.user, 'hotel.delete', { id: h.id, name: h.name, code: h.code, kind: h.kind, filesRemoved: removed, safety });
    res.json({ ok: true, filesRemoved: removed, safety });
  }));

  api.put('/hotels/:id', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    const { name, note, active, newCode, fee, plan, paidUntil, kind, wm } = req.body || {};
    if (wm != null) { db.prepare('UPDATE hotels SET wm = ? WHERE id = ?').run(String(wm).trim().slice(0, 60), h.id); setTimeout(() => pushAllRooms(h.id), 0); }
    if (kind != null) {
      if (!KINDS.includes(kind)) throw bad('ধরন ঠিক নয়');
      db.prepare('UPDATE hotels SET kind = ? WHERE id = ?').run(kind, h.id);
    }
    if (name != null && !String(name).trim()) throw bad('হোটেলের নাম দিন');
    if (fee != null) db.prepare('UPDATE hotels SET fee = ? WHERE id = ?').run(Math.max(0, Math.round(Number(fee) || 0)), h.id);
    if (plan != null) db.prepare('UPDATE hotels SET plan = ? WHERE id = ?').run(String(plan).slice(0, 40), h.id);
    if (paidUntil !== undefined) {
      const pu = paidUntil === '' || paidUntil === null ? null : endOfDay(paidUntil);
      if (pu !== null && !Number.isFinite(pu)) throw bad('মেয়াদের তারিখ ঠিক নয়');
      db.prepare('UPDATE hotels SET paid_until = ? WHERE id = ?').run(pu, h.id);
    }
    const code = newCode ? newHotelCode(db) : h.code;
    db.prepare('UPDATE hotels SET name = ?, note = ?, active = ?, code = ? WHERE id = ?')
      .run(name != null ? String(name).trim().slice(0, 80) : h.name, note != null ? String(note).slice(0, 200) : h.note,
        active != null ? (active ? 1 : 0) : h.active, code, h.id);
    if (active === false) {
      db.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE hotel_id = ?)').run(h.id);
      for (const [k, set] of tvSockets) if (k.startsWith(`${h.id}:`)) for (const ws of set) ws.close();
    }
    audit(h.id, req.user, 'hotel.update', { name, active, newCode: !!newCode, fee, plan, paidUntil });
    pushAllRooms(h.id);
    res.json({ hotel: publicHotel(getHotel(h.id)) });
  }));

  // Subscription payments: each one moves the paid-until date on by whole months.
  api.get('/hotels/:id/payments', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    res.json({ hotel: { ...publicHotel(h), fee: h.fee, plan: h.plan, license: licenseOf(h) },
      payments: db.prepare('SELECT * FROM hotel_payments WHERE hotel_id = ? ORDER BY id DESC').all(h.id) });
  }));
  api.post('/hotels/:id/payments', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    const { amount, months = 1, note = '' } = req.body || {};
    const amt = Math.round(Number(amount));
    const m = Math.round(Number(months));
    if (!(amt >= 0)) throw bad('টাকার পরিমাণ ঠিক নয়');
    if (!(m >= 0 && m <= 36)) throw bad('মাস ০–৩৬');
    const base = h.paid_until && h.paid_until > Date.now() ? h.paid_until : endOfDay(Date.now());
    const until = m ? addMonths(base, m) : h.paid_until;
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE hotels SET paid_until = ? WHERE id = ?').run(until, h.id);
      db.prepare('INSERT INTO hotel_payments (hotel_id, amount, months, paid_until, note, created_by, created_at) VALUES (?,?,?,?,?,?,?)')
        .run(h.id, amt, m, until, String(note).slice(0, 200), req.user.username, Date.now());
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    audit(h.id, req.user, 'hotel.payment', { amount: amt, months: m, paidUntil: until });
    pushAllRooms(h.id);
    res.json({ ok: true, license: licenseOf(getHotel(h.id)) });
  }));
  api.get('/leads', auth('hotels', { platform: true }), wrap((req, res) => {
    res.json({ leads: db.prepare('SELECT * FROM leads ORDER BY id DESC LIMIT 300').all() });
  }));
  api.post('/leads/:id', auth('hotels', { platform: true }), wrap((req, res) => {
    db.prepare('UPDATE leads SET done = ? WHERE id = ?').run(req.body?.done ? 1 : 0, Number(req.params.id));
    res.json({ ok: true });
  }));
  api.put('/platform', auth('hotels', { platform: true }), wrap((req, res) => {
    const { supportPhone } = req.body || {};
    const next = { ...platform(), supportPhone: String(supportPhone ?? '').trim().slice(0, 40) };
    setKv(db, 'platform', next);
    res.json({ platform: next });
  }));

  // ----- platform: backups (super admin only) -----
  // Full backup = a consistent copy of the database (VACUUM INTO, well under a second at this size)
  // + every uploaded file, as .tar.gz. The server keeps running.
  const bdStamp = () => new Date(Date.now() + BD_OFFSET).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
  api.get('/backup', auth('hotels', { platform: true }), async (req, res) => {
    res.set('Content-Type', 'application/gzip');
    res.set('Content-Disposition', `attachment; filename="atithi-tv-backup-${bdStamp()}.tar.gz"`);
    try {
      await bk.writeArchive(db, uploadDir, backupDir, res);
      setKv(db, 'lastBackupDownload', Date.now());
      audit(null, req.user, 'backup.download');
    } catch (e) {
      console.error('[backup]', e.message);
      if (!res.headersSent) res.status(500).json({ error: 'ব্যাকআপ বানানো যায়নি: ' + e.message });
      else res.destroy(e);
    }
  });

  // Cloud copy (S3-compatible: Backblaze B2, Cloudflare R2, AWS S3). Encrypted before it leaves the server.
  const cloudCfg = opts.cloud !== undefined ? opts.cloud : bk.s3ConfigFromEnv();
  const cloud = cloudCfg ? bk.s3Client(cloudCfg) : null;
  const encKey = String(opts.backupKey !== undefined ? opts.backupKey : process.env.BACKUP_ENCRYPT_KEY || '');
  const CLOUD_PREFIX = 'atithi-tv/';
  const KEEP_DAILY = 30, KEEP_MONTHLY = 12;
  let cloudRun = null;
  const cloudInfo = () => ({ configured: !!cloud, keyOk: encKey.length >= 16, bucket: cloud?.bucket || null, host: cloud?.host || null,
    keepDaily: KEEP_DAILY, keepMonthly: KEEP_MONTHLY, ...(getKv(db, 'cloudBackup') || {}), running: !!cloudRun });
  /** One cloud backup: archive → encrypt → upload (daily + the month's first) → drop old ones. */
  function cloudBackup() {
    if (cloudRun) return cloudRun;
    cloudRun = (async () => {
      const st = getKv(db, 'cloudBackup') || {};
      const now = Date.now();
      const day = new Date(now + BD_OFFSET).toISOString().slice(0, 10);
      const tmp = path.join(backupDir, `cloud-${now}.tar.gz`), encFile = tmp + '.atb';
      try {
        if (!cloud) throw new Error('ক্লাউড ব্যাকআপ চালু নেই');
        if (encKey.length < 16) throw new Error('BACKUP_ENCRYPT_KEY নেই বা ১৬ অক্ষরের কম — চাবি ছাড়া ক্লাউডে পাঠানো হয় না');
        await bk.archiveToFile(db, uploadDir, backupDir, tmp);
        await bk.encryptFile(tmp, encFile, encKey);
        const key = `${CLOUD_PREFIX}daily/atithi-${day}.atb`;
        await cloud.putFile(key, encFile);
        let lastMonth = st.lastMonth;
        if (lastMonth !== day.slice(0, 7)) {
          await cloud.putFile(`${CLOUD_PREFIX}monthly/atithi-${day.slice(0, 7)}.atb`, encFile);
          lastMonth = day.slice(0, 7);
        }
        for (const [kind, keep] of [['daily', KEEP_DAILY], ['monthly', KEEP_MONTHLY]]) {
          const all = (await cloud.list(`${CLOUD_PREFIX}${kind}/`)).filter((o) => o.key.endsWith('.atb'));
          for (const o of all.slice(0, Math.max(0, all.length - keep))) await cloud.del(o.key).catch((e) => console.error('[cloud] delete', e.message));
        }
        const size = fs.statSync(encFile).size;
        const next = { lastOk: Date.now(), lastDay: day, lastMonth, lastKey: key, lastSize: size, lastTry: now, lastError: null, fails: 0 };
        setKv(db, 'cloudBackup', next);
        return next;
      } catch (e) {
        console.error('[cloud backup]', e.message);
        const next = { ...st, lastTry: now, lastError: e.message, fails: (st.fails || 0) + 1 };
        setKv(db, 'cloudBackup', next);
        return next;
      } finally {
        for (const f of [tmp, encFile]) await fs.promises.unlink(f).catch(() => {});
        cloudRun = null;
      }
    })();
    return cloudRun;
  }
  /** Hourly: once a day after 3 am (Bangladesh), or straight away when the last good one is over a day old. */
  const cloudTick = () => {
    if (!cloud || restoring) return null;
    const st = getKv(db, 'cloudBackup') || {};
    const now = Date.now();
    const bd = new Date(now + BD_OFFSET);
    if (st.lastDay === bd.toISOString().slice(0, 10)) return null;
    if (bd.getUTCHours() < 3 && st.lastOk && now - st.lastOk < 26 * 3600000) return null;
    if (st.lastError && st.lastTry && now - st.lastTry < 50 * 60000) return null; // failed just now: next hour
    return cloudBackup();
  };

  const LOCAL_NAME = /^(hotel-\d{4}-\d{2}-\d{2}\.db|pre-restore-\d{8}-\d{4}\.tar\.gz|pre-delete-\d+-\d{8}-\d{4}\.db)$/;
  api.get('/backups', auth('hotels', { platform: true }), wrap((req, res) => {
    const list = (re) => fs.readdirSync(backupDir).filter((f) => re.test(f)).sort().reverse()
      .map((f) => { const st = fs.statSync(path.join(backupDir, f)); return { name: f, size: st.size, at: st.mtimeMs }; });
    res.json({ files: list(/^hotel-\d{4}-\d{2}-\d{2}\.db$/), safety: list(/^(pre-restore-\d{8}-\d{4}\.tar\.gz|pre-delete-\d+-\d{8}-\d{4}\.db)$/),
      lastDownload: getKv(db, 'lastBackupDownload'), lastRestore: getKv(db, 'lastRestore'), cloud: cloudInfo() });
  }));
  api.get('/backups/:name', auth('hotels', { platform: true }), (req, res) => {
    if (!LOCAL_NAME.test(req.params.name)) return res.status(404).json({ error: 'নেই' });
    const file = path.join(backupDir, req.params.name);
    if (!fs.existsSync(file)) return res.status(404).json({ error: 'নেই' });
    res.download(file);
  });
  api.get('/cloud-backups', auth('hotels', { platform: true }), awrap(async (req, res) => {
    if (!cloud) throw bad('ক্লাউড ব্যাকআপ চালু নেই');
    let all;
    try { all = await cloud.list(CLOUD_PREFIX); } catch (e) { throw bad(e.message); }
    res.json({ files: all.filter((o) => /\/(daily|monthly)\/atithi-[\d-]+\.atb$/.test(o.key)).sort((a, b) => (a.key.includes('/monthly/') - b.key.includes('/monthly/')) || (a.key < b.key ? 1 : -1))
      .map((o) => ({ ...o, kind: o.key.includes('/monthly/') ? 'monthly' : 'daily', name: o.key.split('/').pop() })) });
  }));
  api.post('/cloud-backups/run', auth('hotels', { platform: true }), awrap(async (req, res) => {
    if (!cloud) throw bad('ক্লাউড ব্যাকআপ চালু নেই');
    const st = await cloudBackup();
    audit(null, req.user, 'backup.cloud', { ok: !st.lastError });
    if (st.lastError) throw bad(st.lastError);
    res.json({ cloud: cloudInfo() });
  }));

  // ----- restore: check a backup first (stage), then swap it in and restart -----
  const stageDir = path.join(backupDir, 'restore-stage');
  let staged = null;
  async function stageRestore(src, label) {
    staged = null;
    fs.rmSync(stageDir, { recursive: true, force: true });
    fs.mkdirSync(stageDir, { recursive: true });
    let file = src, kind = bk.fileKind(src);
    if (kind === 'encrypted') {
      if (!encKey) throw bad('এনক্রিপ্ট করা ব্যাকআপ খুলতে সার্ভারে BACKUP_ENCRYPT_KEY লাগবে');
      file = path.join(stageDir, 'archive.tar.gz');
      try { await bk.decryptFile(src, file, encKey); } catch (e) { throw bad(e.message); }
      kind = 'gzip';
    }
    let meta = null, uploads = 0;
    if (kind === 'gzip') {
      let names;
      try { names = await bk.extractArchive(file, stageDir); } catch (e) { throw bad('ব্যাকআপ খোলা গেল না: ' + e.message); }
      if (!names.includes('hotel.db')) throw bad('ব্যাকআপে ডাটাবেস (hotel.db) নেই');
      uploads = names.filter((n) => n.startsWith('uploads/')).length;
      try { meta = JSON.parse(fs.readFileSync(path.join(stageDir, 'backup.json'), 'utf8')); } catch { /* older backup */ }
      fs.rmSync(path.join(stageDir, 'archive.tar.gz'), { force: true });
    } else if (kind === 'sqlite') {
      fs.copyFileSync(src, path.join(stageDir, 'hotel.db'));
    } else throw bad('এটা ব্যাকআপ ফাইল নয় — .tar.gz, .db বা .atb ফাইল দিন');
    let summary;
    try { summary = bk.inspectDb(path.join(stageDir, 'hotel.db')); } catch (e) { throw bad(e.message); }
    staged = { id: crypto.randomBytes(8).toString('hex'), label, createdAt: meta?.createdAt || null, withUploads: kind === 'gzip', uploads, ...summary, stagedAt: Date.now() };
    return staged;
  }
  api.post('/restore/upload', auth('hotels', { platform: true }), awrap(async (req, res) => {
    const tmp = path.join(backupDir, `upload-${Date.now()}.tmp`);
    try {
      let size = 0;
      const MAX = 2 * 1024 * 1024 * 1024;
      req.on('data', (c) => { size += c.length; if (size > MAX) req.destroy(new Error('ফাইল অনেক বড়')); });
      await pipeline(req, fs.createWriteStream(tmp));
      if (!size) throw bad('ফাইল খালি');
      res.json({ staged: await stageRestore(tmp, String(req.query.name || 'আপলোড করা ফাইল').slice(0, 120)) });
    } finally { fs.promises.unlink(tmp).catch(() => {}); }
  }));
  api.post('/restore/from', auth('hotels', { platform: true }), awrap(async (req, res) => {
    const { source, name } = req.body || {};
    if (source === 'local') {
      if (!LOCAL_NAME.test(String(name))) throw bad('ফাইল নেই');
      const f = path.join(backupDir, name);
      if (!fs.existsSync(f)) throw bad('ফাইল নেই');
      return res.json({ staged: await stageRestore(f, `সার্ভারের কপি · ${name}`) });
    }
    if (source === 'cloud') {
      if (!cloud) throw bad('ক্লাউড ব্যাকআপ চালু নেই');
      if (!/^atithi-tv\/(daily|monthly)\/atithi-[\d-]+\.atb$/.test(String(name))) throw bad('ফাইল নেই');
      const tmp = path.join(backupDir, `cloud-dl-${Date.now()}.atb`);
      try {
        try { await cloud.getToFile(name, tmp); } catch (e) { throw bad(e.message); }
        return res.json({ staged: await stageRestore(tmp, `ক্লাউড · ${name.split('/').pop()}`) });
      } finally { fs.promises.unlink(tmp).catch(() => {}); }
    }
    throw bad('উৎস ঠিক নয়');
  }));
  api.post('/restore/apply', auth('hotels', { platform: true }), awrap(async (req, res) => {
    const { id, password, confirm } = req.body || {};
    if (!staged || staged.id !== id || Date.now() - staged.stagedAt > 30 * 60000) throw bad('ব্যাকআপটি আবার বেছে নিন (পরীক্ষার পর ৩০ মিনিট পার হয়েছে)');
    if (String(confirm || '').trim() !== 'RESTORE') throw bad('নিশ্চিত করতে বড় হাতের অক্ষরে RESTORE লিখুন');
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!u || !verifyPassword(String(password || ''), u.pass_hash)) throw bad('পাসওয়ার্ড ভুল');
    // a copy of everything as it is now, so a wrong restore can be undone
    const safety = `pre-restore-${bdStamp()}.tar.gz`;
    await bk.archiveToFile(db, uploadDir, backupDir, path.join(backupDir, safety));
    const old = fs.readdirSync(backupDir).filter((f) => /^pre-restore-\d{8}-\d{4}\.tar\.gz$/.test(f)).sort();
    for (const f of old.slice(0, -3)) fs.rmSync(path.join(backupDir, f), { force: true });
    const info = { at: Date.now(), by: req.user.username, from: staged.label, backupCreatedAt: staged.createdAt, safety };
    restoring = true;
    res.json({ ok: true, restarting: true, safety });
    setTimeout(() => {
      try {
        timers.forEach(clearInterval);
        db.close();
        const live = path.join(dataDir, 'hotel.db');
        fs.copyFileSync(path.join(stageDir, 'hotel.db'), live + '.restore');
        for (const sfx of ['-wal', '-shm']) fs.rmSync(live + sfx, { force: true });
        fs.renameSync(live + '.restore', live);
        if (staged.withUploads) {
          for (const f of fs.readdirSync(path.join(stageDir, 'uploads'))) fs.copyFileSync(path.join(stageDir, 'uploads', f), path.join(uploadDir, f));
        }
        fs.writeFileSync(path.join(dataDir, 'restore-done.json'), JSON.stringify(info));
        fs.rmSync(stageDir, { recursive: true, force: true });
        console.log('[restore] done from', info.from, '— restarting');
      } catch (e) { console.error('[restore] FAILED', e); }
      (opts.onRestored || (() => process.exit(1)))();
    }, 400);
  }));

  // ---------- TV tokens (super admin only) ----------
  const mapToken = (t) => ({ ...t, expired: t.status === 'new' && t.expires_at && t.expires_at < Date.now() });
  const tokenUse = (hid) => db.prepare(`SELECT COUNT(*) AS n FROM tv_tokens WHERE hotel_id = ? AND kind = 'tv'
    AND (status = 'active' OR (status = 'new' AND (expires_at IS NULL OR expires_at > ?)))`).get(hid, Date.now()).n;
  api.get('/hotels/:id/tokens', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    const rows = db.prepare('SELECT * FROM tv_tokens WHERE hotel_id = ? ORDER BY kind DESC, (status = \'revoked\'), room, id').all(h.id).map(mapToken);
    const lastSeen = Object.fromEntries(db.prepare('SELECT id, last_seen, ip, version FROM devices WHERE hotel_id = ?').all(h.id).map((d) => [d.id, d]));
    res.json({ hotel: publicHotel(h), limit: h.tv_limit, used: tokenUse(h.id), days: TOKEN_DAYS,
      tokens: rows.map((t) => ({ ...t, device: t.device_id ? lastSeen[t.device_id] || null : null })) });
  }));
  api.post('/hotels/:id/tokens', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    const n = Math.floor(Number(req.body?.count) || 0);
    if (!(n >= 1 && n <= 200)) throw bad('একবারে ১–২০০টি টোকেন');
    if (h.tv_limit != null && tokenUse(h.id) + n > h.tv_limit) throw bad(`টিভির সীমা ${h.tv_limit}টি — এখন ${tokenUse(h.id)}টি টোকেন চালু/অব্যবহৃত। সীমা বাড়ান বা পুরোনো টোকেন বন্ধ করুন।`);
    const note = String(req.body?.note || '').trim().slice(0, 100);
    const made = Array.from({ length: n }, () => createToken(h.id, { note, by: req.user.username }));
    audit(h.id, req.user, 'token.create', { count: n });
    res.json({ tokens: made.map(mapToken) });
  }));
  api.put('/hotels/:id/tv-limit', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    const v = req.body?.limit;
    const lim = v === '' || v == null ? null : Math.floor(Number(v));
    if (lim != null && !(lim >= 0 && lim <= 5000)) throw bad('সীমা ০–৫০০০');
    db.prepare('UPDATE hotels SET tv_limit = ? WHERE id = ?').run(lim, h.id);
    audit(h.id, req.user, 'token.limit', { limit: lim });
    res.json({ ok: true, limit: lim });
  }));
  /** Revoke (TV disconnects at once) or reset (free again for another TV, 30 more days). */
  api.post('/tokens/:id/:action', auth('hotels', { platform: true }), wrap((req, res) => {
    const t = db.prepare('SELECT * FROM tv_tokens WHERE id = ?').get(Number(req.params.id));
    if (!t) return res.status(404).json({ error: 'টোকেন নেই' });
    const now = Date.now();
    if (req.params.action === 'revoke') {
      db.prepare("UPDATE tv_tokens SET status = 'revoked' WHERE id = ?").run(t.id);
    } else if (req.params.action === 'reset') {
      if (t.kind !== 'tv') throw bad('শুধু টিভির টোকেন');
      if (t.status === 'revoked' && getHotel(t.hotel_id).tv_limit != null && tokenUse(t.hotel_id) >= getHotel(t.hotel_id).tv_limit) throw bad('টিভির সীমা পূর্ণ');
      db.prepare("UPDATE tv_tokens SET status = 'new', device_id = NULL, model = NULL, activated_at = NULL, expires_at = ? WHERE id = ?").run(now + TOKEN_DAYS * 86400000, t.id);
    } else throw bad('অজানা কাজ');
    // the TV that used it is cut off right away
    if (t.device_id) for (const set of tvSockets.values()) for (const ws of set) if (ws.deviceId === t.device_id) ws.terminate();
    audit(t.hotel_id, req.user, 'token.' + req.params.action, { token: t.token, room: t.room });
    res.json({ ok: true });
  }));
  /** The shared token of a hotel's demo link (any browser; not counted against the TV limit). */
  api.post('/hotels/:id/demo-token', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    const t = db.prepare("SELECT * FROM tv_tokens WHERE hotel_id = ? AND kind = 'demo' AND status = 'active'").get(h.id)
      || createToken(h.id, { kind: 'demo', status: 'active', note: 'ডেমো লিংক', by: req.user.username });
    res.json({ token: t.token });
  }));

  api.post('/hotels/:id/enter', auth('hotels', { platform: true }), wrap((req, res) => {
    const h = getHotel(Number(req.params.id));
    if (!h) return res.status(404).json({ error: 'হোটেল নেই' });
    db.prepare('UPDATE sessions SET hotel_id = ? WHERE token = ?').run(h.id, req.user.token);
    res.json({ hotel: publicHotel(h) });
  }));

  api.post('/hotels/leave', auth('hotels', { platform: true }), wrap((req, res) => {
    db.prepare('UPDATE sessions SET hotel_id = NULL WHERE token = ?').run(req.user.token);
    res.json({ ok: true });
  }));

  // ----- hotel pages (everything below is scoped to req.hid) -----
  api.get('/dashboard', auth('dashboard'), wrap((req, res) => {
    const hid = req.hid;
    const now = Date.now();
    const rooms = db.prepare('SELECT * FROM rooms WHERE hotel_id = ? ORDER BY floor, number').all(hid);
    const devices = db.prepare('SELECT * FROM devices WHERE hotel_id = ?').all(hid);
    const newOrders = db.prepare("SELECT room, COUNT(*) AS n FROM orders WHERE hotel_id = ? AND status IN ('new','preparing') GROUP BY room").all(hid);
    const nMap = Object.fromEntries(newOrders.map((r) => [r.room, r.n]));
    const out = rooms.map((r) => {
      const devs = devices.filter((d) => d.room === r.number);
      const lastSeen = Math.max(0, ...devs.map((d) => d.last_seen || 0));
      return {
        number: r.number, floor: r.floor, guestName: r.guest_name, language: r.language,
        checkinAt: r.checkin_at, checkoutAt: r.checkout_at,
        tv: devs.length === 0 ? 'none' : (now - lastSeen < OFFLINE_AFTER ? 'online' : 'offline'),
        lastSeen: lastSeen || null,
        devices: devs.map((d) => ({ id: d.id, ip: d.ip, lan: d.lan_ip || '', version: d.version, model: d.model, lastSeen: d.last_seen })),
        activeOrders: nMap[r.number] || 0,
        screen: tvSockets.get(key(hid, r.number))?.size ? (screenStatus.get(key(hid, r.number)) || null) : null,
        shotAt: screenShots.get(key(hid, r.number))?.at || null
      };
    });
    const alerts = db.prepare('SELECT * FROM alerts WHERE hotel_id = ? AND seen = 0 ORDER BY id DESC LIMIT 100').all(hid);
    const unassigned = devices.filter((d) => !rooms.some((r) => r.number === d.room));
    // bookings arriving before the end of today (Bangladesh time), and late ones not yet arrived
    const arrivals = db.prepare("SELECT * FROM bookings WHERE hotel_id = ? AND status = 'booked' AND checkin_at <= ? ORDER BY checkin_at")
      .all(hid, endOfDay(now)).map(mapBooking);
    res.json({ rooms: out, alerts, unassignedDevices: unassigned, arrivals });
  }));

  api.post('/alerts/seen', auth('dashboard'), wrap((req, res) => {
    // { room } clears one room's alerts (dashboard room card); no room clears all
    const room = req.body && req.body.room != null ? String(req.body.room) : null;
    if (room) db.prepare('UPDATE alerts SET seen = 1 WHERE hotel_id = ? AND seen = 0 AND room = ?').run(req.hid, room);
    else db.prepare('UPDATE alerts SET seen = 1 WHERE hotel_id = ? AND seen = 0').run(req.hid);
    res.json({ ok: true });
  }));

  api.get('/rooms', auth('dashboard'), wrap((req, res) => {
    res.json({ rooms: db.prepare('SELECT * FROM rooms WHERE hotel_id = ? ORDER BY floor, number').all(req.hid) });
  }));
  api.post('/rooms', auth('content'), wrap((req, res) => {
    const { number, floor = '' } = req.body || {};
    if (!number || !/^[\w-]{1,10}$/.test(String(number))) throw bad('রুম নম্বর ঠিক নয়');
    db.prepare('INSERT INTO rooms (hotel_id, number, floor) VALUES (?,?,?) ON CONFLICT(hotel_id, number) DO UPDATE SET floor = excluded.floor')
      .run(req.hid, String(number), String(floor));
    audit(req.hid, req.user, 'room.save', { number, floor });
    res.json({ ok: true });
  }));
  api.delete('/rooms/:number', auth('content'), wrap((req, res) => {
    db.prepare('DELETE FROM rooms WHERE hotel_id = ? AND number = ?').run(req.hid, req.params.number);
    audit(req.hid, req.user, 'room.delete', { number: req.params.number });
    res.json({ ok: true });
  }));

  // Check-in / check-out
  api.post('/checkin', auth('checkin'), wrap((req, res) => {
    const hid = req.hid;
    const { room, guestName, language = 'bn', checkoutAt, rate, phone = '', nid = '', passport = '', license = '', advance, advanceMethod = 'cash', bookingId } = req.body || {};
    const clean = (v, max) => String(v || '').trim().slice(0, max);
    const ph = clean(phone, 20);
    if (ph && !/^[+\d][\d\s-]{5,19}$/.test(ph)) throw bad('মোবাইল নম্বর ঠিক নয়');
    const adv = advance === '' || advance == null ? 0 : Math.round(Number(advance));
    if (!(adv >= 0)) throw bad('অগ্রিমের পরিমাণ ঠিক নয়');
    const rateN = rate === '' || rate == null ? null : Math.round(Number(rate));
    if (rateN != null && !(rateN >= 0)) throw bad('রুম ভাড়া ঠিক নয়');
    const r = getRoom(hid, room);
    if (!r) throw bad('অজানা রুম');
    if (!guestName || !String(guestName).trim()) throw bad('অতিথির নাম দিন');
    if (!['bn', 'en'].includes(language)) throw bad('ভাষা bn বা en');
    const co = checkoutAt ? Number(new Date(checkoutAt)) : null;
    if (checkoutAt && !Number.isFinite(co)) throw bad('চেক-আউটের সময় ঠিক নয়');
    const now = Date.now();
    db.prepare(`UPDATE rooms SET guest_name = ?, language = ?, checkin_at = ?, checkout_at = ?, rate = ?,
        guest_phone = ?, guest_nid = ?, guest_passport = ?, guest_license = ? WHERE hotel_id = ? AND number = ?`)
      .run(String(guestName).trim().slice(0, 80), language, now, co, rateN || null,
        ph || null, clean(nid, 30) || null, clean(passport, 30) || null, clean(license, 30) || null, hid, r.number);
    if (adv > 0) addPayment(hid, req.user, { room: r.number, stay: now, kind: 'advance', amount: adv, method: advanceMethod, note: 'চেক-ইনে অগ্রিম' });
    if (bookingId) {
      const bk = db.prepare("SELECT * FROM bookings WHERE id = ? AND hotel_id = ? AND status = 'booked'").get(Number(bookingId), hid);
      if (bk) {
        db.prepare("UPDATE bookings SET status = 'checked_in', room = ?, updated_at = ? WHERE id = ?").run(r.number, now, bk.id);
        db.prepare('UPDATE guest_payments SET room = ?, stay = ? WHERE booking_id = ? AND hotel_id = ? AND invoice_id IS NULL').run(r.number, now, bk.id, hid);
        audit(hid, req.user, 'booking.checkin', { id: bk.id, room: r.number });
      }
    }
    audit(hid, req.user, 'checkin', { room: r.number, guestName, advance: adv || undefined });
    pushRoom(hid, r.number);
    notifyAdmins(hid, { type: 'rooms.changed' });
    db.prepare('UPDATE rooms SET dnd = 0 WHERE hotel_id = ? AND number = ?').run(hid, r.number);
    const HK_WARN = { dirty: 'রুমটি এখনো পরিষ্কার হয়নি', cleaning: 'রুমটি এখন পরিষ্কার হচ্ছে', inspect: 'রুমটির পরিদর্শন বাকি', ooo: 'রুমটি মেরামতের জন্য বন্ধ' };
    notifyAdmins(hid, { type: 'service.changed' });
    res.json({ ok: true, tvOnline: (tvSockets.get(key(hid, r.number))?.size || 0) > 0, hkWarning: HK_WARN[r.hk_status] || null });
  }));

  api.get('/checkout/:room', auth('checkin'), wrap((req, res) => {
    const r = getRoom(req.hid, req.params.room);
    if (!r) throw bad('অজানা রুম');
    const bill = roomBill(req.hid, r) || { lines: [], total: 0, orders: [] };
    const nights = r.checkin_at ? Math.max(1, Math.ceil((Date.now() - r.checkin_at) / DAY)) : 1;
    res.json({ room: r, orders: bill.orders, lines: bill.lines, total: bill.total, nights, rate: r.rate || 0,
      orderLines: orderLines(bill.orders), billing: content(req.hid).billing || { vatPct: 0, servicePct: 0 },
      payments: stayPayments(req.hid, r) });
  }));

  // Advance / part payment during the stay; a payment can be removed until it is on an invoice.
  api.post('/stay-payments', auth('checkin'), wrap((req, res) => {
    const b = req.body || {};
    const r = getRoom(req.hid, b.room);
    if (!r || !r.checkin_at) throw bad('এই রুমে এখন কোনো অতিথি নেই');
    const p = addPayment(req.hid, req.user, { room: r.number, stay: r.checkin_at, kind: b.kind === 'advance' ? 'advance' : 'partial', amount: b.amount, method: b.method, note: b.note });
    pushRoom(req.hid, r.number);
    res.json({ payment: p, payments: stayPayments(req.hid, r) });
  }));
  api.delete('/stay-payments/:id', auth('checkin'), wrap((req, res) => {
    const p = db.prepare('SELECT * FROM guest_payments WHERE id = ? AND hotel_id = ? AND invoice_id IS NULL').get(Number(req.params.id), req.hid);
    if (!p) return res.status(404).json({ error: 'পেমেন্ট নেই' });
    db.prepare('DELETE FROM guest_payments WHERE id = ?').run(p.id);
    audit(req.hid, req.user, 'payment.delete', { id: p.id, room: p.room, amount: p.amount });
    pushRoom(req.hid, p.room);
    res.json({ ok: true });
  }));

  /**
   * Check-out: resets the room and makes the final invoice. Staff may set the nights and rate, add other charges
   * (laundry, minibar…), a discount (taka or %), service charge, VAT and how the guest paid.
   * Without those it bills like before: nights × check-in rate + unbilled room-service orders.
   */
  api.post('/checkout', auth('checkin'), wrap((req, res) => {
    const hid = req.hid;
    const b = req.body || {};
    const r = getRoom(hid, b.room);
    if (!r) throw bad('অজানা রুম');
    const bill = roomBill(hid, r) || { lines: [], total: 0, orders: [] };
    const orders = bill.orders;
    let lines;
    if (b.nights != null || b.rate != null || b.extra != null) {
      const nights = Math.round(Number(b.nights ?? 0));
      const rate = Math.round(Number(b.rate ?? r.rate ?? 0));
      if (!(nights >= 0 && nights <= 365) || !(rate >= 0)) throw bad('রাত বা রুম ভাড়া ঠিক নয়');
      lines = [];
      if (nights > 0 && rate > 0) lines.push({ desc: `রুম ভাড়া (Room ${r.number}) — ${nights} রাত`, qty: nights, price: rate, amount: nights * rate, kind: 'room' });
      lines.push(...orderLines(orders, hid), ...extraLines(b.extra));
    } else lines = orderLinesBill(hid, bill);
    const money = { discount: b.discount, discountType: b.discountType, servicePct: b.servicePct, vatPct: b.vatPct };
    billTotals(lines, money); // validate before changing anything
    if (orders.length) db.prepare(`UPDATE orders SET billed = 1, updated_at = ? WHERE hotel_id = ? AND id IN (${orders.map(() => '?').join(',')})`)
      .run(Date.now(), hid, ...orders.map((o) => o.id));
    db.prepare(`UPDATE rooms SET guest_name = NULL, checkin_at = NULL, checkout_at = NULL, rate = NULL, language = 'bn',
        guest_phone = NULL, guest_nid = NULL, guest_passport = NULL, guest_license = NULL WHERE hotel_id = ? AND number = ?`).run(hid, r.number);
    const delivery = sendCommand(hid, [r.number], 'clearGuestData', { packages: tvSettings(hid).clearPackages });
    const payNow = Math.round(Number(b.payNow) || 0);
    if (payNow < 0) throw bad('টাকার পরিমাণ ঠিক নয়');
    const earlier = stayPayments(hid, r);
    let invoice = lines.length || earlier.length ? createInvoice(hid, req.user, {
      room: r.number, guestName: r.guest_name || '', from: r.checkin_at, to: Date.now(), lines, ...money,
      discountNote: b.discountNote || '', payment: b.payment || '', note: String(b.note || '').trim() || 'চেক-আউট',
      guestInfo: { phone: r.guest_phone || '', nid: r.guest_nid || '', passport: r.guest_passport || '', license: r.guest_license || '' }
    }) : null;
    if (invoice) {
      // Advance / part payments of this stay go onto the invoice, then today's payment.
      db.prepare('UPDATE guest_payments SET invoice_id = ? WHERE hotel_id = ? AND room = ? AND stay = ? AND invoice_id IS NULL').run(invoice.id, hid, r.number, r.checkin_at);
      if (payNow > 0) addPayment(hid, req.user, { room: r.number, stay: r.checkin_at, invoiceId: invoice.id, kind: 'final', amount: payNow, method: b.payment === 'due' ? 'cash' : b.payment, note: 'চেক-আউটে' });
      settleInvoice(hid, invoice.id);
      invoice = invoiceFull(hid, invoice.id);
    }
    audit(hid, req.user, 'checkout', { room: r.number, guest: r.guest_name, billed: orders.map((o) => o.id), invoice: invoice?.label });
    try { hkOnCheckout(hid, r); } catch (e) { console.error('[housekeeping]', e.message); }
    pushRoom(hid, r.number);
    notifyAdmins(hid, { type: 'rooms.changed' });
    res.json({ ok: true, billedOrders: orders, total: invoice ? invoice.total : bill.total, delivery, invoice });
  }));

  // ---------- advance bookings ----------
  const REMIND_CHOICES = [1440, 180, 60, 0]; // minutes before check-in
  const NOSHOW_AFTER = 3 * 3600000;
  const bdWhen = (ts) => new Date(ts).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  const mapBooking = (b) => ({ ...b, reminders: JSON.parse(b.reminders || '[]'), reminded: JSON.parse(b.reminded || '[]'),
    advance: db.prepare('SELECT COALESCE(SUM(amount), 0) AS a FROM guest_payments WHERE booking_id = ?').get(b.id).a });
  /** Another booking (still to come) of the same room overlapping [from, to). */
  const bookingClash = (hid, room, from, to, exceptId = 0) => db.prepare(`SELECT * FROM bookings WHERE hotel_id = ? AND room = ? AND status = 'booked'
    AND id != ? AND checkin_at < ? AND checkout_at > ? ORDER BY checkin_at LIMIT 1`).get(hid, room, exceptId, to, from);

  api.get('/bookings', auth('checkin'), wrap((req, res) => {
    const rows = req.query.scope === 'all'
      ? db.prepare('SELECT * FROM bookings WHERE hotel_id = ? ORDER BY checkin_at DESC LIMIT 300').all(req.hid)
      : db.prepare("SELECT * FROM bookings WHERE hotel_id = ? AND status = 'booked' ORDER BY checkin_at").all(req.hid);
    res.json({ bookings: rows.map(mapBooking), now: Date.now() });
  }));
  api.post('/bookings', auth('checkin'), wrap((req, res) => {
    const hid = req.hid;
    const b = req.body || {};
    const clean = (v, max) => String(v || '').trim().slice(0, max);
    const r = getRoom(hid, b.room);
    if (!r) throw bad('রুম বাছুন');
    const name = clean(b.guestName, 80);
    if (!name) throw bad('অতিথির নাম দিন');
    const ci = Number(new Date(b.checkinAt)), co = Number(new Date(b.checkoutAt));
    if (!Number.isFinite(ci)) throw bad('চেক-ইনের তারিখ দিন');
    if (!Number.isFinite(co) || co <= ci) throw bad('চেক-আউট চেক-ইনের পরে হতে হবে');
    const phone = clean(b.phone, 20);
    if (phone && !/^[+\d][\d\s-]{5,19}$/.test(phone)) throw bad('মোবাইল নম্বর ঠিক নয়');
    const rate = b.rate === '' || b.rate == null ? null : Math.round(Number(b.rate));
    if (rate != null && !(rate >= 0)) throw bad('রুম ভাড়া ঠিক নয়');
    const reminders = [...new Set((Array.isArray(b.reminders) ? b.reminders : []).map(Number))].filter((m) => REMIND_CHOICES.includes(m));
    const id = Number(b.id) || 0;
    const clash = bookingClash(hid, r.number, ci, co, id);
    if (clash) throw bad(`রুম ${r.number} এই সময়ে ${clash.guest_name}-এর নামে বুকিং করা (${bdWhen(clash.checkin_at)} – ${bdWhen(clash.checkout_at)})`);
    const now = Date.now();
    // reminders whose time has already passed are not sent (e.g. "1 day before" for a booking made for tonight)
    const reminded = reminders.filter((m) => ci - m * 60000 <= now);
    const fields = [r.number, name, phone || null, clean(b.nid, 30) || null, clean(b.passport, 30) || null, clean(b.license, 30) || null,
      ci, co, rate, clean(b.note, 300), JSON.stringify(reminders), JSON.stringify(reminded)];
    let bookingId = id;
    if (id) {
      const old = db.prepare("SELECT * FROM bookings WHERE id = ? AND hotel_id = ? AND status = 'booked'").get(id, hid);
      if (!old) return res.status(404).json({ error: 'বুকিং নেই' });
      db.prepare(`UPDATE bookings SET room = ?, guest_name = ?, phone = ?, nid = ?, passport = ?, license = ?, checkin_at = ?, checkout_at = ?, rate = ?, note = ?,
        reminders = ?, reminded = ?, noshow_alerted = 0, updated_at = ? WHERE id = ?`).run(...fields, now, id);
      db.prepare('UPDATE guest_payments SET room = ? WHERE booking_id = ?').run(r.number, id);
      audit(hid, req.user, 'booking.update', { id, room: r.number, guest: name });
    } else {
      bookingId = Number(db.prepare(`INSERT INTO bookings (room, guest_name, phone, nid, passport, license, checkin_at, checkout_at, rate, note, reminders, reminded,
        hotel_id, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...fields, hid, req.user.username, now, now).lastInsertRowid);
      const adv = Math.round(Number(b.advance) || 0);
      if (adv > 0) addPayment(hid, req.user, { room: r.number, bookingId, kind: 'advance', amount: adv, method: b.advanceMethod, note: 'বুকিংয়ে অগ্রিম' });
      audit(hid, req.user, 'booking.create', { id: bookingId, room: r.number, guest: name, checkin: ci });
    }
    notifyAdmins(hid, { type: 'bookings.changed' });
    res.json({ booking: mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId)) });
  }));
  api.post('/bookings/:id/cancel', auth('checkin'), wrap((req, res) => {
    const bk = db.prepare("SELECT * FROM bookings WHERE id = ? AND hotel_id = ? AND status = 'booked'").get(Number(req.params.id), req.hid);
    if (!bk) return res.status(404).json({ error: 'বুকিং নেই' });
    const status = req.body?.noShow ? 'no_show' : 'cancelled';
    const why = String(req.body?.reason || '').trim().slice(0, 200);
    db.prepare('UPDATE bookings SET status = ?, note = ?, updated_at = ? WHERE id = ?').run(status, why ? `${bk.note ? bk.note + ' · ' : ''}${why}` : bk.note, Date.now(), bk.id);
    audit(req.hid, req.user, 'booking.' + status, { id: bk.id, room: bk.room, guest: bk.guest_name, reason: why || undefined });
    notifyAdmins(req.hid, { type: 'bookings.changed' });
    res.json({ ok: true });
  }));
  api.post('/bookings/:id/payments', auth('checkin'), wrap((req, res) => {
    const bk = db.prepare("SELECT * FROM bookings WHERE id = ? AND hotel_id = ? AND status = 'booked'").get(Number(req.params.id), req.hid);
    if (!bk) return res.status(404).json({ error: 'বুকিং নেই' });
    addPayment(req.hid, req.user, { room: bk.room, bookingId: bk.id, kind: 'advance', amount: req.body?.amount, method: req.body?.method, note: 'বুকিংয়ে অগ্রিম' });
    res.json({ booking: mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(bk.id)) });
  }));

  /** Every minute: reminders before arrival, and "not arrived yet" a few hours after the check-in time. */
  function bookingTick(now = Date.now()) {
    for (const b of db.prepare("SELECT * FROM bookings WHERE status = 'booked' AND checkin_at < ?").all(now + 1441 * 60000)) {
      const rem = JSON.parse(b.reminders || '[]'), done = JSON.parse(b.reminded || '[]');
      const due = rem.filter((m) => !done.includes(m) && b.checkin_at - m * 60000 <= now);
      if (due.length) {
        const m = Math.min(...due);
        const lead = m >= 1440 ? 'আগামীকাল' : m >= 60 ? `${Math.round(m / 60)} ঘণ্টা পর` : 'এখন';
        addAlert(b.hotel_id, b.room, 'booking', `🔔 বুকিং: ${b.guest_name} · রুম ${b.room} · চেক-ইন ${lead} (${bdWhen(b.checkin_at)})${b.phone ? ' · ' + b.phone : ''}`);
        db.prepare('UPDATE bookings SET reminded = ? WHERE id = ?').run(JSON.stringify([...done, ...due]), b.id);
      }
      if (!b.noshow_alerted && now > b.checkin_at + NOSHOW_AFTER) {
        addAlert(b.hotel_id, b.room, 'booking_noshow', `⏰ ${b.guest_name} (রুম ${b.room}) এখনো আসেননি — চেক-ইন ছিল ${bdWhen(b.checkin_at)}। ফোন করুন বা বুকিং বাতিল করুন।`);
        db.prepare('UPDATE bookings SET noshow_alerted = 1 WHERE id = ?').run(b.id);
      }
    }
  }

  // Notices
  api.get('/notices', auth('notices'), wrap((req, res) => {
    res.json({ notices: db.prepare('SELECT * FROM notices WHERE hotel_id = ? ORDER BY id DESC LIMIT 200').all(req.hid), now: Date.now() });
  }));
  api.post('/notices', auth('notices'), wrap((req, res) => {
    const { targetType = 'all', target = '', style = 'ticker', textBn = '', textEn = '', startsAt, endsAt } = req.body || {};
    if (!['all', 'floor', 'room'].includes(targetType)) throw bad('লক্ষ্য ঠিক নয়');
    if (!['ticker', 'popup'].includes(style)) throw bad('ধরন ঠিক নয়');
    if (!String(textBn).trim() && !String(textEn).trim()) throw bad('নোটিশের লেখা দিন');
    if (targetType !== 'all' && !String(target).trim()) throw bad('ফ্লোর বা রুম নম্বর দিন');
    const s = startsAt ? Number(new Date(startsAt)) : null;
    const e = endsAt ? Number(new Date(endsAt)) : null;
    if (s && e && e <= s) throw bad('শেষের সময় শুরুর পরে হতে হবে');
    const info = db.prepare(`INSERT INTO notices (hotel_id, target_type, target, style, text_bn, text_en, starts_at, ends_at, created_by, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(req.hid, targetType, targetType === 'all' ? '' : String(target).trim(), style,
      String(textBn).slice(0, 500), String(textEn).slice(0, 500), s, e, req.user.username, Date.now());
    audit(req.hid, req.user, 'notice.create', { id: Number(info.lastInsertRowid), targetType, target, style });
    pushAllRooms(req.hid);
    res.json({ ok: true, id: Number(info.lastInsertRowid) });
  }));
  api.delete('/notices/:id', auth('notices'), wrap((req, res) => {
    db.prepare('DELETE FROM notices WHERE id = ? AND hotel_id = ?').run(Number(req.params.id), req.hid);
    audit(req.hid, req.user, 'notice.delete', { id: Number(req.params.id) });
    pushAllRooms(req.hid);
    res.json({ ok: true });
  }));

  // Content
  api.get('/content', auth(), wrap((req, res) => res.json({ content: content(req.hid) })));
  api.put('/content', auth('content'), wrap((req, res) => {
    const c = req.body?.content;
    if (!c || typeof c !== 'object') throw bad('content দরকার');
    const cur = content(req.hid);
    // The guest-TV design is the platform owner's choice: only the super admin may change it.
    if ('tvTheme' in c) {
      if (!TV_THEMES.includes(c.tvTheme)) throw bad('টিভির ডিজাইন ঠিক নয়');
      if (c.tvTheme !== (cur.tvTheme || 'royal') && req.user.role !== 'superadmin') {
        return res.status(403).json({ error: 'টিভির ডিজাইন শুধু সুপার অ্যাডমিন বদলাতে পারেন' });
      }
    }
    const next = { ...cur, ...c };
    if (c.signage && typeof c.signage === 'object') {
      const strip = (x) => { const o = { ...(x || {}) }; delete o.savedAt; return JSON.stringify(o); };
      next.signage = { ...c.signage, savedAt: strip(c.signage) !== strip(cur.signage) ? Date.now() : (cur.signage || {}).savedAt || Date.now() };
    }
    setKv(db, `content:${req.hid}`, next);
    audit(req.hid, req.user, 'content.update', Object.keys(c));
    if (c.signage) audit(req.hid, req.user, 'signage.save', signageSummary(req.hid, c.signage));
    pushAllRooms(req.hid);
    res.json({ content: next });
  }));

  // Uploads (images as data URLs)
  api.post('/upload', auth(), wrap((req, res) => {
    if (!can(req.user, 'content') && !can(req.user, 'menu')) return res.status(403).json({ error: 'এই কাজের অনুমতি নেই' });
    const m = /^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/.exec(req.body?.dataUrl || '');
    if (!m) throw bad('শুধু PNG, JPG, WebP বা GIF ছবি');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 8 * 1024 * 1024) throw bad('ছবি ৮ MB-এর বেশি');
    const name = `${sha256(buf).slice(0, 20)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(uploadDir, name), buf);
    res.json({ url: `/uploads/${name}` });
  }));

  // Images and videos for signage / showroom playlists (raw upload, up to 200 MB).
  const MEDIA_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
  api.post('/upload-media', auth('content'), express.raw({ type: '*/*', limit: '200mb' }), wrap((req, res) => {
    const ext = MEDIA_TYPES[String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()];
    if (!ext) throw bad('শুধু MP4/WebM ভিডিও বা JPG/PNG/WebP/GIF ছবি');
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 100) throw bad('ফাইল খালি');
    const name = `${sha256(buf).slice(0, 20)}.${ext}`;
    fs.writeFileSync(path.join(uploadDir, name), buf);
    audit(req.hid, req.user, 'media.upload', { name, file: fileNameOf(req), size: buf.length });
    res.json({ url: `/uploads/${name}`, type: ext === 'mp4' || ext === 'webm' ? 'video' : 'image', size: buf.length });
  }));

  // Signage videos straight from the admin's browser to S3-compatible storage (Cloudflare R2): the TVs then
  // download them from there (R2 charges nothing for downloads), not from this server.
  // MEDIA_S3_ENDPOINT / _BUCKET / _KEY_ID / _SECRET, and MEDIA_PUBLIC_URL = the bucket's public address.
  const mediaCfg = opts.mediaCloud !== undefined ? opts.mediaCloud : bk.s3ConfigFromEnv(process.env, 'MEDIA_S3_');
  const mediaPublic = String(opts.mediaPublicUrl !== undefined ? opts.mediaPublicUrl : process.env.MEDIA_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  const mediaCloud = mediaCfg && /^https?:\/\//i.test(mediaPublic) ? mediaCfg : null;
  if (mediaCfg && !mediaCloud) console.warn('[media] MEDIA_S3_* is set but MEDIA_PUBLIC_URL is missing — uploads stay on this server');
  /**
   * The part of the signage settings that the given screens can show: the playlists of their schedule rules,
   * their own / group / main playlist, side and third sections, their custom layout with its zones (and the
   * per-screen choices for them), and the products of the slides in those. Same choice as the TV's mediaUrls().
   */
  function signageForScreens(sg, screens) {
    const lists = sg.playlists || [], ids = new Set(), layoutIds = new Set(), rooms = new Set(), groups = new Set();
    const has = (id) => lists.some((p) => p.id === id);
    const want = (id) => { if (id && id !== 'auto' && id !== 'own' && has(id)) ids.add(id); };
    const KEYS = ['layout', 'fit', 'sideFit', 'sidePlaylist', 'thirdPlaylist', 'align', 'rotate'];
    for (const { room, group } of screens) {
      rooms.add(room); if (group) groups.add(group);
      const g = (sg.groups || {})[group] || {}, sc = (sg.screens || {})[room] || {}, e = {};
      for (const k of KEYS) e[k] = sg[k];
      for (const x of [g, sc]) for (const k of KEYS) if (x[k] != null && x[k] !== '') e[k] = x[k];
      for (const r of sg.rules || []) { const t = String(r.target || '').trim(); if (!t || t === room || t === group) want(r.playlist); }
      const own = sc.playlist || g.playlist;
      if (own && has(own)) want(own); else want(sg.defaultPlaylist || (lists[0] && lists[0].id));
      const lay = String(e.layout || '').startsWith('custom:') ? (sg.layouts || []).find((l) => l && l.id === String(e.layout).slice(7)) : null;
      if (lay) {
        layoutIds.add(lay.id);
        for (const z of lay.zones || []) {
          if (!z || z.kind !== 'playlist') continue;
          const o = (z.per || {})[room] || (group && (z.per || {})[group]);
          want(o && o.playlist ? o.playlist : z.playlist);
        }
      } else if (e.layout === 'split' || e.layout === 'portrait') { want(e.sidePlaylist); if (e.layout === 'portrait') want(e.thirdPlaylist); }
    }
    const keepPer = (per) => { if (!per) return per; const o = {}; for (const k of Object.keys(per)) if (rooms.has(k) || groups.has(k)) o[k] = per[k]; return o; };
    const playlists = lists.filter((p) => ids.has(p.id));
    const prodIds = new Set(playlists.flatMap((p) => (p.items || []).filter((x) => x && x.type === 'slide').flatMap((x) => x.products || [])));
    const pickMap = (m, keys) => { const o = {}; for (const k of keys) if (m && m[k]) o[k] = m[k]; return o; };
    return { ...sg, playlists,
      layouts: (sg.layouts || []).filter((l) => l && layoutIds.has(l.id)).map((l) => ({ ...l, zones: (l.zones || []).map((z) => (z && z.per ? { ...z, per: keepPer(z.per) } : z)) })),
      rules: (sg.rules || []).filter((r) => { const t = String(r.target || '').trim(); return ids.has(r.playlist) && (!t || rooms.has(t) || groups.has(t)); }),
      screens: pickMap(sg.screens, [...rooms]), groups: pickMap(sg.groups, [...groups]),
      products: (sg.products || []).filter((p) => p && prodIds.has(p.id)) };
  }

  // ---- pendrive: one ZIP with the account's signage settings and every file they use (ATITHI/atithi-usb.json + ATITHI/media/…).
  // Put the ZIP (or its ATITHI folder) on a pendrive; the screen copies it and plays it without internet.
  api.get('/signage/usb-export', auth('content'), awrap(async (req, res) => {
    const c = content(req.hid);
    const files = new Map(); // media url → name inside the ZIP
    const isMedia = (u) => typeof u === 'string' && (/^\/uploads\/[\w.-]+$/.test(u) || (mediaPublic && u.startsWith(mediaPublic + '/')));
    const rewrite = (v) => {
      if (Array.isArray(v)) return v.map(rewrite);
      if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = rewrite(v[k]); return o; }
      if (isMedia(v)) {
        if (!files.has(v)) files.set(v, `${files.size + 1}-${path.basename(v.split('?')[0]).replace(/[^\w.-]/g, '_')}`);
        return 'media/' + files.get(v);
      }
      return v;
    };
    // ?screen=7 or ?group=Gulshan: only what those screens can show (as the screen itself downloads it); else everything
    const pick = String(req.query.screen || '').trim(), grpPick = String(req.query.group || '').trim();
    let sg0 = c.signage || {};
    if (pick || grpPick) {
      const rows = db.prepare('SELECT number, floor FROM rooms WHERE hotel_id = ?').all(req.hid)
        .filter((r) => (pick ? String(r.number) === pick : String(r.floor || '') === grpPick));
      if (!rows.length) throw bad('এই নামে কোনো স্ক্রিন বা গ্রুপ নেই');
      sg0 = signageForScreens(sg0, rows.map((r) => ({ room: String(r.number), group: String(r.floor || '') })));
    }
    const signage = rewrite(sg0);
    const logo = rewrite(c.logo || '');
    let total = 0;
    for (const u of files.keys()) if (u.startsWith('/uploads/')) { try { total += fs.statSync(path.join(uploadDir, path.basename(u))).size; } catch { /* missing file: skipped below */ } }
    if (total > 3.8e9) throw bad('পেনড্রাইভের ফাইল ৪ GB-এর বেশি — কয়েকটা ভিডিও সরিয়ে আবার চেষ্টা করুন');
    const manifest = { v: 1, app: 'atithi-signage', exportedAt: Date.now(), name: getHotel(req.hid)?.name || '',
      content: { hotelName: c.hotelName || {}, logo, weather: c.weather || null, signage } };
    const day = new Date().toISOString().slice(0, 10);
    const tag = (pick ? '-screen-' + pick : grpPick ? '-group' : '').replace(/[^\w-]/g, '');
    res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="atithi-usb-${day}${tag}.zip"`, 'Cache-Control': 'no-store, no-transform' });
    const zip = zipWriter(res);
    await zip.add('ATITHI/atithi-usb.json', Buffer.from(JSON.stringify(manifest)));
    await zip.add('ATITHI/README.txt', Buffer.from('Atithi Signage — pendrive content\r\nCopy this ZIP file (or the ATITHI folder) to the pendrive and plug it into the screen.\r\n' +
      'এই ZIP ফাইলটা (বা ATITHI ফোল্ডারটা) পেনড্রাইভে রেখে স্ক্রিনে লাগান। ভেতরের ফাইল বদলাবেন না।\r\n'));
    for (const [u, name] of files) {
      if (u.startsWith('/uploads/')) {
        const f = path.join(uploadDir, path.basename(u));
        if (fs.existsSync(f)) await zip.add('ATITHI/media/' + name, fs.createReadStream(f));
      } else {
        const r = await fetch(u).catch(() => null);
        if (r && r.ok && r.body) await zip.add('ATITHI/media/' + name, r.body);
      }
    }
    await zip.finish();
    res.end();
    audit(req.hid, req.user, 'signage.usbExport', { files: files.size, size: total, screen: pick || undefined, group: grpPick || undefined });
  }));

  api.get('/media/cloud', auth('content'), (req, res) => res.json({ configured: !!mediaCloud, maxMb: mediaCloud ? 2048 : 200 }));
  api.post('/media/presign', auth('content'), wrap((req, res) => {
    if (!mediaCloud) throw bad('ক্লাউড মিডিয়া (R2) চালু নেই');
    const b = req.body || {};
    const ext = MEDIA_TYPES[String(b.type || '').split(';')[0].trim().toLowerCase()];
    if (!ext) throw bad('শুধু MP4/WebM ভিডিও বা JPG/PNG/WebP/GIF ছবি');
    const size = Number(b.size) || 0;
    if (size > 2048 * 1048576) throw bad('ফাইল ২ GB-এর বেশি');
    const key = `media/h${req.hid}/${new Date().toISOString().slice(0, 10)}-${crypto.randomBytes(10).toString('hex')}.${ext}`;
    const uploadUrl = bk.presignV4({ method: 'PUT', host: mediaCloud.host, scheme: mediaCloud.scheme, path: `/${mediaCloud.bucket}/${key}`,
      id: mediaCloud.id, secret: mediaCloud.secret, region: mediaCloud.region, expires: 3600 });
    audit(req.hid, req.user, 'media.upload', { name: key, file: String(b.name || '').slice(0, 120), size, cloud: true });
    res.json({ uploadUrl, url: `${mediaPublic}/${key}`, type: ext === 'mp4' || ext === 'webm' ? 'video' : 'image' });
  }));

  // Menu
  api.get('/menu', auth(), wrap((req, res) => {
    res.json({ items: db.prepare('SELECT * FROM menu_items WHERE hotel_id = ? ORDER BY sort, id').all(req.hid) });
  }));
  api.post('/menu', auth('menu'), wrap((req, res) => {
    const b = req.body || {};
    if (!String(b.name_bn || '').trim()) throw bad('খাবারের নাম দিন');
    const price = Math.round(Number(b.price));
    if (!(price >= 0)) throw bad('দাম ঠিক নয়');
    const vals = [String(b.category || ''), String(b.name_bn).trim(), String(b.name_en || ''), String(b.description_bn || ''),
      String(b.description_en || ''), price, b.image || null, b.available === false ? 0 : 1, Number(b.sort) || 0];
    let id = Number(b.id);
    if (id) {
      const r = db.prepare(`UPDATE menu_items SET category=?, name_bn=?, name_en=?, description_bn=?, description_en=?, price=?, image=?, available=?, sort=?
        WHERE id=? AND hotel_id=?`).run(...vals, id, req.hid);
      if (!r.changes) return res.status(404).json({ error: 'খাবার নেই' });
    } else {
      id = Number(db.prepare(`INSERT INTO menu_items (hotel_id, category, name_bn, name_en, description_bn, description_en, price, image, available, sort)
        VALUES (?,?,?,?,?,?,?,?,?,?)`).run(req.hid, ...vals).lastInsertRowid);
    }
    audit(req.hid, req.user, 'menu.save', { id, name: b.name_bn, price, available: b.available !== false });
    pushAllRooms(req.hid);
    res.json({ ok: true, id });
  }));
  api.delete('/menu/:id', auth('menu'), wrap((req, res) => {
    db.prepare('DELETE FROM menu_items WHERE id = ? AND hotel_id = ?').run(Number(req.params.id), req.hid);
    audit(req.hid, req.user, 'menu.delete', { id: Number(req.params.id) });
    pushAllRooms(req.hid);
    res.json({ ok: true });
  }));

  // Orders
  api.get('/orders', auth('orders.view'), wrap((req, res) => {
    const scope = req.query.scope || 'active';
    const rows = scope === 'active'
      ? db.prepare("SELECT * FROM orders WHERE hotel_id = ? AND status IN ('new','preparing') ORDER BY id").all(req.hid)
      : db.prepare('SELECT * FROM orders WHERE hotel_id = ? ORDER BY id DESC LIMIT 200').all(req.hid);
    res.json({ orders: rows.map(mapOrder) });
  }));
  api.post('/orders/:id/status', auth('orders.manage'), wrap((req, res) => {
    const { status } = req.body || {};
    if (!['new', 'preparing', 'delivered', 'cancelled'].includes(status)) throw bad('অবস্থা ঠিক নয়');
    const o = db.prepare('SELECT * FROM orders WHERE id = ? AND hotel_id = ?').get(Number(req.params.id), req.hid);
    if (!o) return res.status(404).json({ error: 'অর্ডার নেই' });
    db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, Date.now(), o.id);
    if (status === 'delivered') { // delivered = the guest's bill for this order is made
      ensureBillNo(req.hid, o);
      db.prepare('UPDATE orders SET delivered_at = ? WHERE id = ?').run(Date.now(), o.id);
    }
    audit(req.hid, req.user, 'order.status', { id: o.id, status, bill: billLabel(o.bill_no) || undefined });
    pushRoom(req.hid, o.room);
    notifyAdmins(req.hid, { type: 'order.updated', id: o.id, status });
    res.json({ ok: true, order: mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id)) });
  }));

  // TV control
  api.get('/tv/settings', auth('tv'), wrap((req, res) => {
    const { pinHash, pinSalt, ...rest } = tvSettings(req.hid);
    res.json({ settings: rest, apk: getKv(db, 'apk'), apks: { atithi: apkInfo('atithi'), rangs: apkInfo('rangs'), signage: apkInfo('signage') },
      hotelCode: getHotel(req.hid).code, canUploadApk: can(req.user, 'apk') });
  }));
  api.put('/tv/settings', auth('tv'), wrap((req, res) => {
    const cur = tvSettings(req.hid);
    const b = req.body || {};
    const next = { ...cur };
    if (b.pin != null) {
      if (!/^\d{4}$/.test(String(b.pin))) throw bad('পিন ৪ অঙ্কের হতে হবে');
      if (String(b.pin) === '1234') throw bad('১২৩৪ পিন রাখা যাবে না');
      next.pinSalt = sha256(randomToken()).slice(0, 16);
      next.pinHash = sha256(next.pinSalt + b.pin);
      next.pinIsDefault = false;
    }
    if (b.maxVolume != null) {
      const v = Math.round(Number(b.maxVolume));
      if (!(v >= 10 && v <= 100)) throw bad('ভলিউম ১০–১০০');
      next.maxVolume = v;
    }
    if (b.combo != null) {
      const okKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'];
      if (!Array.isArray(b.combo) || b.combo.length < 4 || b.combo.length > 12 || b.combo.some((k) => !okKeys.includes(k))) throw bad('কম্বিনেশন ৪–১২টি তীর/OK বোতাম');
      next.combo = b.combo;
    }
    if (b.clearPackages != null) {
      if (!Array.isArray(b.clearPackages) || b.clearPackages.some((p) => !/^[\w.]+$/.test(p))) throw bad('প্যাকেজের নাম ঠিক নয়');
      next.clearPackages = b.clearPackages;
    }
    if (b.kiosk != null) next.kiosk = !!b.kiosk;
    setKv(db, `tv:${req.hid}`, next);
    audit(req.hid, req.user, 'tv.settings', { ...b, pin: b.pin != null ? '••••' : undefined });
    pushAllRooms(req.hid);
    res.json({ ok: true });
  }));

  api.post('/tv/command', auth('tv'), wrap((req, res) => {
    const { rooms, command } = req.body || {};
    const allowed = ['restart', 'reload', 'update', 'clearGuestData', 'screenOff', 'screenOn', 'screenshot', 'identify', 'usbOff'];
    if (!allowed.includes(command)) throw bad('অজানা নির্দেশ');
    let targets = rooms === 'all' ? db.prepare('SELECT number FROM rooms WHERE hotel_id = ?').all(req.hid).map((r) => r.number) : rooms;
    if (!Array.isArray(targets) || targets.length === 0) throw bad('রুম বাছুন');
    targets = targets.map(String);
    const args = {};
    if (command === 'update') {
      // Each TV installs the APK of its own app: Atithi TVs read the top-level fields, Rangs TVs args.rangs,
      // Atithi Signage screens args.signage.
      const a = apkInfo('atithi'), r = apkInfo('rangs'), sg = apkInfo('signage');
      if (!a && !r && !sg) throw bad('সার্ভারে এখনো নতুন APK আপলোড হয়নি');
      if (a) Object.assign(args, { url: a.url, versionCode: a.versionCode, sha256: a.sha256 });
      if (r) args.rangs = { url: r.url, versionCode: r.versionCode, sha256: r.sha256 };
      if (sg) args.signage = { url: sg.url, versionCode: sg.versionCode, sha256: sg.sha256 };
    }
    if (command === 'clearGuestData') args.packages = tvSettings(req.hid).clearPackages;
    const result = sendCommand(req.hid, targets, command, args);
    audit(req.hid, req.user, `tv.${command}`, { rooms: targets });
    res.json(result);
  }));

  // One APK for every hotel: only the platform owner uploads it.
  api.post('/tv/apk', auth('apk', { platform: true }), express.raw({ type: '*/*', limit: '200mb' }), wrap((req, res) => {
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 1000 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw bad('এটা APK ফাইল নয়');
    // The app and its version come from the APK itself: a typed versionCode that is too low made
    // TVs answer "already up to date" and skip the update.
    let info;
    try { info = readApk(buf); } catch (e) { throw bad('APK-র ভেতর থেকে ভার্সন পড়া গেল না — ঠিক APK ফাইল দিন'); }
    const PKG_BRAND = { 'com.atithitv.launcher': 'atithi', 'com.rangs.hotelmode': 'rangs', 'com.atithitv.signage': 'signage' };
    const brand = PKG_BRAND[info.package];
    if (!brand) throw bad(`এটা অতিথি টিভি, Rangs Hotel TV বা Atithi Signage-এর APK নয় (${info.package})`);
    const { versionCode, versionName } = info;
    const old = getKv(db, APKS[brand].kv);
    if (old && old.fromApk && old.versionCode > versionCode && req.query.force !== '1') throw bad(`সার্ভারে এর চেয়ে নতুন ভার্সন আছে (${old.versionName || old.versionCode})`);
    fs.writeFileSync(path.join(apkDir, APKS[brand].file), buf);
    const meta = { versionCode, versionName, size: buf.length, sha256: sha256(buf), uploadedAt: Date.now(), fromApk: true };
    setKv(db, APKS[brand].kv, meta);
    audit(null, req.user, 'tv.apk.upload', { brand, versionCode, versionName, size: buf.length });
    res.json({ apk: meta, brand });
  }));

  // Invoices
  api.get('/invoices', auth(['checkin', 'reports']), wrap((req, res) => {
    res.json({ invoices: db.prepare('SELECT * FROM invoices WHERE hotel_id = ? ORDER BY id DESC LIMIT 300').all(req.hid).map(mapInvoice) });
  }));
  api.get('/invoices/:id', auth(['checkin', 'reports']), wrap((req, res) => {
    const inv = invoiceFull(req.hid, req.params.id);
    if (!inv) return res.status(404).json({ error: 'ইনভয়েস নেই' });
    res.json({ invoice: inv });
  }));
  /** Collect (part of) a due after check-out. */
  api.post('/invoices/:id/payments', auth('checkin'), wrap((req, res) => {
    const inv = invoiceFull(req.hid, req.params.id);
    if (!inv) return res.status(404).json({ error: 'ইনভয়েস নেই' });
    const b = req.body || {};
    addPayment(req.hid, req.user, { room: inv.room, invoiceId: inv.id, kind: 'collection', amount: b.amount, method: b.method, note: b.note || 'বাকি আদায়' });
    settleInvoice(req.hid, inv.id);
    res.json({ invoice: invoiceFull(req.hid, inv.id) });
  }));
  /** What a new invoice for a room would contain: unbilled room-service orders in the period (default: current stay). */
  api.get('/invoice-draft', auth('checkin'), wrap((req, res) => {
    const r = getRoom(req.hid, req.query.room);
    if (!r) throw bad('অজানা রুম');
    const from = req.query.from ? Number(req.query.from) : (r.checkin_at || Date.now() - 86400000);
    const to = req.query.to ? Number(req.query.to) : Date.now();
    const orders = db.prepare(`SELECT * FROM orders WHERE hotel_id = ? AND room = ? AND billed = 0 AND status != 'cancelled'
      AND created_at >= ? AND created_at <= ? ORDER BY id`).all(req.hid, r.number, from, to).map(mapOrder);
    res.json({ room: r.number, guestName: r.guest_name || '', from, to, orders, lines: orderLines(orders) });
  }));
  api.post('/invoices', auth('checkin'), wrap((req, res) => {
    const hid = req.hid;
    const { room, guestName = '', from, to, extra = [], discount = 0, note = '', includeOrders = true } = req.body || {};
    const r = getRoom(hid, room);
    if (!r) throw bad('অজানা রুম');
    const f = from ? Number(new Date(from)) : (r.checkin_at || Date.now() - 86400000);
    const t = to ? Number(new Date(to)) : Date.now();
    if (!Number.isFinite(f) || !Number.isFinite(t) || t < f) throw bad('সময়সীমা ঠিক নয়');
    const orders = includeOrders ? db.prepare(`SELECT * FROM orders WHERE hotel_id = ? AND room = ? AND billed = 0 AND status != 'cancelled'
      AND created_at >= ? AND created_at <= ?`).all(hid, r.number, f, t).map(mapOrder) : [];
    const lines = [...orderLines(orders, hid), ...extraLines(extra)];
    if (!lines.length) throw bad('ইনভয়েসে কিছু নেই — অর্ডার নেই, অতিরিক্ত লাইনও দেওয়া হয়নি');
    const { discountType, servicePct, vatPct, discountNote = '', payment = '' } = req.body || {};
    let inv = createInvoice(hid, req.user, { room: r.number, guestName: guestName || r.guest_name || '', from: f, to: t, lines,
      discount, discountType, servicePct, vatPct, discountNote, payment, note,
      guestInfo: { phone: r.guest_phone || '', nid: r.guest_nid || '', passport: r.guest_passport || '', license: r.guest_license || '' } });
    if (payment !== 'due' && inv.total > 0) addPayment(hid, req.user, { room: r.number, stay: r.checkin_at || null, invoiceId: inv.id, kind: 'final', amount: inv.total, method: payment });
    settleInvoice(hid, inv.id);
    inv = invoiceFull(hid, inv.id);
    if (orders.length) db.prepare(`UPDATE orders SET billed = 1, updated_at = ? WHERE hotel_id = ? AND id IN (${orders.map(() => '?').join(',')})`)
      .run(Date.now(), hid, ...orders.map((o) => o.id));
    res.json({ invoice: inv });
  }));

  // Reports
  // ----- housekeeping (staff) -----
  api.get('/housekeeping', auth('housekeeping'), wrap((req, res) => {
    const hid = req.hid;
    const bd = new Date(Date.now() + BD_OFFSET);
    const dayStart = Date.UTC(bd.getUTCFullYear(), bd.getUTCMonth(), bd.getUTCDate()) - BD_OFFSET;
    const requests = db.prepare(`SELECT * FROM service_requests WHERE hotel_id = ? AND (status IN ('new','taken') OR COALESCE(done_at, created_at) >= ?)
      ORDER BY created_at DESC LIMIT 400`).all(hid, dayStart).map(mapRequest);
    const rooms = db.prepare('SELECT number, floor, hk_status, hk_by, hk_at, dnd, guest_name, checkout_at FROM rooms WHERE hotel_id = ? ORDER BY CAST(number AS INTEGER), number').all(hid)
      .map((r) => ({ number: r.number, floor: r.floor, status: r.hk_status || 'ready', by: r.hk_by, at: r.hk_at, dnd: !!r.dnd, guest: r.guest_name, checkoutAt: r.checkout_at }));
    const staff = db.prepare('SELECT * FROM users WHERE hotel_id = ? AND active = 1 ORDER BY display_name').all(hid)
      .filter((u) => can(u, 'housekeeping')).map((u) => ({ username: u.username, name: u.display_name || u.username, role: u.role }));
    const done = requests.filter((q) => q.status === 'done' && q.doneAt >= dayStart && q.source !== 'auto');
    const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length / 60000) : null);
    const cfg = serviceCfg(hid);
    res.json({
      requests, rooms, staff, me: req.user.username,
      settings: { ...cfg, defs: [...SERVICE_DEFS, ...cfg.custom.map((x) => ({ id: x.id, bn: x.bn, en: x.en || x.bn, icon: 'bell', maint: !!x.maint, custom: true }))] },
      canSettings: can(req.user, 'content'),
      stats: { done: done.length, avgTake: avg(done.filter((q) => q.takenAt && !q.dueAt).map((q) => q.takenAt - q.createdAt)), avgDone: avg(done.filter((q) => !q.dueAt).map((q) => q.doneAt - q.createdAt)) }
    });
  }));
  api.post('/housekeeping/requests', auth('housekeeping'), wrap((req, res) => {
    const b = req.body || {};
    const r = getRoom(req.hid, b.room);
    if (!r) throw bad('অজানা রুম');
    const out = createRequest(req.hid, r, { type: String(b.type || ''), qty: b.qty, detail: b.detail, note: b.note, source: 'staff', by: req.user.username });
    audit(req.hid, req.user, 'service.create', { room: r.number, type: b.type });
    res.json(out);
  }));
  api.post('/housekeeping/requests/:id', auth('housekeeping'), wrap((req, res) => {
    const q = getRequest(req.hid, req.params.id);
    if (!q) throw bad('অনুরোধ নেই');
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id) || req.user;
    res.json({ request: requestAction(req.hid, q, String((req.body || {}).action || ''), user, (req.body || {}).to) });
  }));
  api.post('/housekeeping/rooms/:number', auth('housekeeping'), wrap((req, res) => {
    const hid = req.hid;
    const r = getRoom(hid, req.params.number);
    if (!r) throw bad('অজানা রুম');
    const b = req.body || {};
    if (b.dnd !== undefined) setDnd(hid, r, !!b.dnd);
    if (b.status !== undefined) {
      if (!HK_STATUSES.includes(b.status)) throw bad('অবস্থা ঠিক নয়');
      const who = req.user.displayName || req.user.username;
      setRoomHk(hid, r.number, b.status, who);
      const openClean = db.prepare(`SELECT * FROM service_requests WHERE hotel_id = ? AND room = ? AND type IN ('clean','checkout_clean','room_clean') AND status IN ('new','taken')`).all(hid, r.number);
      if (b.status === 'dirty' && !openClean.length) createRequest(hid, r, { type: 'room_clean', source: 'staff', by: req.user.username });
      if (b.status === 'ready' || b.status === 'inspect') {
        for (const q of openClean) db.prepare("UPDATE service_requests SET status = 'done', done_at = ?, assigned_to = COALESCE(assigned_to, ?), assigned_name = COALESCE(assigned_name, ?) WHERE id = ?").run(Date.now(), req.user.username, who, q.id);
      }
      audit(hid, req.user, 'room.hk', { room: r.number, status: b.status });
      hkChanged(hid, r.number);
    }
    res.json({ ok: true });
  }));
  api.put('/housekeeping/settings', auth('content'), wrap((req, res) => {
    const hid = req.hid;
    const b = req.body || {};
    const custom = (Array.isArray(b.custom) ? b.custom : []).slice(0, 20).map((x, i) => ({
      id: /^c\d{1,6}$/.test(String(x.id)) ? String(x.id) : 'c' + (Date.now() % 1000000 + i),
      bn: String(x.bn || '').trim().slice(0, 40), en: String(x.en || '').trim().slice(0, 40), icon: 'bell', maint: !!x.maint
    })).filter((x) => x.bn);
    const ids = new Set([...SERVICE_DEFS.map((d) => d.id), ...custom.map((x) => x.id)]);
    const items = (Array.isArray(b.items) ? b.items : []).filter((x) => x && ids.has(x.id)).map((x) => ({ id: x.id, on: x.on !== false }));
    for (const x of custom) if (!items.some((i) => i.id === x.id)) items.push({ id: x.id, on: true });
    const sla = Math.round(Number(b.slaMinutes));
    const c = content(hid) || {};
    c.service = { enabled: b.enabled !== false, slaMinutes: Number.isFinite(sla) && sla >= 0 && sla <= 600 ? sla : 15, inspection: !!b.inspection, items, custom };
    setKv(db, `content:${hid}`, c);
    audit(hid, req.user, 'service.settings', { enabled: c.service.enabled, sla: c.service.slaMinutes });
    pushAllRooms(hid);
    res.json({ settings: serviceCfg(hid) });
  }));

  api.get('/reports', auth('reports'), wrap((req, res) => {
    const hid = req.hid;
    let days = Math.max(1, Math.min(90, Number(req.query.days) || 7));
    let since = Date.now() - days * 86400000, until = Date.now();
    if (req.query.from) { // a date range (Bangladesh dates), as on the sales report
      since = bdDay(req.query.from, 'শুরুর');
      until = req.query.to ? bdDay(req.query.to, 'শেষের') + DAY - 1 : Date.now();
      days = Math.max(1, Math.round((until - since) / DAY));
    }
    const orders = db.prepare("SELECT created_at, total, items FROM orders WHERE hotel_id = ? AND created_at BETWEEN ? AND ? AND status != 'cancelled'").all(hid, since, until);
    const byDay = {};
    const top = {};
    for (const o of orders) {
      const k = todayKey(o.created_at);
      byDay[k] ??= { day: k, orders: 0, revenue: 0 };
      byDay[k].orders++;
      byDay[k].revenue += o.total;
      for (const it of JSON.parse(o.items)) {
        top[it.name_bn] ??= { name: it.name_bn, qty: 0, revenue: 0 };
        top[it.name_bn].qty += it.qty;
        top[it.name_bn].revenue += it.qty * it.price;
      }
    }
    const offline = db.prepare('SELECT room, SUM(minutes) AS minutes FROM offline_minutes WHERE hotel_id = ? AND day >= ? AND day <= ? GROUP BY room ORDER BY minutes DESC')
      .all(hid, todayKey(since), todayKey(until));
    const inv = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS total FROM invoices WHERE hotel_id = ? AND created_at BETWEEN ? AND ?').get(hid, since, until);
    const sr = db.prepare("SELECT * FROM service_requests WHERE hotel_id = ? AND created_at BETWEEN ? AND ? AND status != 'cancelled'").all(hid, since, until);
    const mins = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length / 60000) : null);
    const group = (keyOf, nameOf) => {
      const m = {};
      for (const q of sr) {
        const k = keyOf(q); if (!k) continue;
        m[k] ??= { name: nameOf(q), count: 0, done: 0, take: [], finish: [] };
        m[k].count++;
        if (q.status === 'done') m[k].done++;
        if (q.taken_at && !q.due_at) m[k].take.push(q.taken_at - q.created_at);
        if (q.done_at && q.status === 'done' && !q.due_at) m[k].finish.push(q.done_at - q.created_at);
      }
      return Object.values(m).map((x) => ({ name: x.name, count: x.count, done: x.done, avgTake: mins(x.take), avgDone: mins(x.finish) })).sort((a, b) => b.count - a.count);
    };
    res.json({
      service: {
        total: sr.length, open: sr.filter((q) => q.status === 'new' || q.status === 'taken').length, late: sr.filter((q) => q.alerted && !q.due_at).length,
        byType: group((q) => q.type, (q) => q.label), byStaff: group((q) => (q.status === 'done' ? q.assigned_to : null), (q) => q.assigned_name || q.assigned_to)
      },
      days,
      invoices: { count: inv.n, total: inv.total },
      byDay: Object.values(byDay).sort((a, b) => a.day.localeCompare(b.day)),
      offline,
      topItems: Object.values(top).sort((a, b) => b.qty - a.qty).slice(0, 10)
    });
  }));

  /** "2026-12-01" (Bangladesh date) → start of that day as a timestamp. */
  const bdDay = (v, name) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
    if (!m) throw bad(`${name} তারিখ ঠিক নয়`);
    return Date.UTC(+m[1], +m[2] - 1, +m[3]) - BD_OFFSET;
  };
  const bdDate = (ts) => new Date(ts + BD_OFFSET).toISOString().slice(0, 10);
  /**
   * Sales from first to last date (both included): every invoice split into room rent / room service / other,
   * discount, service charge, VAT and total, added up per room and per guest.
   */
  function salesReport(hid, q) {
    const today = bdDate(Date.now());
    const fromS = q.from || today.slice(0, 8) + '01', toS = q.to || today;
    const from = bdDay(fromS, 'শুরুর'), to = bdDay(toS, 'শেষের') + DAY - 1;
    if (to < from) throw bad('শেষের তারিখ শুরুর আগে');
    if (to - from > 3700 * DAY) throw bad('সময়সীমা ১০ বছরের বেশি নয়');
    const rows = db.prepare('SELECT * FROM invoices WHERE hotel_id = ? AND created_at BETWEEN ? AND ? ORDER BY created_at').all(hid, from, to).map(mapInvoice);
    const sum = (l, k) => l.filter((x) => (x.kind || 'extra') === k).reduce((t, x) => t + x.amount, 0);
    const invoices = rows.map((i) => ({
      id: i.id, label: i.label, date: i.created_at, room: i.room, guest: i.guest_name || '', from: i.period_from, to: i.period_to,
      rent: sum(i.lines, 'room'), service: sum(i.lines, 'order'), other: sum(i.lines, 'extra'),
      subtotal: i.subtotal, discount: i.discount, discountNote: i.discount_note || '', serviceCharge: i.service_charge || 0,
      vat: i.vat || 0, total: i.total, paid: i.paid, due: i.due, payment: i.payment || '', by: i.created_by || '',
      phone: (i.guest_info && i.guest_info.phone) || ''
    }));
    const keys = ['rent', 'service', 'other', 'subtotal', 'discount', 'serviceCharge', 'vat', 'total', 'paid', 'due'];
    const add = (acc, i) => { acc.count++; for (const k of keys) acc[k] += i[k]; return acc; };
    const blank = (extra) => ({ ...extra, count: 0, ...Object.fromEntries(keys.map((k) => [k, 0])) });
    const byRoom = {}, byGuest = {}, byPayment = {};
    for (const i of invoices) {
      add(byRoom[i.room] ??= blank({ room: i.room }), i);
      const g = byGuest[`${i.guest}|${i.room}`] ??= blank({ guest: i.guest || '—', room: i.room, first: i.date, last: i.date });
      add(g, i); g.last = i.date; if (i.phone) g.phone = i.phone;
    }
    // Money actually received in the period, by method (advances, part payments, final payments, dues collected),
    // plus invoices from before payments were recorded.
    for (const p of db.prepare('SELECT method, amount FROM guest_payments WHERE hotel_id = ? AND created_at BETWEEN ? AND ?').all(hid, from, to)) {
      const x = byPayment[p.method] ??= { payment: p.method, count: 0, total: 0 };
      x.count++; x.total += p.amount;
    }
    for (const i of rows.filter((x) => x.paid === x.total && !db.prepare('SELECT 1 FROM guest_payments WHERE invoice_id = ?').get(x.id))) {
      const x = byPayment[i.payment || ''] ??= { payment: i.payment || '', count: 0, total: 0 };
      x.count++; x.total += i.total;
    }
    const unbilled = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS amount FROM orders WHERE hotel_id = ? AND billed = 0
      AND status != 'cancelled' AND created_at BETWEEN ? AND ?`).get(hid, from, to);
    return {
      from: fromS, to: toS, invoices,
      totals: invoices.reduce(add, blank({})),
      byRoom: Object.values(byRoom).sort((a, b) => a.room.localeCompare(b.room, 'en', { numeric: true })),
      byGuest: Object.values(byGuest).sort((a, b) => b.total - a.total),
      byPayment: Object.values(byPayment).sort((a, b) => b.total - a.total),
      unbilled: { orders: unbilled.n, amount: unbilled.amount }
    };
  }
  api.get('/sales', auth('reports'), wrap((req, res) => res.json(salesReport(req.hid, req.query))));

  /** The same report as an Excel file: summary, per room, per guest, every invoice. ?lang=en for English headings. */
  const PAY_NAMES = { bn: { cash: 'ক্যাশ', card: 'কার্ড', bkash: 'বিকাশ', nagad: 'নগদ (মোবাইল)', bank: 'ব্যাংক', due: 'বাকি', other: 'অন্যান্য', '': '—' },
    en: { cash: 'Cash', card: 'Card', bkash: 'bKash', nagad: 'Nagad', bank: 'Bank', due: 'Due', other: 'Other', '': '—' } };
  api.get('/sales.xlsx', auth('reports'), wrap((req, res) => {
    const r = salesReport(req.hid, req.query);
    const en = req.query.lang === 'en';
    const L = en
      ? { sum: 'Summary', room: 'Room', guest: 'Guest', inv: 'Invoices', invNo: 'Invoice', date: 'Date', rent: 'Room rent', service: 'Room service', other: 'Other',
        subtotal: 'Subtotal', discount: 'Discount', sc: 'Service charge', vat: 'VAT', total: 'Total', paid: 'Paid', due: 'Due', phone: 'Mobile', count: 'Invoices', first: 'First invoice', last: 'Last invoice', tot: 'Total', pay: 'Payment', note: 'Discount note',
        stay: 'Stay', by: 'By', period: 'Period', hotel: 'Hotel', unbilled: 'Room-service orders not billed yet', byRoom: 'By room', byGuest: 'By guest', byPay: 'By payment' }
      : { sum: 'সারাংশ', room: 'রুম', guest: 'অতিথি', inv: 'ইনভয়েস', invNo: 'ইনভয়েস', date: 'তারিখ', rent: 'রুম ভাড়া', service: 'রুম সার্ভিস', other: 'অন্যান্য',
        subtotal: 'উপমোট', discount: 'ছাড়', sc: 'সার্ভিস চার্জ', vat: 'ভ্যাট', total: 'সর্বমোট', paid: 'পরিশোধিত', due: 'বাকি', phone: 'মোবাইল', count: 'ইনভয়েস সংখ্যা', first: 'প্রথম ইনভয়েস', last: 'শেষ ইনভয়েস', tot: 'মোট', pay: 'পেমেন্ট', note: 'ছাড়ের কারণ',
        stay: 'থাকার সময়', by: 'তৈরি করেছেন', period: 'সময়কাল', hotel: 'হোটেল', unbilled: 'এখনো বিল হয়নি এমন রুম সার্ভিস অর্ডার', byRoom: 'রুম অনুযায়ী', byGuest: 'অতিথি অনুযায়ী', byPay: 'পেমেন্ট অনুযায়ী' };
    const P = PAY_NAMES[en ? 'en' : 'bn'];
    const H = (...a) => a.map((v) => ({ v, bold: true }));
    const money = (x) => [x.rent, x.service, x.other, x.subtotal, x.discount, x.serviceCharge, x.vat, x.total, x.paid, x.due];
    const moneyH = [L.rent, L.service, L.other, L.subtotal, L.discount, L.sc, L.vat, L.total, L.paid, L.due];
    const d = (ts) => (ts ? new Date(ts + BD_OFFSET).toISOString().slice(0, 16).replace('T', ' ') : '');
    const t = r.totals;
    const buf = xlsx([
      { name: L.sum, widths: [34, 16], rows: [
        H(L.hotel, getHotel(req.hid).name), [L.period, `${r.from} → ${r.to}`], [],
        [L.count, t.count], [L.rent, t.rent], [L.service, t.service], [L.other, t.other], [L.subtotal, t.subtotal],
        [L.discount, t.discount], [L.sc, t.serviceCharge], [L.vat, t.vat], H(L.total, t.total), [L.paid, t.paid], H(L.due, t.due), [],
        H(L.byPay, ''), ...r.byPayment.map((p) => [P[p.payment] || p.payment, p.total]), [],
        [L.unbilled, r.unbilled.amount]] },
      { name: L.byRoom, widths: [10, 10, ...moneyH.map(() => 14)], rows: [H(L.room, L.count, ...moneyH), ...r.byRoom.map((x) => [x.room, x.count, ...money(x)]),
        H(L.tot, t.count, ...money(t))] },
      { name: L.byGuest, widths: [26, 16, 10, 10, 18, 18, 14, 12], rows: [H(L.guest, L.phone, L.room, L.count, L.first, L.last, L.total, L.due),
        ...r.byGuest.map((g) => [g.guest, g.phone || '', g.room, g.count, d(g.first), d(g.last), g.total, g.due])] },
      { name: L.inv, widths: [16, 17, 8, 24, 30, ...moneyH.map(() => 13), 12, 18, 12], rows: [H(L.invNo, L.date, L.room, L.guest, L.stay, ...moneyH, L.pay, L.note, L.by),
        ...r.invoices.map((i) => [i.label, d(i.date), i.room, i.guest, `${d(i.from)} → ${d(i.to)}`, ...money(i), P[i.payment] || i.payment, i.discountNote, i.by]),
        H(L.tot, '', '', '', '', ...money(t))] }
    ]);
    res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.set('Content-Disposition', `attachment; filename="sales-${r.from}-to-${r.to}.xlsx"`);
    res.send(buf);
  }));

  // ---------- signage: who changed what, proof of play, screenshots ----------
  const fileNameOf = (req) => { try { return decodeURIComponent(String(req.headers['x-file-name'] || '')).slice(0, 120); } catch { return ''; } };
  const itemName = (it) => it.name || it.title || (it.type === 'text' ? String(it.text || '').slice(0, 40) : '') || String(it.url || '').split('/').pop() || it.type;
  /** For the log: each playlist, what is in it and which screens/groups show it. */
  function signageSummary(hid, sg) {
    const where = (pid) => {
      const w = [];
      if (sg.defaultPlaylist === pid) w.push('মূল প্লেলিস্ট (বাকি সব স্ক্রিন)');
      for (const [g, v] of Object.entries(sg.groups || {})) if (v && v.playlist === pid) w.push('গ্রুপ: ' + g);
      for (const [n, v] of Object.entries(sg.screens || {})) if (v && v.playlist === pid) w.push('স্ক্রিন ' + n);
      for (const r of sg.rules || []) if (r.playlist === pid) w.push(`সময়সূচি ${r.from || ''}–${r.to || ''} ${r.target ? '· ' + r.target : ''}`.trim());
      if (sg.sidePlaylist === pid) w.push('পাশের অংশ');
      return w;
    };
    return { playlists: (sg.playlists || []).map((p) => ({ name: p.name, where: where(p.id), items: (p.items || []).map(itemName) })) };
  }
  const sgDay = (s, end) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) - BD_OFFSET + (end ? 86400000 : 0) : null; };
  const range = (q) => {
    const today = new Date(Date.now() + BD_OFFSET).toISOString().slice(0, 10);
    const from = /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') ? q.from : new Date(Date.now() + BD_OFFSET - 6 * 86400000).toISOString().slice(0, 10);
    const to = /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? q.to : today;
    return { from, to, a: sgDay(from), b: sgDay(to, true) };
  };
  const bdTimeStr = (ts) => new Date(ts + BD_OFFSET).toISOString().slice(0, 19).replace('T', ' ');
  const sendXlsx = (res, file, sheets) => {
    res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.set('Content-Disposition', `attachment; filename="${file}"`);
    res.send(xlsx(sheets));
  };
  const HB = (...a) => a.map((v) => ({ v, bold: true }));
  /** Proof of play: what played on which screen and for how long (Excel). */
  function playReport(hid, q) {
    const r = range(q);
    const rows = db.prepare('SELECT room, cid, name, type, started_at, seconds FROM plays WHERE hotel_id = ? AND started_at >= ? AND started_at < ? ORDER BY started_at')
      .all(hid, r.a, r.b);
    const byContent = new Map(), byScreen = new Map();
    for (const p of rows) {
      const c = byContent.get(p.cid + '|' + p.name) || { name: p.name, type: p.type, plays: 0, sec: 0, screens: new Set() };
      c.plays++; c.sec += p.seconds; c.screens.add(p.room); byContent.set(p.cid + '|' + p.name, c);
      const k = p.room + '|' + p.cid + '|' + p.name;
      const s2 = byScreen.get(k) || { room: p.room, name: p.name, type: p.type, plays: 0, sec: 0, first: p.started_at, last: p.started_at };
      s2.plays++; s2.sec += p.seconds; s2.last = p.started_at; byScreen.set(k, s2);
    }
    return { ...r, rows, byContent: [...byContent.values()].sort((x, y) => y.sec - x.sec), byScreen: [...byScreen.values()].sort((x, y) => String(x.room).localeCompare(String(y.room), 'en', { numeric: true }) || y.sec - x.sec) };
  }
  const TYPE_BN = { video: 'ভিডিও', image: 'ছবি', slide: 'শোরুম স্লাইড', text: 'লেখা', web: 'ওয়েব পেজ', pdf: 'PDF' };
  const toMin1 = (sec) => Math.round(sec / 6) / 10;
  api.get('/signage/plays', auth('content'), wrap((req, res) => {
    const r = playReport(req.hid, req.query);
    res.json({ from: r.from, to: r.to, total: r.rows.length, byContent: r.byContent.slice(0, 50).map((c) => ({ ...c, screens: c.screens.size })) });
  }));
  api.get('/signage/plays.xlsx', auth('content'), wrap((req, res) => {
    const r = playReport(req.hid, req.query);
    sendXlsx(res, `playback-${r.from}-to-${r.to}.xlsx`, [
      { name: 'কনটেন্ট অনুযায়ী', widths: [40, 14, 12, 16, 12], rows: [HB('কনটেন্ট', 'ধরন', 'কতবার চলেছে', 'মোট সময় (মিনিট)', 'কতটি স্ক্রিনে'),
        ...r.byContent.map((c) => [c.name, TYPE_BN[c.type] || c.type, c.plays, toMin1(c.sec), c.screens.size])] },
      { name: 'স্ক্রিন অনুযায়ী', widths: [10, 40, 14, 12, 16, 20, 20], rows: [HB('স্ক্রিন', 'কনটেন্ট', 'ধরন', 'কতবার', 'মোট সময় (মিনিট)', 'প্রথম', 'শেষ'),
        ...r.byScreen.map((x) => [x.room, x.name, TYPE_BN[x.type] || x.type, x.plays, toMin1(x.sec), bdTimeStr(x.first), bdTimeStr(x.last)])] },
      { name: 'প্রতিটি প্লে', widths: [20, 10, 40, 14, 12], rows: [HB('শুরু', 'স্ক্রিন', 'কনটেন্ট', 'ধরন', 'সেকেন্ড'),
        ...r.rows.slice(0, 200000).map((p) => [bdTimeStr(p.started_at), p.room, p.name, TYPE_BN[p.type] || p.type, p.seconds])] }
    ]);
  }));
  /** Upload and change log (Excel): files uploaded, playlists saved (with where they play), screen commands. */
  api.get('/signage/log.xlsx', auth('content'), wrap((req, res) => {
    const r = range(req.query);
    const LABEL = { 'media.upload': 'ফাইল আপলোড', 'signage.save': 'প্লেলিস্ট / স্ক্রিন সেটিং সেভ', 'tv.screenOff': 'পর্দা বন্ধের নির্দেশ', 'tv.screenOn': 'পর্দা চালুর নির্দেশ',
      'tv.reload': 'রিলোড', 'tv.restart': 'রিস্টার্ট', 'tv.update': 'অ্যাপ আপডেট', 'tv.screenshot': 'স্ক্রিনশট', 'tv.identify': 'স্ক্রিন নম্বর দেখানো' };
    const logs = db.prepare(`SELECT * FROM audit_log WHERE hotel_id = ? AND at >= ? AND at < ? AND action IN (${Object.keys(LABEL).map(() => '?').join(',')}) ORDER BY id`)
      .all(req.hid, r.a, r.b, ...Object.keys(LABEL));
    const rows = [];
    for (const l of logs) {
      let d = {}; try { d = JSON.parse(l.detail || '{}') || {}; } catch { /* old row */ }
      if (l.action === 'signage.save') {
        for (const p of d.playlists || []) rows.push([bdTimeStr(l.at), l.username || '', LABEL[l.action], p.name, (p.where || []).join(', ') || '—', (p.items || []).join(' · ')]);
      } else if (l.action === 'media.upload') {
        rows.push([bdTimeStr(l.at), l.username || '', LABEL[l.action], d.file || d.name || '', d.cloud ? 'ক্লাউড (R2)' : 'সার্ভার', d.size ? Math.round(d.size / 1024) + ' KB' : '']);
      } else rows.push([bdTimeStr(l.at), l.username || '', LABEL[l.action], '', (d.rooms || []).join(', '), '']);
    }
    sendXlsx(res, `content-log-${r.from}-to-${r.to}.xlsx`, [{ name: 'কনটেন্ট লগ', widths: [20, 14, 26, 30, 40, 60],
      rows: [HB('সময়', 'ইউজার', 'কাজ', 'প্লেলিস্ট / ফাইল', 'কোন স্ক্রিনে / কোথায়', 'কনটেন্ট / সাইজ'), ...rows] }]);
  }));
  api.get('/signage/shot/:room', auth('content'), wrap((req, res) => {
    const s = screenShots.get(key(req.hid, String(req.params.room)));
    if (!s) return res.status(404).json({ error: 'স্ক্রিনশট এখনো আসেনি' });
    res.set('Cache-Control', 'no-store').type('image/jpeg').send(s.jpeg);
  }));

  api.get('/audit', auth('users'), wrap((req, res) => {
    res.json({ log: db.prepare('SELECT * FROM audit_log WHERE hotel_id = ? ORDER BY id DESC LIMIT 300').all(req.hid) });
  }));

  // Users of this hotel
  api.get('/users', auth('users'), wrap((req, res) => {
    res.json({
      users: db.prepare('SELECT id, username, display_name, role, perms, active, created_at FROM users WHERE hotel_id = ? ORDER BY id').all(req.hid)
        .map(({ perms, ...u }) => ({ ...u, custom: perms != null && u.role !== 'manager', perms: permsOf({ ...u, perms }) })),
      roleDefaults: ROLE_PERMS, allPerms: HOTEL_PERMS
    });
  }));
  api.post('/users', auth('users'), wrap((req, res) => {
    const { id, username, displayName = '', role, password, active = true, perms } = req.body || {};
    if (!HOTEL_ROLES.includes(role)) throw bad('রোল ঠিক নয়');
    // Chosen access: only listed hotel permissions; managers always get everything.
    let permsJson = null;
    if (role !== 'manager' && Array.isArray(perms)) {
      const list = [...new Set(perms.map(String))].filter((x) => HOTEL_PERMS.includes(x));
      if (!list.length) throw bad('অন্তত একটা অনুমতি দিন');
      permsJson = JSON.stringify(list);
    }
    // Only a manager (or the platform owner) may hand out manager rights or user management.
    const isBoss = req.user.role === 'manager' || req.user.role === 'superadmin';
    if (!isBoss && (role === 'manager' || (permsJson && JSON.parse(permsJson).includes('users')))) throw bad('ম্যানেজার বা ইউজার-ব্যবস্থাপনার অনুমতি শুধু ম্যানেজার দিতে পারেন');
    if (id) {
      const target = db.prepare('SELECT * FROM users WHERE id = ? AND hotel_id = ?').get(Number(id), req.hid);
      if (!target) return res.status(404).json({ error: 'ইউজার নেই' });
      if (Number(id) === req.user.id && (role !== 'manager' || !active)) throw bad('নিজের ম্যানেজার অনুমতি সরানো যাবে না');
      if (!isBoss && target.role === 'manager') throw bad('ম্যানেজারের তথ্য শুধু ম্যানেজার বদলাতে পারেন');
      db.prepare('UPDATE users SET display_name = ?, role = ?, active = ?, perms = ? WHERE id = ?').run(displayName, role, active ? 1 : 0, permsJson, target.id);
      if (password) {
        if (String(password).length < 6) throw bad('পাসওয়ার্ড কমপক্ষে ৬ অক্ষর');
        db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(password), target.id);
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id);
      }
      if (!active) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id);
      audit(req.hid, req.user, 'user.update', { id, role, active, perms: permsJson && JSON.parse(permsJson) });
    } else {
      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(String(username || ''))) throw bad('ইউজারনেম ৩–৩০ অক্ষর (a-z, 0-9)');
      if (!password || String(password).length < 6) throw bad('পাসওয়ার্ড কমপক্ষে ৬ অক্ষর');
      if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) throw bad('এই ইউজারনেম আগেই আছে (সব হোটেল মিলিয়ে ইউজারনেম আলাদা হতে হবে)');
      db.prepare('INSERT INTO users (hotel_id, username, display_name, pass_hash, role, perms, created_at) VALUES (?,?,?,?,?,?,?)')
        .run(req.hid, username, displayName, hashPassword(password), role, permsJson, Date.now());
      audit(req.hid, req.user, 'user.create', { username, role, perms: permsJson && JSON.parse(permsJson) });
    }
    res.json({ ok: true });
  }));

  app.use('/api', api);

  // ---------- HTTP + WebSocket ----------
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/ws/tv') {
      if (!ipAllowed(tvCidrs, req.socket.remoteAddress)) return socket.destroy();
      const room = url.searchParams.get('room');
      let a;
      if (!room) return socket.destroy();
      try { a = tvAuth(url.searchParams.get('hotel'), url.searchParams.get('device'), room, req.socket.remoteAddress); } catch { return socket.destroy(); }
      wss.handleUpgrade(req, socket, head, (ws) => onTv(ws, req, url, a.hid, a.assign));
    } else if (url.pathname === '/ws/admin') {
      if (!ipAllowed(adminCidrs, req.socket.remoteAddress)) return socket.destroy();
      const user = sessionUser(cookieToken(req));
      if (!user) return socket.destroy();
      wss.handleUpgrade(req, socket, head, (ws) => onAdmin(ws, user));
    } else socket.destroy();
  });

  function onTv(ws, req, url, hid, assignToken) {
    const room = String(url.searchParams.get('room'));
    const k = key(hid, room);
    const dev = {
      id: url.searchParams.get('device') || `anon-${normalizeIp(req.socket.remoteAddress)}`,
      room, ip: shownIp(req), lan: url.searchParams.get('lan'),
      version: url.searchParams.get('version'), model: url.searchParams.get('model')
    };
    ws.isAlive = true;
    ws.deviceId = dev.id;
    ws.on('pong', () => { ws.isAlive = true; });
    if (!tvSockets.has(k)) tvSockets.set(k, new Set());
    tvSockets.get(k).add(ws);
    touchDevice(hid, dev);
    notifyAdmins(hid, { type: 'rooms.changed' });
    send(ws, { type: 'state', state: { ...roomState(hid, room), hotelName: getHotel(hid).name, ...(assignToken ? { tvToken: assignToken } : {}) } });
    for (const cmd of pendingCommands.get(k) || []) send(ws, { type: 'command', ...cmd });
    pendingCommands.delete(k);
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (msg.type === 'heartbeat') { touchDevice(hid, { ...dev, version: msg.version ?? dev.version }); }
      else if (msg.type === 'status') {
        const old = screenStatus.get(k) || {};
        const power = msg.power === 'off' ? 'off' : 'on';
        // cache: how many of the playlists' files the screen holds (app 1.2.1+), numbers only
        const c = msg.cache && typeof msg.cache === 'object' ? msg.cache : null;
        const n = (v) => Math.max(0, Math.min(1e10, Math.floor(Number(v) || 0)));
        const cache = c ? { total: n(c.total), done: n(c.done), mb: n(c.mb), freeMb: n(c.freeMb) } : null;
        const usb = msg.usb && typeof msg.usb === 'object' ? { on: !!msg.usb.on, at: n(msg.usb.at / 1000) * 1000, simple: !!msg.usb.simple } : null;
        const vd = msg.vid && typeof msg.vid === 'object' ? msg.vid : null, sm = (x) => (x == null || x === '' ? null : Math.min(64, n(x)));
        const vid = vd ? { zones: sm(vd.zones), playing: sm(vd.playing), limit: sm(vd.limit), dec: sm(vd.dec) } : null;
        const th = String(msg.thumb || '');
        const thumb = th.length < 400 && (/^\/uploads\/[\w.-]+$/.test(th) || /^https:\/\/[^\s"'<>]+$/.test(th)) ? th : '';
        screenStatus.set(k, { now: String(msg.now || '').slice(0, 120), type: String(msg.itemType || '').slice(0, 10), thumb, pl: String(msg.pl || '').slice(0, 80), power, cache, usb, vid, at: Date.now() });
        if (old.power !== power) notifyAdmins(hid, { type: 'rooms.changed' });
      } else if (msg.type === 'plays' && Array.isArray(msg.items)) {
        const ins = db.prepare('INSERT INTO plays (hotel_id, room, cid, name, type, started_at, seconds) VALUES (?,?,?,?,?,?,?)');
        const now = Date.now();
        for (const p of msg.items.slice(0, 500)) {
          const at = Number(p.at), sec = Math.round(Number(p.sec));
          if (!(at > now - 40 * 86400000 && at <= now + 60000) || !(sec > 0 && sec <= 86400)) continue;
          ins.run(hid, room, String(p.cid || '').slice(0, 80), String(p.name || '').slice(0, 160), String(p.type || '').slice(0, 10), at, sec);
        }
      } else if (msg.type === 'screenshot' && typeof msg.jpeg === 'string' && msg.jpeg.length < 1500000) {
        screenShots.set(k, { at: Date.now(), jpeg: Buffer.from(msg.jpeg, 'base64') });
        notifyAdmins(hid, { type: 'screenshot', room });
      }
      else if (msg.type === 'commandResult') {
        notifyAdmins(hid, { type: 'command.result', room, id: msg.id, ok: !!msg.ok, message: String(msg.message || '').slice(0, 200) });
        if (msg.command === 'clearGuestData' && !msg.ok) addAlert(hid, room, 'clear_failed', 'অতিথির লগইন মোছা যায়নি (Device Owner চালু নেই?)');
      }
    });
    ws.on('close', () => {
      tvSockets.get(k)?.delete(ws);
      notifyAdmins(hid, { type: 'rooms.changed' });
    });
  }

  function onAdmin(ws, user) {
    ws.hid = user.hid;
    ws.isSuper = user.role === 'superadmin';
    adminSockets.add(ws);
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    send(ws, { type: 'hello', user: user.username });
    ws.on('close', () => adminSockets.delete(ws));
  }

  // ---------- timers ----------
  const timers = [];
  timers.push(setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000));
  // offline minutes + scheduled notices becoming active/inactive, per hotel
  const lastNoticeKey = new Map();
  timers.push(setInterval(() => {
    const now = Date.now();
    const day = todayKey(now);
    const upsert = db.prepare(`INSERT INTO offline_minutes (hotel_id, day, room, minutes) VALUES (?,?,?,1)
      ON CONFLICT(hotel_id, day, room) DO UPDATE SET minutes = minutes + 1`);
    for (const d of db.prepare('SELECT hotel_id, room, MAX(last_seen) AS last FROM devices WHERE room IS NOT NULL GROUP BY hotel_id, room').all()) {
      if (now - d.last > OFFLINE_AFTER) upsert.run(d.hotel_id, day, d.room);
    }
    for (const h of db.prepare('SELECT id FROM hotels WHERE active = 1').all()) {
      const k = activeNotices(h.id, null, now).map((n) => n.id).join(',');
      if (k !== (lastNoticeKey.get(h.id) ?? '')) { lastNoticeKey.set(h.id, k); pushAllRooms(h.id); }
    }
    try { bookingTick(now); } catch (e) { console.error('[bookings]', e.message); }
    try { serviceTick(now); } catch (e) { console.error('[housekeeping]', e.message); }
    for (const ws of adminSockets) send(ws, { type: 'tick' });
  }, 60000));
  // daily backup at startup + every 24 h, keep 14
  const backup = () => {
    try {
      const file = path.join(backupDir, `hotel-${todayKey()}.db`);
      if (fs.existsSync(file)) fs.unlinkSync(file);
      db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
      const files = fs.readdirSync(backupDir).filter((f) => /^hotel-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
      for (const f of files.slice(0, -14)) fs.unlinkSync(path.join(backupDir, f));
      for (const f of fs.readdirSync(backupDir).filter((x) => /^deleted-\d+-/.test(x))) {
        const p = path.join(backupDir, f);
        if (Date.now() - fs.statSync(p).mtimeMs > 14 * 86400000) fs.rmSync(p, { recursive: true, force: true });
      }
      if (process.env.BACKUP_COPY_DIR) fs.copyFileSync(file, path.join(process.env.BACKUP_COPY_DIR, path.basename(file)));
    } catch (e) { console.error('[backup]', e.message); }
  };
  if (!opts.noBackup) {
    backup(); timers.push(setInterval(backup, 24 * 3600 * 1000));
    if (cloud) {
      const first = setTimeout(cloudTick, 90 * 1000); first.unref?.(); timers.push(first);
      timers.push(setInterval(cloudTick, 3600 * 1000));
    }
  }
  // a restore finished before this start: note it in the (restored) database
  const restoreMarker = path.join(dataDir, 'restore-done.json');
  if (fs.existsSync(restoreMarker)) {
    try {
      const info = JSON.parse(fs.readFileSync(restoreMarker, 'utf8'));
      setKv(db, 'lastRestore', info);
      audit(null, { username: info.by }, 'backup.restore', info);
    } catch (e) { console.error('[restore] marker', e.message); }
    fs.rmSync(restoreMarker, { force: true });
  }

  function close() {
    timers.forEach(clearInterval);
    for (const ws of wss.clients) ws.terminate();
    return new Promise((r) => server.close(() => { try { db.close(); } catch { /* closed by a restore */ } r(); }));
  }

  return { server, app, db, close, roomState, bookingTick, createToken, cloudBackup, cloudTick, serviceTick };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  const { server, db } = createServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`হোটেল টিভি সার্ভার চলছে: http://0.0.0.0:${port}`);
    console.log(`  অ্যাডমিন প্যানেল: http://<এই কম্পিউটারের আইপি>:${port}/admin/`);
    for (const h of db.prepare('SELECT id, name, code FROM hotels ORDER BY id').all()) {
      console.log(`  হোটেল #${h.id} ${h.name} — টিভি কোড: ${h.code}  (ব্রাউজারে পরীক্ষা: http://localhost:${port}/tv/?hotel=${h.code}&room=101)`);
    }
  });
}
