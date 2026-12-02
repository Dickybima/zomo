// Captures each step of the real launch flow (demo profile, mock wallet, nothing uploaded or sent)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const SITE = 'http://localhost:8765';
const HASH = '0x' + '11'.repeat(32);
const ADDR = '0xe2e105d3f7209a9da11f83ccf3e7398a753823f1';
const FACTORY = '0x38d3ef3a06d18fa3286fb5deafe611be725fcd15';
const LOG = JSON.parse(fs.readFileSync(path.join(DIR, 'fakelog.json')));
const AVATAR = fs.readFileSync(path.join(DIR, 'avatar.png'));
const scenes = [];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(({ ADDR, HASH }) => {
    try { localStorage.clear(); } catch (_) {}
    let chain = '0x1', authed = false;
    const icon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#f6851b"/><path d="M8 10l8 5 8-5-2 10-6 3-6-3z" fill="#fff" opacity=".95"/></svg>');
    const provider = {
      on() {}, removeListener() {},
      async request({ method, params }) {
        if (method === 'eth_requestAccounts') { authed = true; return [ADDR]; }
        if (method === 'eth_accounts') return authed ? [ADDR] : [];
        if (method === 'eth_chainId') return chain;
        if (method === 'wallet_switchEthereumChain') { const e = new Error('Unrecognized chain'); e.code = 4902; throw e; }
        if (method === 'wallet_addEthereumChain') { chain = params[0].chainId; return null; }
        if (method === 'eth_sendTransaction') { await new Promise((r) => setTimeout(r, 2500)); return HASH; }
        const r = await fetch('https://rpc.montramarkets.xyz', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }).then((r) => r.json());
        if (r.error) throw Object.assign(new Error(r.error.message), r.error);
        return r.result;
      },
    };
    const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: Object.freeze({ info: { uuid: 'demo-mm', name: 'MetaMask', icon, rdns: 'io.metamask' }, provider }) }));
    window.addEventListener('eip6963:requestProvider', announce); announce();
  }, { ADDR, HASH });

  // demo Zora profile "@yourname"
  await ctx.route('**/profile?identifier=yourname*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ profile: {
    handle: 'yourname', displayName: 'Your Name', bio: 'Artist & builder on Zora. Collect my work, hold my token.',
    avatar: { medium: 'https://media.zora.co/yourname/avatar.png', small: 'https://media.zora.co/yourname/avatar.png' }, website: 'yourname.xyz',
    socialAccounts: { twitter: { username: 'yourname', followerCount: 48200 }, farcaster: { username: 'yourname', followerCount: 12900 } },
    publicWallet: { walletAddress: ADDR } } }) }));
  await ctx.route('https://media.zora.co/yourname/avatar.png', (r) => r.fulfill({ contentType: 'image/png', body: AVATAR }));
  // never upload to Montra in the demo
  await ctx.route('**/api/metadata/image', async (r) => { await new Promise((x) => setTimeout(x, 900)); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ uri: 'ipfs://demo-image' }) }); });
  await ctx.route('**/api/metadata', async (r) => { await new Promise((x) => setTimeout(x, 900)); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ uri: 'ipfs://demo-metadata' }) }); });
  // fake receipt for the demo transaction only
  await ctx.route('https://rpc.montramarkets.xyz/**', async (r) => {
    const body = r.request().postData() || '';
    if (body.includes('eth_getTransactionReceipt') && body.includes(HASH)) {
      await new Promise((x) => setTimeout(x, 3500));
      const id = JSON.parse(body).id;
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ jsonrpc: '2.0', id, result: {
        blockHash: '0x' + '22'.repeat(32), blockNumber: '0x1', contractAddress: null, cumulativeGasUsed: '0x5208', effectiveGasPrice: '0x1',
        from: ADDR, gasUsed: '0x5208', logs: [LOG], logsBloom: '0x' + '00'.repeat(256), status: '0x1', to: FACTORY,
        transactionHash: HASH, transactionIndex: '0x0', type: '0x2' } }) });
    }
    if (body.includes('eth_getTransactionByHash') && body.includes(HASH)) {
      const id = JSON.parse(body).id;
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ jsonrpc: '2.0', id, result: {
        blockHash: '0x' + '22'.repeat(32), blockNumber: '0x1', from: ADDR, gas: '0x7a120', gasPrice: '0x1', maxFeePerGas: '0x2', maxPriorityFeePerGas: '0x0',
        hash: HASH, input: '0x', nonce: '0x0', to: FACTORY, transactionIndex: '0x0', value: '0x0', type: '0x2', chainId: '0x1863d', v: '0x0', r: '0x1', s: '0x1', accessList: [] } }) });
    }
    r.continue();
  });

  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  let n = 0;
  async function shot(name, focusSel, clickSel, opts = {}) {
    if (opts.scrollTo) { await p.locator(opts.scrollTo).first().evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); }
    const rect = async (sel) => sel ? await p.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }) : null;
    const focus = await rect(focusSel), click = await rect(clickSel);
    const file = `s${String(++n).padStart(2, '0')}-${name}.png`;
    await p.screenshot({ path: path.join(DIR, file) });
    scenes.push({ file, name, focus, click });
    console.log('shot', file);
  }

  // 1 home
  await p.goto(SITE + '/'); await p.waitForTimeout(3500);
  await shot('home', '.hero-cta', '.hero-cta .btn.glow');
  // 2 launch page, type handle
  await p.goto(SITE + '/launch.html'); await p.waitForFunction(() => (document.getElementById('launch-fee') || {}).textContent !== '—', null, { timeout: 90000 });
  await p.fill('input[name=handle]', 'yourname');
  await shot('handle', '.col-l .panel', '#detect');
  // 3 detect
  await p.click('#detect'); await p.waitForSelector('#det:not([hidden]) .badge'); await p.waitForTimeout(1200);
  await shot('detected', '.col-l .panel', null);
  // 4 identity
  await shot('identity', '.col-r .panel >> nth=0', null, { scrollTo: '.col-r .panel >> nth=0' });
  // 5 market: HYPE + 1B
  await p.locator('.col-r .panel').nth(1).evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.click('#pairs .opt[data-v=HYPE]'); await p.waitForTimeout(500);
  await shot('market', '.col-r .panel >> nth=1', '#pairs .opt[data-v=HYPE]');
  // 6 fees: holders + 3%
  await p.locator('.col-r .panel').nth(2).evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.click('#fees button[data-v="3"]'); await p.waitForTimeout(500);
  await shot('fees', '.col-r .panel >> nth=2', '#fees button[data-v="3"]');
  // 7 anti-snipe on, 30s
  await p.locator('.col-r .panel').nth(3).evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.click('#snipe button[data-v=on]'); await p.waitForTimeout(300);
  await p.click('#snipe-pills button[data-v="30"]'); await p.waitForTimeout(500);
  await shot('snipe', '.col-r .panel >> nth=3', '#snipe-pills button[data-v="30"]');
  // 8 first buy 0.5 HYPE
  await p.locator('.col-r .panel').nth(4).evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.click('#buy-pills button[data-v="0.5"]'); await p.waitForTimeout(500);
  await shot('devbuy', '.col-r .panel >> nth=4', '#buy-pills button[data-v="0.5"]');
  // 9 agree + launch
  await p.locator('.col-r .panel').nth(5).evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.check('input[name=agree]'); await p.waitForTimeout(300);
  await shot('launch', '.col-r .panel >> nth=5', '#launch-btn');
  // 10 wallet picker
  await p.click('#launch-btn'); await p.waitForSelector('.wl-opt[data-wl="6963:io.metamask"]'); await p.waitForTimeout(600);
  await shot('wallet', '.wl-box', '.wl-opt[data-wl="6963:io.metamask"]');
  // 11 signing
  await p.click('.wl-opt[data-wl="6963:io.metamask"]');
  await p.waitForSelector('#m-steps li[data-k=sign].active', { timeout: 90000 }); await p.waitForTimeout(400);
  await shot('signing', '.launch-box', null);
  // 12 confirming
  await p.waitForSelector('#m-steps li[data-k=confirm].active', { timeout: 30000 }); await p.waitForTimeout(600);
  await shot('confirming', '.launch-box', null);
  // 13 live
  try { await p.waitForSelector('#m-actions a', { timeout: 30000 }); } catch (e) { console.log('MODAL:', (await p.locator('.launch-box').innerText()).replace(/\n/g, ' | ')); throw e; } await p.waitForTimeout(800);
  await shot('live', '.launch-box', '#m-actions a');

  fs.writeFileSync(path.join(DIR, 'scenes.json'), JSON.stringify(scenes, null, 1));
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
