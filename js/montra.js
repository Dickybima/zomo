// Direct launch on Montra Markets (Elysium) from the user's own wallet.
// Follows https://montramarkets.xyz/docs/build#launch-a-token
import {
  createPublicClient, createWalletClient, custom, http, defineChain,
  parseUnits, toHex, stringToHex, zeroHash, zeroAddress, parseEventLogs, getAddress, isAddress,
} from "./vendor/viem.js"; // viem 2.21.55, bundled (MIT)

const cfg = window.ZOMO_CONFIG;
const HOLDERS = "0x0000000000000000000000000000000000000001";

export const elysium = defineChain({
  id: cfg.MONTRA_CHAIN_ID,
  name: "Elysium",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: [cfg.MONTRA_RPC] } },
  blockExplorers: { default: { name: "Montra", url: "https://montramarkets.xyz" } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
});

const publicClient = createPublicClient({
  chain: elysium,
  transport: http(cfg.MONTRA_RPC, { retryCount: 4, retryDelay: 1_500 }),
  pollingInterval: 2_000,
});

const registryAbi = [{ type: "function", name: "get", stateMutability: "view", inputs: [{ name: "key", type: "bytes32" }], outputs: [{ type: "address" }] }];
const erc20Abi = [
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] },
];

let factoryAbi = null;
let factory = null;
let quotes = [];   // from /api/config
let rows = [];     // enabled factory rows
let launchFee = 0n;
let launchEnabled = true;

// ---------- loading ----------
async function getJson(url, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
      if (i >= tries - 1 || (r.status < 500 && r.status !== 429)) throw new Error(`${url} answered ${r.status}`);
    } catch (e) { if (i >= tries - 1) throw e; }
    await new Promise((res) => setTimeout(res, 1_000 * (i + 1)));
  }
}

async function load() {
  const [abi, apiCfg, fac] = await Promise.all([
    getJson("assets/abi/LaunchFactory.json"),
    getJson(cfg.MONTRA_API + "/api/config"),
    // the registry is the one hard-coded address; everything else is read from it
    publicClient.readContract({ address: cfg.MONTRA_REGISTRY, abi: registryAbi, functionName: "get", args: [stringToHex("factory", { size: 32 })] }),
  ]);
  factoryAbi = abi;
  factory = getAddress(fac);
  quotes = (apiCfg.quotes || []).filter((q) => q.enabled).map((q) => ({
    address: getAddress(q.address), symbol: q.symbol, label: q.symbol.replace(/^xyz:/, ""),
    decimals: q.decimals, native: !!q.native, usd: q.usd,
  }));

  const count = Number(await publicClient.readContract({ address: factory, abi, functionName: "configCount" }));
  rows = await readRows(abi, count);
  if (!quotes.length || !rows.length) throw new Error("Montra's launch menu is unavailable right now.");
  [launchFee, launchEnabled] = await Promise.all([
    publicClient.readContract({ address: factory, abi, functionName: "launchFee" }),
    publicClient.readContract({ address: factory, abi, functionName: "launchEnabled" }),
  ]);
  return api;
}

// The factory's menu: every row, read through Multicall3 in chunks and cached for a while.
// (A launch is simulated before it is signed, so a row switched off since is still caught.)
const ROWS_TTL = 30 * 60 * 1000;
async function readRows(abi, count) {
  const key = `zomo:montraRows:${factory}`;
  try {
    const c = JSON.parse(localStorage.getItem(key) || "null");
    if (c && c.count === count && Date.now() - c.at < ROWS_TTL) return c.rows;
  } catch {}
  const chunks = [];
  for (let start = 0; start < count; start += 100) chunks.push(Array.from({ length: Math.min(100, count - start) }, (_, i) => start + i));
  const results = await Promise.all(chunks.map((ids) => publicClient.multicall({
    allowFailure: false, batchSize: 8_192,
    contracts: ids.map((i) => ({ address: factory, abi, functionName: "getConfig", args: [BigInt(i)] })),
  })));
  const out = [];
  results.forEach((res, c) => res.forEach((r, i) => {
    if (r.enabled) out.push({
      id: chunks[c][i], quote: r.quote, totalFeePips: r.totalFeePips,
      earlyBuyFeeStartPips: r.earlyBuyFeeStartPips, earlyBuyFeeWindow: r.earlyBuyFeeWindow,
    });
  }));
  try { localStorage.setItem(key, JSON.stringify({ count, at: Date.now(), rows: out })); } catch {}
  return out;
}

// ---------- menu helpers ----------
function quoteBySymbol(sym) { return quotes.find((q) => q.label === sym || q.symbol === sym); }
function rowsFor(sym) {
  const q = quoteBySymbol(sym);
  return q ? rows.filter((r) => getAddress(r.quote) === q.address) : [];
}
function feesFor(sym) { return [...new Set(rowsFor(sym).map((r) => r.totalFeePips / 10_000))].sort((a, b) => a - b); }
function snipeWindowsFor(sym, feePct) {
  return [...new Set(rowsFor(sym).filter((r) => r.totalFeePips === feePct * 10_000 && r.earlyBuyFeeStartPips > 0).map((r) => r.earlyBuyFeeWindow))].sort((a, b) => a - b);
}
function pickRow(sym, feePct, windowSec) {
  const m = rowsFor(sym).filter((r) => r.totalFeePips === Math.round(feePct * 10_000) &&
    (windowSec ? r.earlyBuyFeeStartPips > 0 && r.earlyBuyFeeWindow === windowSec : r.earlyBuyFeeStartPips === 0));
  return m.sort((a, b) => b.id - a.id)[0] || null; // newest matching row
}

// ---------- wallet ----------
let provider = null, account = null, walletClient = null;
const discovered = [];
window.addEventListener("eip6963:announceProvider", (e) => {
  if (!discovered.some((d) => d.info.uuid === e.detail.info.uuid)) discovered.push(e.detail);
});
window.dispatchEvent(new Event("eip6963:requestProvider"));

function wallets() {
  const list = discovered.map((d) => ({ name: d.info.name, icon: d.info.icon, provider: d.provider }));
  if (!list.length && window.ethereum) list.push({ name: "Browser wallet", icon: "", provider: window.ethereum });
  return list;
}

async function ensureChain(p) {
  const hexId = toHex(elysium.id);
  const current = await p.request({ method: "eth_chainId" });
  if (current === hexId) return;
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexId }] });
  } catch (e) {
    if (e.code !== 4902 && !/unrecognized|not added|unknown chain/i.test(e.message || "")) throw e;
    await p.request({
      method: "wallet_addEthereumChain",
      params: [{ chainId: hexId, chainName: "Elysium", nativeCurrency: elysium.nativeCurrency, rpcUrls: [cfg.MONTRA_RPC], blockExplorerUrls: ["https://montramarkets.xyz"] }],
    });
  }
}

async function connect(p) {
  provider = p || (wallets()[0] && wallets()[0].provider);
  if (!provider) throw Object.assign(new Error("No wallet found. Install MetaMask or Rabby, then reload."), { code: "no-wallet" });
  const [addr] = await provider.request({ method: "eth_requestAccounts" });
  account = getAddress(addr);
  await ensureChain(provider);
  walletClient = createWalletClient({ account, chain: elysium, transport: custom(provider) });
  if (provider.on && !provider.__montra) provider.__montra = true, provider.on("accountsChanged", (a) => { account = a[0] ? getAddress(a[0]) : null; window.dispatchEvent(new CustomEvent("montra:account", { detail: account })); });
  return account;
}

// Montra's RPC answers a call to 0x…6d6f6e747261 ("montra") with its name; other RPCs answer nothing.
async function walletUsesMontraRpc() {
  try {
    const r = await provider.request({ method: "eth_call", params: [{ to: "0x00000000000000000000000000006d6f6e747261", data: "0x" }, "latest"] });
    return !!r && r !== "0x";
  } catch { return false; }
}

async function balance(addr) { return publicClient.getBalance({ address: addr || account }); }

// ---------- uploads ----------
async function toUploadable(blob) {
  const ok = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  if (ok.includes(blob.type) && blob.size <= 2_000_000) return blob;
  // re-encode anything else (or anything too big) as a 512px WebP
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob(res, "image/webp", 0.9));
}

async function posted(r) {
  let body = {};
  try { body = await r.json(); } catch {}
  if (!r.ok) throw new Error(body.error || r.statusText || "Upload failed");
  return body;
}

// Montra's upload routes accept browsers only from its own site (CORS), so on our domain the
// uploads go through our relay (/api/montra/*, Vercel Edge Functions). Without a relay
// (local preview, or another host), fall back to Montra directly.
async function postUploadOnce(path, init) {
  const relay = cfg.UPLOAD_RELAY;
  if (relay) {
    try {
      const r = await fetch(relay + path, init);
      if (![404, 405, 501].includes(r.status)) return posted(r); // no relay on this host
    } catch (_) { /* relay unreachable: try Montra directly */ }
  }
  return posted(await fetch(cfg.MONTRA_API + "/api/metadata" + (path === "/image" ? "/image" : ""), init));
}

// Montra answers "busy" / 429 when its upload route is rate-limited: wait and retry a few times
async function postUpload(path, init) {
  const waits = [2500, 6000, 12000];
  for (let i = 0; ; i++) {
    try { return await postUploadOnce(path, init); }
    catch (e) {
      const busy = /busy|rate|limit|too many|try again/i.test(e.message || "");
      if (!busy || i >= waits.length) {
        if (busy) throw new Error("Montra's upload service is busy right now. Wait a minute and press Try again.");
        throw e;
      }
      await new Promise((r) => setTimeout(r, waits[i]));
    }
  }
}

async function uploadImage(blob) {
  const b = await toUploadable(blob);
  return postUpload("/image", { method: "POST", headers: { "content-type": b.type }, body: b });
}

async function uploadMetadata(doc) {
  return postUpload("/metadata", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(doc) });
}

// ---------- builder attribution (ERC-8021) ----------
function builderSuffix() {
  const code = (cfg.BUILDER_CODE || "").trim();
  if (!code) return undefined;
  if (!/^[a-z0-9][a-z0-9-]{2,31}$/.test(code)) { console.warn("BUILDER_CODE ignored: invalid format"); return undefined; }
  const hex = stringToHex(code).slice(2);
  return "0x" + hex + code.length.toString(16).padStart(2, "0") + "00" + "80218021802180218021802180218021";
}

// ---------- errors ----------
const FRIENDLY = {
  LaunchesPaused: "Launches are paused on Montra right now.",
  ConfigDisabled: "This pair / fee / anti-snipe combination is switched off on Montra. Pick another.",
  InvalidConfigId: "This pair / fee / anti-snipe combination doesn't exist on Montra.",
  QuoteNotEnabled: "This pair is not enabled on Montra right now.",
  IncorrectValue: "The HYPE amount sent didn't match the launch fee plus first buy.",
  FirstBuySlippage: "The first buy moved too far from its estimate.",
  SupplyOutOfRange: "Supply must be between one billion and one quadrillion.",
  SupplyNotWholeCoins: "Supply must be a whole number of tokens.",
  InvalidFeeRoute: "The fee route is not valid (split needs 2–4 recipients summing to 100%).",
  InvalidFeeRecipient: "One of the fee recipients is not allowed.",
};
function explain(e) {
  if (e && (e.code === 4001 || /user rejected|denied/i.test(e.message || ""))) return "You rejected the request in your wallet.";
  let x = e;
  while (x) {
    const name = x.data && x.data.errorName;
    if (name) return FRIENDLY[name] || `Montra refused the launch (${name}).`;
    if (x.data && x.data.montra) return `Montra RPC: ${x.data.montra}${x.data.retryAfter ? ` (retry in ${x.data.retryAfter}s)` : ""}.`;
    x = x.cause;
  }
  return (e && (e.shortMessage || e.message)) || "Something went wrong.";
}

// ---------- launch ----------
/**
 * opts: { name, symbol, description, imageBlob, links:{website,twitter,telegram,discord},
 *         pair, feePct, snipeWindow (sec or 0), supply (whole tokens, BigInt|string),
 *         route: "holders"|"creator"|"split", feeWallet, split:[{to,pct}], firstBuy (string) }
 * onStep(stepKey, state, info)
 */
async function launch(opts, onStep = () => {}) {
  const step = async (key, fn) => { onStep(key, "active"); try { const r = await fn(); onStep(key, "done"); return r; } catch (e) { onStep(key, "error", explain(e)); throw e; } };

  if (!launchEnabled) throw new Error(FRIENDLY.LaunchesPaused);
  const quote = quoteBySymbol(opts.pair);
  if (!quote) throw new Error(`Pair ${opts.pair} is not available on Montra.`);
  const row = pickRow(opts.pair, opts.feePct, opts.snipeWindow || 0);
  if (!row) throw new Error(FRIENDLY.ConfigDisabled);

  await step("wallet", async () => {
    if (!account) await connect();
    else await ensureChain(provider);
  });

  const firstBuyAmount = opts.firstBuy && Number(opts.firstBuy) > 0 ? parseUnits(String(opts.firstBuy), quote.decimals) : 0n;
  const value = quote.native ? launchFee + firstBuyAmount : launchFee;

  await step("funds", async () => {
    const bal = await balance();
    const gasReserve = 2_000_000_000_000_000n; // 0.002 HYPE for gas
    if (bal < value + gasReserve) {
      const err = new Error(`Your wallet needs HYPE on Elysium for gas${quote.native && firstBuyAmount ? " and the first buy" : ""}. Bridge some at montramarkets.xyz/bridge.`);
      err.code = "funds"; throw err;
    }
    if (!quote.native && firstBuyAmount) {
      const tb = await publicClient.readContract({ address: quote.address, abi: erc20Abi, functionName: "balanceOf", args: [account] });
      if (tb < firstBuyAmount) { const err = new Error(`Not enough ${quote.label} on Elysium for the first buy.`); err.code = "funds"; throw err; }
    }
  });

  const image = await step("image", () => (opts.imageUri ? Promise.resolve({ uri: opts.imageUri }) : uploadImage(opts.imageBlob)));
  const links = opts.links || {};
  const meta = await step("metadata", () => uploadMetadata({
    name: opts.name, symbol: opts.symbol, description: opts.description || "", image: image.uri,
    ...(links.website ? { website: links.website } : {}), ...(links.twitter ? { twitter: links.twitter } : {}),
    ...(links.telegram ? { telegram: links.telegram } : {}), ...(links.discord ? { discord: links.discord } : {}),
  }));

  // fee route: none = msg.sender; one address with 10,000; or a 2–4 way split summing to 10,000
  let feeRecipients = [], feeShares = [];
  if (opts.route === "holders") { feeRecipients = [HOLDERS]; feeShares = [10_000]; }
  else if (opts.route === "creator" && opts.feeWallet && getAddress(opts.feeWallet) !== account) { feeRecipients = [getAddress(opts.feeWallet)]; feeShares = [10_000]; }
  else if (opts.route === "split") {
    feeRecipients = opts.split.map((s) => (s.to.toLowerCase() === "holders" ? HOLDERS : getAddress(s.to)));
    feeShares = opts.split.map((s) => Math.round(s.pct * 100));
    const diff = 10_000 - feeShares.reduce((a, b) => a + b, 0);
    feeShares[feeShares.length - 1] += diff; // absorb rounding
  }

  const params = {
    name: opts.name, symbol: opts.symbol, metadataURI: meta.uri,
    profile: { logo: image.uri, description: opts.description || "", socials: {
      telegram: links.telegram || "", twitter: links.twitter || "", discord: links.discord || "", website: links.website || "", extra: "",
    } },
    configId: BigInt(row.id),
    supply: BigInt(opts.supply) * 10n ** 18n,
    salt: toHex(crypto.getRandomValues(new Uint8Array(32))),
    feeRecipients, feeShares,
    firstBuyAmount, firstBuyMinOut: 0n, // lands inside the launch transaction itself, before anyone can trade
    permit: { deadline: 0n, v: 0, r: zeroHash, s: zeroHash },
  };

  if (!quote.native && firstBuyAmount) {
    await step("approve", async () => {
      const allowance = await publicClient.readContract({ address: quote.address, abi: erc20Abi, functionName: "allowance", args: [account, factory] });
      if (allowance >= firstBuyAmount) return;
      const h = await walletClient.writeContract({ address: quote.address, abi: erc20Abi, functionName: "approve", args: [factory, firstBuyAmount] });
      await publicClient.waitForTransactionReceipt({ hash: h, timeout: 240_000 });
    });
  } else onStep("approve", "skip");

  const dataSuffix = builderSuffix();
  const hash = await step("sign", async () => {
    const { request } = await publicClient.simulateContract({ address: factory, abi: factoryAbi, functionName: "launch", args: [params], account, value, ...(dataSuffix ? { dataSuffix } : {}) });
    return walletClient.writeContract(request);
  });

  const receipt = await step("confirm", () => publicClient.waitForTransactionReceipt({ hash, timeout: 300_000 }));
  if (receipt.status !== "success") throw new Error("The launch transaction reverted on Elysium.");
  const [ev] = parseEventLogs({ abi: factoryAbi, eventName: "TokenLaunched", logs: receipt.logs });
  const token = ev ? ev.args.token : null;
  return { hash, token, url: token ? `https://montramarkets.xyz/token/${token.toLowerCase()}` : null, row: row.id };
}

const api = {
  load, connect, wallets, launch, explain, balance, walletUsesMontraRpc,
  feesFor, snipeWindowsFor, pickRow, quoteBySymbol,
  get quotes() { return quotes; }, get account() { return account; }, get launchFee() { return launchFee; },
  isAddress, HOLDERS,
};
window.Montra = api;
load().then(() => window.__montraResolve(api)).catch((e) => { console.error(e); window.__montraReject(e); });
