// Fills a fresh server with believable demo data for the promo video.
// Usage: node seed.js <server-url> <dir with slide JPGs> <demo.mp4> <out.json>
const fs = require('fs');
const path = require('path');
const [B, SLIDES, DEMO, OUT] = process.argv.slice(2);
let cookie = '';
async function call(method, p, body, raw) {
  const r = await fetch(B + p, { method, headers: { 'Content-Type': raw ? raw.type : 'application/json', cookie }, body: raw ? raw.body : body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${p}: ${JSON.stringify(j)}`);
  return j;
}
const up = (file, type) => call('POST', '/api/upload-media', null, { type, body: fs.readFileSync(file) });
const slide = (n) => up(path.join(SLIDES, n), 'image/jpeg');

(async () => {
  await call('POST', '/api/login', { username: 'admin', password: 'admin123' });
  const hotels = (await call('GET', '/api/hotels')).hotels;
  const hotel = hotels[0];
  await call('PUT', `/api/hotels/${hotel.id}`, { name: 'অতিথি গ্র্যান্ড হোটেল', plan: 'প্রিমিয়াম · ৪০ টিভি', fee: 6000, paidUntil: new Date(Date.now() + 64 * 864e5).toISOString().slice(0, 10) });
  await call('POST', `/api/hotels/${hotel.id}/enter`);
  const promos = [];
  for (const [f, t] of [['01-buffet-dinner.jpg'], ['02-spa-offer.jpg'], ['05-rooftop-pool.jpg'], ['07-event-hall.jpg']]) promos.push({ image: (await slide(f)).url, title: { bn: '', en: '' }, text: { bn: '', en: '' } });
  await call('PUT', '/api/content', { content: {
    hotelName: { bn: 'অতিথি গ্র্যান্ড হোটেল', en: 'Atithi Grand Hotel' },
    welcome: { bn: 'আপনার থাকা আনন্দময় হোক', en: 'We hope you enjoy your stay' },
    wifi: { ssid: 'AtithiGrand-Guest', password: 'welcome2026' }, receptionPhone: '9', checkoutTime: '12:00',
    address: 'কলাতলী রোড, কক্সবাজার', promos, promo: { interval: 5, screensaver: 1, home: true }
  } });
  await call('PUT', '/api/tv/settings', { pin: '2580' });
  // A few more customers so the super-admin list looks like a real business
  const more = [
    { name: 'সী ব্রীজ রিসোর্ট', rooms: '101-120, 201-220', plan: 'স্ট্যান্ডার্ড · ৪০ টিভি', fee: 5000, trialDays: 25, managerUsername: 'seabreeze', managerPassword: 'secret12' },
    { name: 'গ্রিন ভ্যালি ইন', rooms: '101-112', plan: 'বেসিক · ১২ টিভি', fee: 2500, trialDays: 5, managerUsername: 'greenvalley', managerPassword: 'secret12' }
  ];
  for (const m of more) {
    const h = (await call('POST', '/api/hotels', m)).hotel;
    await call('POST', `/api/hotels/${h.id}/payments`, { amount: m.fee * 3, months: 3, note: 'বিকাশ TX8K2L' });
  }
  // Digital signage: a café's menu board
  const sg = (await call('POST', '/api/hotels', { name: 'ক্যাফে বিস্ট্রো, ধানমন্ডি', kind: 'signage', rooms: '1-3', plan: 'সাইনেজ · ৩ স্ক্রিন', fee: 1500, trialDays: 30 })).hotel;
  await call('POST', `/api/hotels/${sg.id}/enter`);
  const items = [];
  for (const f of ['06-coffee-happy-hour.jpg', '03-breakfast-in-room.jpg', '01-buffet-dinner.jpg']) items.push({ type: 'image', url: (await slide(f)).url, duration: 4 });
  await call('PUT', '/api/content', { content: { hotelName: { bn: 'ক্যাফে বিস্ট্রো', en: 'Café Bistro' },
    signage: { playlists: [{ id: 'p1', name: 'সারাদিন', items }], rules: [], defaultPlaylist: 'p1', clock: true, sound: false, fit: 'cover' } } });
  await call('POST', '/api/notices', { targetType: 'all', style: 'ticker', textBn: 'আজ বিকেল ৪টা–৬টা সব কফিতে ১+১ ফ্রি  ✦  হোম ডেলিভারি: ০১৭০০-০০০০০০' });
  // Showroom: demo TVs with prices
  const sr = (await call('POST', '/api/hotels', { name: 'Rangs শোরুম, গুলশান', kind: 'showroom', rooms: '1-6', plan: 'শোরুম · ৬ টিভি', fee: 3000, trialDays: 30 })).hotel;
  await call('POST', `/api/hotels/${sr.id}/enter`);
  const vid = await up(DEMO, 'video/mp4');
  await call('PUT', '/api/content', { content: { hotelName: { bn: 'Rangs শোরুম, গুলশান', en: 'Rangs Showroom, Gulshan' },
    showroom: { playlist: [{ type: 'video', url: vid.url }], idleMinutes: 3, sound: false, ticker: 'শীতের অফার — সব স্মার্ট টিভিতে ১৫% পর্যন্ত ছাড়  ✦  ০% কিস্তি ১২ মাস',
      screens: { 1: { model: 'Rangs 65" QLED Google TV', size: '৬৫ ইঞ্চি · 4K QLED', price: 149990, offerPrice: 127490, emi: 'মাসে ৳১০,৬২৪ × ১২', offer: 'ফ্রি ওয়াল মাউন্ট + ইনস্টলেশন', features: 'Google TV, Dolby Vision, HDR10+, 120Hz' } } } } });
  await call('POST', '/api/hotels/leave');
  fs.writeFileSync(OUT, JSON.stringify({ hotel: { id: hotel.id, code: hotel.code }, signage: { id: sg.id, code: sg.code }, showroom: { id: sr.id, code: sr.code } }, null, 2));
  console.log('seeded', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
