const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + __dirname + '/catalog.html', { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: __dirname + '/Atithi-TV-Design-Catalog.pdf', printBackground: true, preferCSSPageSize: true }); await b.close(); })();
