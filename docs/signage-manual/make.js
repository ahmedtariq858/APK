// Builds the Bangla and English PDFs: node make.js (Playwright). Pictures: node shots.js … first.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [lang, name] of [['bn', 'Atithi-Signage-Manual-BN.pdf'], ['en', 'Atithi-Signage-Manual-EN.pdf']]) {
    await p.goto('file://' + __dirname + '/manual.html?lang=' + lang, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: __dirname + '/' + name, format: 'A4', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;font-size:8px;color:#8a93a6;padding:0 15mm;display:flex;justify-content:space-between;font-family:Arial"><span>Atithi Signage</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>' });
  }
  await b.close();
  console.log('ok');
})();
