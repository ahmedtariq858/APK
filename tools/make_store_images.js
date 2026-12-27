// Draws the store icon and feature graphic from store/source. Needs Playwright:  node tools/make_store_images.js
const { chromium } = require('playwright');
const path = require('path');
const root = path.resolve(__dirname, '..', 'store');
(async () => {
  const browser = await chromium.launch();
  for (const [name, width, height] of [['icon', 512, 512], ['feature', 1024, 500]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto('file://' + path.join(root, 'source', name + '.html'));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(root, `${name}-${width}x${height}.png`) });
  }
  await browser.close();
})();
