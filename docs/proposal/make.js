const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + __dirname + '/proposal.html', { waitUntil: 'networkidle' });
  await p.pdf({ path: __dirname + '/Atithi-TV-Proposal-Bangla.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
