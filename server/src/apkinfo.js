// Read the package name, versionCode and versionName out of an APK (a zip holding a binary
// AndroidManifest.xml), so nobody has to type them when uploading an update.
import zlib from 'node:zlib';

/** The bytes of one file inside a zip, or null. */
function zipEntry(buf, wanted) {
  // End of central directory: last 22..65557 bytes
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) return null;
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    if (name === wanted) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + csize);
      if (method === 0) return data;
      if (method === 8) return zlib.inflateRawSync(data);
      return null;
    }
    p += 46 + nlen + xlen + clen;
  }
  return null;
}

/** Strings of an AXML string pool chunk at offset o. */
function stringPool(x, o) {
  const count = x.readUInt32LE(o + 8);
  const flags = x.readUInt32LE(o + 16);
  const stringsStart = x.readUInt32LE(o + 20);
  const utf8 = (flags & 0x100) !== 0;
  const out = [];
  for (let i = 0; i < count; i++) {
    let s = o + stringsStart + x.readUInt32LE(o + 28 + i * 4);
    if (utf8) {
      // char length (1-2 bytes), then byte length (1-2 bytes)
      s += (x[s] & 0x80) ? 2 : 1;
      let len = x[s];
      if (len & 0x80) { len = ((len & 0x7f) << 8) | x[s + 1]; s += 2; } else s += 1;
      out.push(x.toString('utf8', s, s + len));
    } else {
      let len = x.readUInt16LE(s);
      if (len & 0x8000) { len = ((len & 0x7fff) << 16) | x.readUInt16LE(s + 2); s += 4; } else s += 2;
      out.push(x.toString('utf16le', s, s + len * 2));
    }
  }
  return out;
}

const RES_VERSION_CODE = 0x0101021b, RES_VERSION_NAME = 0x0101021c;

/** { package, versionCode, versionName } of an APK buffer; throws if it cannot be read. */
export function apkInfo(buf) {
  const x = zipEntry(buf, 'AndroidManifest.xml');
  if (!x || x.readUInt16LE(0) !== 0x0003) throw new Error('AndroidManifest.xml not found');
  let strings = [], resIds = [];
  let o = x.readUInt16LE(2);
  while (o + 8 <= x.length) {
    const type = x.readUInt16LE(o), size = x.readUInt32LE(o + 4);
    if (size < 8) break;
    if (type === 0x0001) strings = stringPool(x, o);
    else if (type === 0x0180) { for (let i = 8; i < size; i += 4) resIds.push(x.readUInt32LE(o + i)); }
    else if (type === 0x0102) {
      const name = strings[x.readUInt32LE(o + 20)];
      if (name === 'manifest') {
        const attrStart = x.readUInt16LE(o + 24), attrSize = x.readUInt16LE(o + 26), attrCount = x.readUInt16LE(o + 28);
        const out = {};
        for (let i = 0; i < attrCount; i++) {
          const a = o + 16 + attrStart + i * attrSize;
          const ni = x.readUInt32LE(a + 4), raw = x.readInt32LE(a + 8), dtype = x[a + 15], data = x.readUInt32LE(a + 16);
          const aname = strings[ni] || '';
          const rid = ni < resIds.length ? resIds[ni] : 0;
          const str = raw >= 0 ? strings[raw] : dtype === 0x03 ? strings[data] : null;
          if (aname === 'package') out.package = str;
          else if (aname === 'versionCode' || rid === RES_VERSION_CODE) out.versionCode = dtype >= 0x10 && dtype <= 0x1f ? data : Number(str);
          else if (aname === 'versionName' || rid === RES_VERSION_NAME) out.versionName = str != null ? str : String(data);
        }
        if (!out.package || !Number.isInteger(out.versionCode)) throw new Error('version not found in the manifest');
        return out;
      }
    }
    o += size;
  }
  throw new Error('manifest element not found');
}
