// Backups: full archive (database + uploaded files), encryption, an S3-compatible cloud client
// (Backblaze B2, Cloudflare R2, AWS S3 …) and the pieces needed to restore. No dependencies.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import { DatabaseSync } from 'node:sqlite';

// ------------------------------------------------------------------ tar.gz archive
/** 512-byte tar (ustar) header for one regular file. */
export function tarHeader(name, size, mtimeMs) {
  const b = Buffer.alloc(512);
  b.write(name, 0, 100, 'utf8');
  b.write('0000644\0', 100);
  b.write('0000000\0', 108);
  b.write('0000000\0', 116);
  b.write(size.toString(8).padStart(11, '0') + '\0', 124);
  b.write(Math.floor(mtimeMs / 1000).toString(8).padStart(11, '0') + '\0', 136);
  b.write('        ', 148);
  b.write('0', 156);
  b.write('ustar\0', 257);
  b.write('00', 263);
  let sum = 0;
  for (const x of b) sum += x;
  b.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return b;
}

const UPLOAD_NAME = /^[\w.-]{1,90}$/;

/**
 * Writes a full backup as .tar.gz to `out` (a writable stream): backup.json, a consistent copy of
 * the database (VACUUM INTO — the server keeps running) and every uploaded file.
 */
export async function writeArchive(db, uploadDir, tmpDir, out) {
  const tmp = path.join(tmpDir, `snap-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.tmp`);
  db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  try {
    const gz = zlib.createGzip();
    const done = pipeline(gz, out);
    const put = async (buf) => { if (!gz.write(buf)) await once(gz, 'drain'); };
    const pad = (n) => (n % 512 ? put(Buffer.alloc(512 - (n % 512))) : null);
    const addFile = async (name, file) => {
      const st = await fs.promises.stat(file);
      await put(tarHeader(name, st.size, st.mtimeMs));
      for await (const chunk of fs.createReadStream(file)) await put(chunk);
      await pad(st.size);
    };
    const count = (sql) => { try { return db.prepare(sql).get().n; } catch { return null; } };
    const meta = Buffer.from(JSON.stringify({ app: 'atithi-tv', createdAt: Date.now(), hotels: count('SELECT COUNT(*) AS n FROM hotels'),
      restore: 'Admin panel (super admin) → Backup → restore from file. By hand: stop the server, put hotel.db and the uploads folder into DATA_DIR, start the server.' }, null, 2));
    await put(tarHeader('backup.json', meta.length, Date.now()));
    await put(meta);
    await pad(meta.length);
    await addFile('hotel.db', tmp);
    for (const f of await fs.promises.readdir(uploadDir).catch(() => [])) {
      if (UPLOAD_NAME.test(f) && (await fs.promises.stat(path.join(uploadDir, f))).isFile()) await addFile(`uploads/${f}`, path.join(uploadDir, f));
    }
    await put(Buffer.alloc(1024));
    gz.end();
    await done;
  } finally {
    await fs.promises.unlink(tmp).catch(() => {});
  }
}

export const archiveToFile = (db, uploadDir, tmpDir, file) => writeArchive(db, uploadDir, tmpDir, fs.createWriteStream(file));

/**
 * Unpacks a .tar.gz backup into `destDir`: hotel.db, backup.json and uploads/<name>.
 * Anything else (or an unsafe name) is skipped. Streams, so big uploads never sit in memory.
 */
export async function extractArchive(file, destDir) {
  fs.mkdirSync(path.join(destDir, 'uploads'), { recursive: true });
  let buf = Buffer.alloc(0);
  let cur = null; // { left, pad, ws }
  let ended = false;
  const files = [];
  const gunzip = fs.createReadStream(file).pipe(zlib.createGunzip());
  for await (const chunk of gunzip) {
    if (ended) continue;
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    for (;;) {
      if (cur) {
        if (cur.left > 0) {
          if (!buf.length) break;
          const take = buf.subarray(0, Math.min(cur.left, buf.length));
          if (cur.ws && !cur.ws.write(take)) await once(cur.ws, 'drain');
          cur.left -= take.length;
          buf = buf.subarray(take.length);
          if (cur.left > 0) break;
        }
        if (buf.length < cur.pad) break;
        buf = buf.subarray(cur.pad);
        if (cur.ws) { cur.ws.end(); await once(cur.ws, 'close'); }
        cur = null;
      }
      if (buf.length < 512) break;
      const h = buf.subarray(0, 512);
      buf = buf.subarray(512);
      if (h.every((x) => x === 0)) { ended = true; break; }
      const name = h.subarray(0, 100).toString('utf8').replace(/\0.*$/s, '');
      const size = parseInt(h.subarray(124, 136).toString('ascii').replace(/\0.*$/s, '').trim() || '0', 8);
      const type = String.fromCharCode(h[156] || 48);
      if (!Number.isFinite(size) || size < 0) throw new Error('ব্যাকআপ ফাইলটি ভাঙা');
      let target = null;
      if (type === '0' || type === '\0') {
        if (name === 'hotel.db' || name === 'backup.json') target = path.join(destDir, name);
        else if (name.startsWith('uploads/') && UPLOAD_NAME.test(name.slice(8))) target = path.join(destDir, 'uploads', name.slice(8));
      }
      if (target) files.push(name);
      cur = { left: size, pad: size % 512 ? 512 - (size % 512) : 0, ws: target ? fs.createWriteStream(target) : null };
      if (size === 0 && !cur.pad) { if (cur.ws) { cur.ws.end(); await once(cur.ws, 'close'); } cur = null; }
    }
  }
  if (cur) { if (cur.ws) cur.ws.destroy(); throw new Error('ব্যাকআপ ফাইলটি অসম্পূর্ণ (মাঝপথে কাটা)'); }
  return files;
}

// ------------------------------------------------------------------ encryption
// File format: "ATTVBAK1" | salt(16) | iv(12) | AES-256-GCM ciphertext | tag(16). Key = scrypt(passphrase, salt).
const MAGIC = Buffer.from('ATTVBAK1');
const deriveKey = (pass, salt) => crypto.scryptSync(String(pass), salt, 32, { N: 16384, r: 8, p: 1 });

export async function encryptFile(inFile, outFile, pass) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', deriveKey(pass, salt), iv);
  const ws = fs.createWriteStream(outFile);
  ws.write(Buffer.concat([MAGIC, salt, iv]));
  await pipeline(fs.createReadStream(inFile), c, ws, { end: false });
  ws.end(c.getAuthTag());
  await once(ws, 'close');
}

export async function decryptFile(inFile, outFile, pass) {
  const fd = await fs.promises.open(inFile, 'r');
  let head, tag, size;
  try {
    size = (await fd.stat()).size;
    head = Buffer.alloc(36);
    tag = Buffer.alloc(16);
    if (size < 52) throw new Error('এনক্রিপ্ট করা ব্যাকআপটি ভাঙা');
    await fd.read(head, 0, 36, 0);
    await fd.read(tag, 0, 16, size - 16);
  } finally { await fd.close(); }
  if (!head.subarray(0, 8).equals(MAGIC)) throw new Error('এটা অতিথি টিভির এনক্রিপ্ট করা ব্যাকআপ নয়');
  const d = crypto.createDecipheriv('aes-256-gcm', deriveKey(pass, head.subarray(8, 24)), head.subarray(24, 36));
  d.setAuthTag(tag);
  try {
    await pipeline(fs.createReadStream(inFile, { start: 36, end: size - 17 }), d, fs.createWriteStream(outFile));
  } catch {
    await fs.promises.unlink(outFile).catch(() => {});
    throw new Error('খোলা গেল না — এনক্রিপশন চাবি (BACKUP_ENCRYPT_KEY) মেলেনি, বা ফাইলটি ভাঙা');
  }
}

/** 'encrypted' | 'gzip' | 'sqlite' | null — from the first bytes of a file. */
export function fileKind(file) {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(16);
  try { fs.readSync(fd, b, 0, 16, 0); } finally { fs.closeSync(fd); }
  if (b.subarray(0, 8).equals(MAGIC)) return 'encrypted';
  if (b[0] === 0x1f && b[1] === 0x8b) return 'gzip';
  if (b.toString('latin1') === 'SQLite format 3\0') return 'sqlite';
  return null;
}

/** What a database file holds — also proves it opens and is not corrupt. */
export function inspectDb(file) {
  let d;
  try { d = new DatabaseSync(file, { readOnly: true }); } catch { throw new Error('ডাটাবেস খোলা গেল না — ফাইলটি ভাঙা'); }
  try {
    const ok = d.prepare('PRAGMA quick_check').get();
    if (!ok || Object.values(ok)[0] !== 'ok') throw new Error('ডাটাবেস ভাঙা (quick_check ব্যর্থ)');
    const n = (sql) => { try { return d.prepare(sql).get().n; } catch { return null; } };
    if (n('SELECT COUNT(*) AS n FROM hotels') == null || n('SELECT COUNT(*) AS n FROM users') == null) throw new Error('এটা অতিথি টিভির ডাটাবেস নয়');
    if (!n("SELECT COUNT(*) AS n FROM users WHERE role = 'superadmin'")) throw new Error('এই ব্যাকআপে কোনো সুপার অ্যাডমিন নেই — ফেরালে কেউ লগইন করতে পারবেন না');
    const latest = [
      n('SELECT MAX(created_at) AS n FROM invoices'), n('SELECT MAX(created_at) AS n FROM orders'),
      n('SELECT MAX(at) AS n FROM audit_log'),
    ].filter(Boolean);
    return {
      hotels: n('SELECT COUNT(*) AS n FROM hotels'), rooms: n('SELECT COUNT(*) AS n FROM rooms'),
      users: n('SELECT COUNT(*) AS n FROM users'), invoices: n('SELECT COUNT(*) AS n FROM invoices'),
      orders: n('SELECT COUNT(*) AS n FROM orders'), bookings: n('SELECT COUNT(*) AS n FROM bookings'),
      lastActivity: latest.length ? Math.max(...latest) : null,
      hotelNames: (() => { try { return d.prepare('SELECT name FROM hotels ORDER BY id LIMIT 12').all().map((r) => r.name); } catch { return []; } })(),
    };
  } finally { d.close(); }
}

// ------------------------------------------------------------------ S3 (Signature V4)
const sha256hex = (b) => crypto.createHash('sha256').update(b).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
export const encodePath = (p) => p.split('/').map(enc).join('/');

/**
 * AWS Signature Version 4. Returns the headers to send (lower-case names, incl. authorization).
 * `host` is signed but must not be passed on to the HTTP client as a header it can't set.
 */
export function signV4({ method, host, path: p, query = {}, headers = {}, payloadHash, id, secret, region, service = 's3', date = new Date() }) {
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const h = { host };
  for (const [k, v] of Object.entries(headers)) h[k.toLowerCase()] = v;
  h['x-amz-date'] = amzDate;
  const names = Object.keys(h).sort();
  const canonHeaders = names.map((k) => `${k}:${String(h[k]).trim().replace(/\s+/g, ' ')}\n`).join('');
  const canonQuery = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(String(query[k]))}`).join('&');
  const signed = names.join(';');
  const creq = [method, encodePath(p), canonQuery, canonHeaders, signed, payloadHash].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const sts = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(creq)].join('\n');
  const key = hmac(hmac(hmac(hmac('AWS4' + secret, day), region), service), 'aws4_request');
  h.authorization = `AWS4-HMAC-SHA256 Credential=${id}/${scope}, SignedHeaders=${signed}, Signature=${hmac(key, sts).toString('hex')}`;
  return h;
}

const xmlTag = (xml, tag) => { const m = String(xml).match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`)); return m ? m[1] : null; };
const xmlUnescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/**
 * A presigned URL (query-string Signature V4): whoever holds it may do this one request until it expires.
 * Only `host` is signed, so the browser may send its own Content-Type.
 */
export function presignV4({ method, host, path: p, id, secret, region, expires = 3600, scheme = 'https', service = 's3', date = new Date() }) {
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${region}/${service}/aws4_request`;
  const query = { 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${id}/${scope}`, 'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires), 'X-Amz-SignedHeaders': 'host' };
  const canonQuery = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(String(query[k]))}`).join('&');
  const creq = [method, encodePath(p), canonQuery, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(creq)].join('\n');
  const key = hmac(hmac(hmac(hmac('AWS4' + secret, day), region), service), 'aws4_request');
  return `${scheme}://${host}${encodePath(p)}?${canonQuery}&X-Amz-Signature=${hmac(key, sts).toString('hex')}`;
}

/** S3 settings from the environment (BACKUP_S3_* for backups, MEDIA_S3_* for signage media), or null when not set up. */
export function s3ConfigFromEnv(env = process.env, prefix = 'BACKUP_S3_') {
  const ep = (env[prefix + 'ENDPOINT'] || '').trim();
  const bucket = (env[prefix + 'BUCKET'] || '').trim();
  const id = (env[prefix + 'KEY_ID'] || '').trim();
  const secret = (env[prefix + 'SECRET'] || '').trim();
  if (!ep || !bucket || !id || !secret) return null;
  // only the host: a pasted "…r2.cloudflarestorage.com/bucket-name" or a trailing slash is dropped
  const host = ep.replace(/^https?:\/\//i, '').split('/')[0];
  const region = (env[prefix + 'REGION'] || '').trim()
    || (host.match(/^s3\.([a-z0-9-]+)\.backblazeb2\.com$/i) || [])[1]
    || (host.match(/^s3[.-]([a-z0-9-]+)\.amazonaws\.com$/i) || [])[1]
    || (/\.r2\.cloudflarestorage\.com$/i.test(host) ? 'auto' : 'us-east-1');
  return { scheme: /^http:\/\//i.test(ep) ? 'http' : 'https', host, bucket, id, secret, region };
}

export function s3Client(cfg) {
  const { scheme, host, bucket, id, secret, region } = cfg;
  const lib = scheme === 'http' ? http : https;

  /** One request. body: Buffer or { file, size, hash }. Resolves { status, headers, res } (res = readable body). */
  function raw(method, key, { query = {}, body, hash } = {}) {
    const p = '/' + bucket + (key ? '/' + key : '');
    const payloadHash = hash || sha256hex(Buffer.isBuffer(body) ? body : Buffer.alloc(0));
    const extra = { 'x-amz-content-sha256': payloadHash };
    const size = body ? (Buffer.isBuffer(body) ? body.length : body.size) : 0;
    if (body) { extra['content-type'] = 'application/octet-stream'; extra['content-length'] = String(size); }
    const headers = signV4({ method, host, path: p, query, headers: extra, payloadHash, id, secret, region });
    delete headers.host;
    if (!body && method !== 'GET' && method !== 'HEAD') headers['content-length'] = '0';
    const qs = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(String(query[k]))}`).join('&');
    const [hostname, port] = host.split(':');
    return new Promise((resolve, reject) => {
      const req = lib.request({ method, hostname, port: port || undefined, path: encodePath(p) + (qs ? '?' + qs : ''), headers: { host, ...headers }, timeout: 120000 }, (res) => resolve({ status: res.statusCode, headers: res.headers, res }));
      req.on('timeout', () => req.destroy(new Error('ক্লাউড সার্ভার সাড়া দিচ্ছে না (timeout)')));
      req.on('error', reject);
      if (!body) req.end();
      else if (Buffer.isBuffer(body)) req.end(body);
      else fs.createReadStream(body.file).on('error', reject).pipe(req);
    });
  }
  const text = async (res) => { const c = []; for await (const x of res) c.push(x); return Buffer.concat(c).toString('utf8'); };
  async function call(method, key, o) {
    const r = await raw(method, key, o);
    if (r.status >= 300) {
      const t = await text(r.res).catch(() => '');
      const msg = xmlTag(t, 'Message') || xmlTag(t, 'Code') || t.slice(0, 160) || '';
      const hint = r.status === 403 || r.status === 401 ? ' — Key ID / Secret ঠিক আছে কি না, আর key-টা এই bucket-এ Read and Write অনুমতি পায় কি না দেখুন'
        : r.status === 404 ? ' — bucket-এর নাম বা Endpoint ঠিক আছে কি না দেখুন' : '';
      throw new Error(`ক্লাউড ${method} ${r.status}: ${msg}${hint}`);
    }
    return r;
  }
  return {
    bucket, host,
    async putFile(key, file) {
      const st = await fs.promises.stat(file);
      const h = crypto.createHash('sha256');
      for await (const c of fs.createReadStream(file)) h.update(c);
      const r = await call('PUT', key, { body: { file, size: st.size }, hash: h.digest('hex') });
      r.res.resume();
    },
    async getToFile(key, file) {
      const r = await call('GET', key);
      await pipeline(r.res, fs.createWriteStream(file));
    },
    async del(key) { const r = await call('DELETE', key); r.res.resume(); },
    async list(prefix) {
      const out = [];
      let token = null;
      do {
        const query = { 'list-type': '2', prefix };
        if (token) query['continuation-token'] = token;
        const t = await text((await call('GET', '', { query })).res);
        for (const m of t.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
          out.push({ key: xmlUnescape(xmlTag(m[1], 'Key') || ''), size: Number(xmlTag(m[1], 'Size') || 0), at: Date.parse(xmlTag(m[1], 'LastModified') || '') || null });
        }
        token = xmlTag(t, 'IsTruncated') === 'true' ? xmlUnescape(xmlTag(t, 'NextContinuationToken') || '') : null;
      } while (token);
      return out.sort((a, b) => (a.key < b.key ? -1 : 1));
    },
  };
}
