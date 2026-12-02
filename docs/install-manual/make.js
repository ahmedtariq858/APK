// Builds the PDF and a PNG of the flowchart: node make.js (Playwright)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 2 });
  await p.goto('file://' + __dirname + '/manual.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: __dirname + '/Atithi-TV-Installation-Manual.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true });
  const flow = await p.$('.flow-page');
  await flow.screenshot({ path: __dirname + '/Atithi-TV-Install-Flowchart.png' });
  await b.close();
})();
