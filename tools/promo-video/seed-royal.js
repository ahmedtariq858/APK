// Demo data for the royal-design promo: one hotel (Hotel Sea Pearl), royal TV design, the royal promo
// slides, a manager login. Hotel mode only.
// Usage: node seed-royal.js <server-url> <out.json> [en]   (en: English data and an English TV for an English video)
const fs = require('fs');
const path = require('path');
const [B, OUT, LANG] = process.argv.slice(2);
const EN = LANG === 'en';
const SLIDES = path.join(__dirname, '..', '..', 'docs', 'promo-slides');
let cookie = '';
async function call(method, p, body, raw) {
  const r = await fetch(B + p, { method, headers: { 'Content-Type': raw ? raw.type : 'application/json', cookie }, body: raw ? raw.body : body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${p}: ${JSON.stringify(j)}`);
  return j;
}
const up = (f) => call('POST', '/api/upload-media', null, { type: 'image/jpeg', body: fs.readFileSync(path.join(SLIDES, f)) });

(async () => {
  await call('POST', '/api/login', { username: 'admin', password: 'admin123' });
  const hotel = (await call('GET', '/api/hotels')).hotels[0];
  await call('PUT', `/api/hotels/${hotel.id}`, { name: 'Hotel Sea Pearl', plan: 'প্রিমিয়াম · ৬০ টিভি' });
  await call('POST', `/api/hotels/${hotel.id}/enter`);
  const logo = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '..', '..', 'server', 'public', 'site', 'logo.webp')).toString('base64');
  const promos = [];
  for (const [f, tb, xb, te, xe] of [
    ['1-rooftop-dinner.jpg', 'ছাদে বুফে ডিনার', 'রাত ৮টা থেকে · লাইভ মিউজিক', 'Rooftop buffet dinner', 'From 8 pm · live music'],
    ['2-spa.jpg', 'রিল্যাক্সিং স্পা — ২০% ছাড়', '৬০ মিনিট · রিসেপশনে বুক করুন', 'Relaxing spa — 20% off', '60 minutes · book at reception'],
    ['5-breakfast.jpg', 'সকালের বুফে নাস্তা', 'সকাল ৭টা – ১০টা · রেস্টুরেন্ট, ২য় তলা', 'Breakfast buffet', '7–10 am · restaurant'],
    ['3-airport-pickup.jpg', 'এয়ারপোর্ট পিকআপ ও ড্রপ', 'আগে জানালে গাড়ি তৈরি থাকবে', 'Airport pickup & drop', 'Tell us in advance']
  ]) promos.push({ image: (await up(f)).url, title: { bn: EN ? te : tb, en: te }, text: { bn: EN ? xe : xb, en: xe } });
  await call('PUT', '/api/content', { content: {
    hotelName: { bn: 'Hotel Sea Pearl', en: 'Hotel Sea Pearl' }, tagline: { bn: 'কক্সবাজার · বাংলাদেশ', en: "Cox's Bazar · Bangladesh" },
    welcome: { bn: EN ? 'Have a pleasant and memorable stay' : 'আপনার থাকা হোক আনন্দময় ও স্মরণীয়', en: 'Have a pleasant and memorable stay' },
    wifi: { ssid: 'SeaPearl-Guest', password: 'welcome123' }, checkoutTime: '12:00', address: EN ? "Kolatoli Road, Cox's Bazar" : 'কলাতলী রোড, কক্সবাজার',
    ...(EN ? { defaultLang: 'en' } : {}),
    logo, tvTheme: 'royal', promos, promo: { interval: 5, screensaver: 1, home: true }
  } });
  await call('PUT', '/api/tv/settings', { pin: '2580' });
  if (EN) {
    // English everywhere in the admin too: the sample menu's Bangla names and categories become English
    for (const m of (await call('GET', '/api/menu')).items) {
      await call('POST', '/api/menu', { ...m, name_bn: m.name_en || m.name_bn, category: String(m.category).split('/').pop().trim(), available: !!m.available });
    }
  }
  await call('POST', '/api/users', { username: 'seapearl', displayName: 'Manager', role: 'manager', password: 'secret12' });
  fs.writeFileSync(OUT, JSON.stringify({ hotel: { id: hotel.id, code: hotel.code } }, null, 2));
  console.log('seeded', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
