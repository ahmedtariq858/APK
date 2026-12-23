// A small streaming ZIP writer (entries stored, not compressed: videos and pictures are compressed already).
// Each entry's CRC and size follow it in a data descriptor, so a file is never held in memory whole.
// Up to 4 GB in all (no ZIP64); the caller checks the size first.
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crcUpdate = (c, buf) => { for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return c; };

export function zipWriter(out) {
  const entries = [];
  let offset = 0;
  const write = (buf) => new Promise((resolve, reject) => {
    offset += buf.length;
    if (out.write(buf)) resolve(); else { out.once('drain', resolve); out.once('error', reject); }
  });
  const dosTime = (d) => ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
  const dosDate = (d) => (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
  return {
    /** add one file; `source` is a Buffer or an async iterable of Buffers (a file or HTTP stream) */
    async add(name, source) {
      const nameBuf = Buffer.from(name, 'utf8'), now = new Date(), start = offset;
      const h = Buffer.alloc(30);
      h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0808, 6); // data descriptor + UTF-8 names
      h.writeUInt16LE(0, 8); h.writeUInt16LE(dosTime(now), 10); h.writeUInt16LE(dosDate(now), 12);
      h.writeUInt16LE(nameBuf.length, 26);
      await write(h); await write(nameBuf);
      let crc = 0xffffffff, size = 0;
      const chunks = Buffer.isBuffer(source) ? [source] : source;
      for await (const ch of chunks) { const b = Buffer.isBuffer(ch) ? ch : Buffer.from(ch); crc = crcUpdate(crc, b); size += b.length; await write(b); }
      crc = (crc ^ 0xffffffff) >>> 0;
      const dd = Buffer.alloc(16);
      dd.writeUInt32LE(0x08074b50, 0); dd.writeUInt32LE(crc, 4); dd.writeUInt32LE(size, 8); dd.writeUInt32LE(size, 12);
      await write(dd);
      entries.push({ nameBuf, crc, size, start, time: dosTime(now), date: dosDate(now) });
      if (offset > 0xfffff000) throw new Error('ZIP larger than 4 GB');
    },
    async finish() {
      const cdStart = offset;
      for (const e of entries) {
        const c = Buffer.alloc(46);
        c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0808, 8);
        c.writeUInt16LE(0, 10); c.writeUInt16LE(e.time, 12); c.writeUInt16LE(e.date, 14);
        c.writeUInt32LE(e.crc, 16); c.writeUInt32LE(e.size, 20); c.writeUInt32LE(e.size, 24);
        c.writeUInt16LE(e.nameBuf.length, 28); c.writeUInt32LE(e.start, 42);
        await write(c); await write(e.nameBuf);
      }
      const end = Buffer.alloc(22);
      end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
      end.writeUInt32LE(offset - cdStart, 12); end.writeUInt32LE(cdStart, 16);
      await write(end);
    }
  };
}
