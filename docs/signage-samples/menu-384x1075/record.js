// Renders video.html?v=1..4 frame by frame (25 fps, 30 s) and encodes MP4s with ffmpeg: node record.js
// H.264 needs an even height, so the 384×1075 picture is padded by one black line at the bottom (384×1076).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const NAMES = { 1: 'video-1-todays-special', 2: 'video-2-coffee', 3: 'video-3-burger', 4: 'video-4-pizza' };
const FPS = 25, SEC = 30;
(async () => {
  const b = await chromium.launch();
  for (const v of Object.keys(NAMES)) {
    const p = await b.newPage({ viewport: { width: 384, height: 1075 }, deviceScaleFactor: 1 });
    await p.goto('file://' + path.join(__dirname, 'video.html') + '?v=' + v);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    const out = path.join(__dirname, NAMES[v] + '.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-vf', 'pad=384:1076:0:0:black', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-r', String(FPS), out]);
    ff.stderr.on('data', (d) => process.stderr.write(d));
    const done = new Promise((r) => ff.on('close', r));
    for (let f = 0; f < FPS * SEC; f++) {
      await p.evaluate((s) => window.at(s), f / FPS);
      const buf = await p.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await done;
    console.log(NAMES[v] + '.mp4');
    await p.close();
  }
  await b.close();
})();
