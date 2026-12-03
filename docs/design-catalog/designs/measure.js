const { chromium } = require('playwright');
const D = __dirname;
const list = [
  ['z-current', 'http://localhost:8099/tv/?brand=atithi&hotel=SEAPRL&room=101', '.qrcard', '#promo'],
  ['a-golden', 0, '.qc', '.promo'], ['b-aurora', 0, '.qrbox', '.slide'], ['c-heritage', 0, '.qr', '.offer'], ['d-ocean', 0, '.qc', '.card'],
  ['e-sand', 0, '.qc', '.slide'], ['f-neon', 0, '.qc', '.slide'], ['g-cinema', 0, '.qc', '.feat'], ['h-garden', 0, '.qc', '.slide'], ['i-business', 0, '.qc', '.slide']
];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const out = {};
  for (const [name, url, qr, slide] of list) {
    await p.goto(url || 'file://' + D + '/' + name + '.html', { waitUntil: 'networkidle' }); await p.waitForTimeout(url ? 3000 : 400);
    out[name] = await p.evaluate(([qr, slide]) => {
      const r = (s) => Array.from(document.querySelectorAll(s)).map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); });
      return { qr: r(qr), slide: r(slide) };
    }, [qr, slide]);
  }
  require('fs').writeFileSync(D + '/zones.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out)); await b.close();
})();
