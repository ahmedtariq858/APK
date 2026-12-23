// Exports every 384×1075 board in boards.html as a JPG (node shoot.js), and checks nothing spills out.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(__dirname, 'boards.html'));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  const ids = await p.$$eval('.s', (els) => els.map((e) => e.id));
  for (const id of ids) {
    const over = await p.$eval(`[id="${id}"]`, (s) => { const b = s.querySelector('.body'); return b.scrollHeight > b.clientHeight + 2 ? b.scrollHeight - b.clientHeight : 0; });
    await p.locator(`[id="${id}"]`).screenshot({ path: path.join(__dirname, id + '.jpg'), type: 'jpeg', quality: 92 });
    console.log(id, over ? 'OVERFLOW ' + over + 'px' : 'ok');
  }
  await b.close();
})();
