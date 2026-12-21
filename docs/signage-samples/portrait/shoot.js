// Exports each sample slide in slides.html as a JPG: node shoot.js (Playwright)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 2000 } });
  await p.goto('file://' + __dirname + '/slides.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  for (const el of await p.$$('.s')) {
    const id = await el.getAttribute('id');
    await el.screenshot({ path: `${__dirname}/${id}.jpg`, type: 'jpeg', quality: 88 });
  }
  await b.close();
  console.log('ok');
})();
