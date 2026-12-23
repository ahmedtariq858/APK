// Downloads the text fonts for signage slides into public/tv/fonts/ and writes public/tv/fonts/fonts.css.
// Run once (needs internet): node tools/fetch-fonts.mjs   — all fonts are from Google Fonts, SIL Open Font License.
// Only the Bengali and Latin parts are kept; a TV downloads a font file only when a slide uses that font.
import fs from 'node:fs';
import path from 'node:path';

export const FONTS = [
  // [family, weights]  — Bengali + English
  ['Hind Siliguri', [400, 700]], ['Baloo Da 2', [400, 700]], ['Tiro Bangla', [400]], ['Galada', [400]],
  ['Atma', [400, 700]], ['Mina', [400, 700]], ['Noto Serif Bengali', [400, 700]], ['Anek Bangla', [400, 700]],
  // English only
  ['Poppins', [400, 700]], ['Montserrat', [400, 700]], ['Playfair Display', [400, 700]], ['Bebas Neue', [400]],
  ['Oswald', [400, 700]], ['Lobster', [400]], ['Pacifico', [400]], ['Dancing Script', [400, 700]]
];
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'public', 'tv', 'fonts');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

fs.mkdirSync(OUT, { recursive: true });
let css = '/* Text fonts for signage slides — Google Fonts, SIL Open Font License. Made by tools/fetch-fonts.mjs */\n';
for (const [fam, ws] of FONTS) {
  const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fam)}:wght@${ws.join(';')}&display=swap`;
  const src = await (await fetch(url, { headers: { 'User-Agent': UA } })).text();
  // blocks look like: /* bengali */ @font-face { ... src: url(https://...woff2) format('woff2'); unicode-range: ...; }
  const re = /\/\*\s*([a-z-]+)\s*\*\/\s*@font-face\s*{([^}]*)}/g;
  let m, n = 0;
  while ((m = re.exec(src))) {
    const subset = m[1], body = m[2];
    if (subset !== 'bengali' && subset !== 'latin') continue;
    const w = (/font-weight:\s*(\d+)/.exec(body) || [])[1] || '400';
    const file = `${slug(fam)}-${w}-${subset}.woff2`;
    const furl = (/url\((https:[^)]+)\)/.exec(body) || [])[1];
    const range = (/unicode-range:\s*([^;]+);/.exec(body) || [])[1];
    if (!furl) continue;
    const buf = Buffer.from(await (await fetch(furl)).arrayBuffer());
    fs.writeFileSync(path.join(OUT, file), buf);
    css += `@font-face { font-family: '${fam}'; font-style: normal; font-weight: ${w}; font-display: swap; src: url(${file}) format('woff2');${range ? ` unicode-range: ${range};` : ''} }\n`;
    n++;
  }
  console.log(fam, n, 'files');
}
fs.writeFileSync(path.join(OUT, 'fonts.css'), css);
console.log('ok');
