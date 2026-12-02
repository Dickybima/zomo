// usage: node render.js preview | node render.js frames <fps> <seconds>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const mode = process.argv[2];
  const dir = __dirname;
  let html = fs.readFileSync(path.join(dir, 'anim.html'), 'utf8')
    .replaceAll('ZORA', 'file://' + path.resolve(dir, '../../../') + '/brand/partners/zora.png')
    .replaceAll('MONTRA', 'file://' + path.resolve(dir, '../../../') + '/brand/partners/montra.svg')
    .replaceAll('ELYSIUM', 'file://' + path.resolve(dir, '../../../') + '/brand/elysium.png');
  fs.writeFileSync(path.join(dir, 'anim.built.html'), html);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('file://' + path.join(dir, 'anim.built.html'));
  await p.waitForTimeout(800);
  if (mode === 'preview') {
    for (const t of [0.9, 1.65, 2.2, 3.6, 4.5, 5.8, 6.8, 8.3]) {
      await p.evaluate((t) => window.render(t), t);
      await p.screenshot({ path: path.join(dir, `prev-${t}.png`) });
    }
  } else {
    const fps = Number(process.argv[3]), secs = Number(process.argv[4]);
    fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
    const n = Math.round(fps * secs);
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.render(t), i / fps);
      await p.screenshot({ path: path.join(dir, 'frames', `f${String(i).padStart(4, '0')}.png`) });
    }
    console.log('frames', n);
  }
  await b.close();
})();
