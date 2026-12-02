// node render.js preview "t1,t2,..." | node render.js frames <fps>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const dir = __dirname, A = path.resolve(dir, '../../..');
  const scenes = JSON.parse(fs.readFileSync(path.join(dir, 'scenes.json'))).map((s) => ({ ...s, src: 'file://' + path.join(dir, s.file) }));
  const html = fs.readFileSync(path.join(dir, 'player.html'), 'utf8')
    .replace('<script>', `<script>window.SCENES=${JSON.stringify(scenes)};</script><script>`)
    .replaceAll('"ORB"', `"file://${A}/brand/orb-1056.png"`).replaceAll('"ZORA"', `"file://${A}/brand/partners/zora.png"`)
    .replaceAll('"MONTRA"', `"file://${A}/brand/partners/montra.svg"`).replaceAll('"ELYSIUM"', `"file://${A}/brand/elysium.png"`);
  fs.writeFileSync(path.join(dir, 'player.built.html'), html);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('file://' + path.join(dir, 'player.built.html'));
  await p.waitForTimeout(1500);
  const total = await p.evaluate(() => window.TOTAL);
  if (process.argv[2] === 'preview') {
    for (const t of process.argv[3].split(',').map(Number)) {
      await p.evaluate((t) => window.render(t), t);
      await p.screenshot({ path: path.join(dir, `pv-${t}.png`) });
    }
    console.log('total', total);
  } else {
    const fps = Number(process.argv[3]);
    fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
    const n = Math.round(total * fps);
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.render(t), i / fps);
      await p.screenshot({ path: path.join(dir, 'frames', `f${String(i).padStart(5, '0')}.png`) });
    }
    console.log('frames', n, 'seconds', total);
  }
  await b.close();
})();
