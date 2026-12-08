// Builds sop.html from style.part.html + body.part.html, then the PDF and the flowchart PNG:
//   node make.js   (Playwright)
const fs = require('fs');
const { chromium } = require('playwright');
(async () => {
  const style = fs.readFileSync(__dirname + '/style.part.html', 'utf8');
  const body = fs.readFileSync(__dirname + '/body.part.html', 'utf8');
  const html = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<title>Atithi TV — TV Setup অ্যাপ SOP</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700;800&family=Inter:wght@400;600;700;800&display=swap">
${style}
</head>
<body>
${body}
</body>
</html>
`;
  fs.writeFileSync(__dirname + '/sop.html', html);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 2 });
  await p.goto('file://' + __dirname + '/sop.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: __dirname + '/Atithi-TV-Setup-App-SOP.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true });
  const flow = await p.$('.flow-page');
  await flow.screenshot({ path: __dirname + '/Atithi-TV-Setup-App-Flowchart.png' });
  // overflow check: any page whose content runs past its bottom
  const over = await p.evaluate(() => [...document.querySelectorAll('.page')].map((pg, i) => {
    const foot = pg.querySelector('.foot');
    const limit = foot ? foot.getBoundingClientRect().top : pg.getBoundingClientRect().bottom;
    const last = [...pg.children].filter((c) => !c.classList.contains('foot') && !(c.getAttribute('class') || '').startsWith('glow')).pop();
    return last && last.getBoundingClientRect().bottom > limit + 1 ? i + 1 : 0;
  }).filter(Boolean));
  console.log('pages running past the footer:', over.length ? over.join(', ') : 'none');
  await b.close();
})();
