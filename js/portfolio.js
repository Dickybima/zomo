// Portfolio: a connected wallet's tokens on Montra (Elysium), read from Montra's public API.
// Read-only. ?address=0x… shows any wallet without connecting.
(function () {
  const cfg = window.ZOMO_CONFIG || {};
  const API = cfg.MONTRA_API || "https://api.montramarkets.xyz";
  const RPC = cfg.MONTRA_RPC || "https://rpc.montramarkets.xyz";
  const $ = (id) => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const isAddr = (a) => /^0x[a-fA-F0-9]{40}$/.test(a || "");
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  const MONTRA = "https://montramarkets.xyz";

  let address = null, tab = "holdings", data = {}, loadId = 0, tokenInfo = {};

  // ---------- formatting ----------
  const usd = (n) => {
    if (n == null || !isFinite(n)) return "—";
    n = Number(n);
    if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return "$" + (n / 1e3).toFixed(2) + "K";
    if (n >= 1) return "$" + n.toFixed(2);
    if (n > 0) return "$" + n.toPrecision(2);
    return "$0";
  };
  const units = (raw, dec = 18) => {
    try { const b = BigInt(raw || 0); const d = 10n ** BigInt(dec); return Number(b / d) + Number(b % d) / 10 ** dec; } catch { return Number(raw) / 10 ** dec || 0; }
  };
  const amt = (n) => (n >= 1e6 ? fmtNum(n) : n >= 1 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : n > 0 ? n.toPrecision(3) : "0");
  const ago = (ms) => { const s = Math.max(60, (Date.now() - ms) / 1000); return s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"; };
  const ROUTE = { holders: "Pays holders", creator: "Pays its creator", wallet: "Pays a wallet", splitter: "Split fees" };
  const quoteSym = (q) => (q && q.symbol ? q.symbol.replace(/^xyz:/, "") : "");
  const img = (t) => {
    const letter = esc((t.symbol || "?").charAt(0));
    return t.imageUrl
      ? `<img class="pr-img" src="${esc(t.imageUrl)}" alt="" loading="lazy" onerror="this.outerHTML='<div class=&quot;pr-img av ph&quot;>${letter}</div>'">`
      : `<div class="pr-img av ph">${letter}</div>`;
  };
  const tokenUrl = (a) => `${MONTRA}/token/${a.toLowerCase()}`;
  const chg = (c) => (c == null || !isFinite(c) ? "" : `<span class="${c >= 0 ? "up" : "down"} mono">${c >= 0 ? "▲" : "▼"} ${Math.abs(c).toFixed(1)}%</span>`);

  // ---------- data ----------
  async function get(path) {
    const r = await fetch(API + path);
    if (!r.ok) throw new Error(`${path} → ${r.status}`);
    return r.json();
  }
  async function hypeBalance(a) {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getBalance", params: [a, "latest"] }) }).then((x) => x.json());
    return r && r.result ? units(BigInt(r.result).toString()) : null;
  }

  async function load(a) {
    const id = ++loadId;
    address = a.toLowerCase();
    data = {};
    $("pf-connect").hidden = true;
    $("pf-body").hidden = false;
    $("pf-who").innerHTML = `Wallet <span class="mono">${short(a)}</span> on Elysium · <a href="${MONTRA}/wallet/${address}" target="_blank" rel="noopener">View on Montra ↗</a>`;
    ["st-value", "st-hype", "st-held", "st-launched"].forEach((k) => ($(k).textContent = "…"));
    renderList(true);
    const [holdings, launches, lanes, earned, trades, hype] = await Promise.all([
      get(`/api/wallets/${address}/holdings`).catch(() => null),
      get(`/api/wallets/${address}/launches`).catch(() => null),
      get(`/api/wallets/${address}/lanes`).catch(() => null),
      get(`/api/wallets/${address}/earned`).catch(() => null),
      get(`/api/wallets/${address}/trades`).catch(() => null),
      hypeBalance(address).catch(() => null),
    ]);
    if (id !== loadId) return; // a newer wallet took over
    // trades carry only the token address: look up names for the ones we don't already know
    const known = {};
    [holdings && holdings.holdings, launches && launches.tokens].forEach((l) => (l || []).forEach((t) => (known[t.address.toLowerCase()] = t)));
    const missing = [...new Set(((trades && trades.trades) || []).map((t) => (typeof t.token === "string" ? t.token.toLowerCase() : null)).filter((a) => a && !known[a]))].slice(0, 20);
    (await Promise.all(missing.map((a) => get(`/api/tokens/${a}`).catch(() => null)))).forEach((t) => { if (t && t.address) known[t.address.toLowerCase()] = t; });
    if (id !== loadId) return;
    tokenInfo = known;
    data = {
      holdings: holdings ? holdings.holdings || [] : null,
      launches: launches ? launches.tokens || [] : null,
      lanes: lanes ? lanes.tokens || [] : null,
      earned: earned ? earned.tokens || [] : null,
      trades: trades ? trades.trades || [] : null,
    };
    const value = (data.holdings || []).reduce((s, h) => s + (Number(h.valueUsd) || 0), 0);
    $("st-value").textContent = data.holdings ? usd(value) : "—";
    $("st-held").textContent = data.holdings ? data.holdings.length : "—";
    $("st-launched").textContent = data.launches ? (launches.total ?? data.launches.length) : "—";
    $("st-hype").textContent = hype == null ? "—" : amt(hype);
    const hypeUsd = (data.holdings || []).find((h) => h.quote && h.quote.native && h.quote.usd);
    $("st-hype-sub").textContent = hype && hypeUsd ? `≈ ${usd(hype * hypeUsd.quote.usd)} · for gas and trading` : "for gas and trading";
    renderList();
  }

  // ---------- views ----------
  function empty(title, text, cta) {
    return `<div class="empty pf-none"><img class="empty-ic" src="assets/logo-128.png" alt=""><p><b>${title}</b></p><p class="muted">${text}</p>${cta || ""}</div>`;
  }
  const head = (cols) => `<div class="pr th mono">${cols.map((c, i) => `<span class="${i > 1 ? "hide-m" : ""}">${c}</span>`).join("")}</div>`;

  function holdingsView(list) {
    if (!list.length) return empty("No tokens yet", "Tokens you buy or launch on Montra show up here.", `<a class="btn white" href="launch.html">Launch your profile →</a>`);
    const rows = [...list].sort((a, b) => (Number(b.valueUsd) || 0) - (Number(a.valueUsd) || 0)).map((h) => `
      <a class="pr" href="${tokenUrl(h.address)}" target="_blank" rel="noopener">
        <span class="pr-tok">${img(h)}<span class="grow"><b>${esc(h.name)}</b><small class="mono muted">$${esc(h.symbol)}${h.creator && h.creator.toLowerCase() === address ? ' · <em class="tagx">Yours</em>' : ""}</small></span></span>
        <span class="pr-num"><b class="mono">${usd(h.valueUsd)}</b><small class="muted mono">${amt(units(h.balance))} ${esc(h.symbol)}</small></span>
        <span class="pr-num hide-m"><b class="mono">${usd(h.priceUsd)}</b>${chg(h.change24hPct)}</span>
        <span class="pr-num hide-m"><b class="mono">${usd(h.marketCapUsd)}</b><small class="muted">${esc(quoteSym(h.quote))} pair</small></span>
        <span class="pr-go">Trade ↗</span>
      </a>`).join("");
    return head(["Token", "Value", "Price · 24h", "Market cap", ""]) + rows;
  }

  function launchesView(list) {
    if (!list.length) return empty("No launches from this wallet", "Tokenize your Zora profile and it will appear here.", `<a class="btn white" href="launch.html">Launch your profile →</a>`);
    const rows = list.map((t) => `
      <a class="pr" href="${tokenUrl(t.address)}" target="_blank" rel="noopener">
        <span class="pr-tok">${img(t)}<span class="grow"><b>${esc(t.name)}</b><small class="mono muted">$${esc(t.symbol)} · ${ago(t.launchedAt)}</small></span></span>
        <span class="pr-num"><b class="mono">${usd(t.marketCapUsd)}</b>${chg(t.change24hPct)}</span>
        <span class="pr-num hide-m"><b class="mono">${fmtNum(t.holders || 0)}</b><small class="muted">holders · ${fmtNum(t.swaps || 0)} trades</small></span>
        <span class="pr-num hide-m"><b>${ROUTE[t.recipientKind] || "—"}</b><small class="muted">${(t.totalFeePips || 0) / 1e4}% fee · ${esc(quoteSym(t.quote))}</small></span>
        <span class="pr-go">Open ↗</span>
      </a>`).join("");
    return head(["Token", "Market cap · 24h", "Holders", "Fees", ""]) + rows;
  }

  function feesView(lanes, earned) {
    const block = (title, sub, list) => !list || !list.length ? "" : `
      <h4 class="pf-sub">${title}<small class="muted">${sub}</small></h4>` + list.map((t) => `
      <a class="pr" href="${tokenUrl(t.address)}" target="_blank" rel="noopener">
        <span class="pr-tok">${img(t)}<span class="grow"><b>${esc(t.name)}</b><small class="mono muted">$${esc(t.symbol)} · ${esc(quoteSym(t.quote))}</small></span></span>
        <span class="pr-num"><b class="mono">${usd(t.marketCapUsd)}</b><small class="muted">market cap</small></span>
        <span class="pr-num hide-m"><b>${ROUTE[t.recipientKind] || "—"}</b><small class="muted">${(t.totalFeePips || 0) / 1e4}% fee</small></span>
        <span class="pr-num hide-m"></span>
        <span class="pr-go">Claim on Montra ↗</span>
      </a>`).join("");
    const html = block("Creator fees", "Pools whose creator fees pay this wallet, directly or through a split", lanes) +
      block("Holder rewards", "Tokens that have paid this wallet for holding them", earned);
    if (!html) return empty("Nothing to claim yet", "Creator fees from your launches and holder rewards show up here. Claims happen on Montra.", `<a class="btn white" href="${MONTRA}/portfolio" target="_blank" rel="noopener">Open Montra portfolio ↗</a>`);
    return html + `<p class="muted small pf-note">Fees and rewards are claimed on Montra, from the same wallet: <a href="${MONTRA}/portfolio" target="_blank" rel="noopener">montramarkets.xyz/portfolio ↗</a></p>`;
  }

  function activityView(list) {
    if (!list.length) return empty("No trades yet", "Your buys and sells on Montra show up here.", "");
    const rows = list.slice(0, 100).map((t) => {
      const tokenAddr = typeof t.token === "string" ? t.token : t.token && t.token.address;
      const info = (tokenAddr && tokenInfo[tokenAddr.toLowerCase()]) || (typeof t.token === "object" && t.token) || {};
      const sym = t.symbol || info.symbol || "";
      const name = t.name || info.name || (tokenAddr ? short(tokenAddr) : "Token");
      const q = t.quote || info.quote || {};
      const qa = units(t.quoteAmount, q.decimals || 18);
      return `
      <a class="pr" href="${tokenAddr ? tokenUrl(tokenAddr) : MONTRA + "/wallet/" + address}" target="_blank" rel="noopener">
        <span class="pr-tok"><span class="pr-side ${t.isBuy ? "buy" : "sell"}">${t.isBuy ? "Buy" : "Sell"}</span>${info.address ? img(info) : ""}<span class="grow"><b>${esc(name)}</b><small class="mono muted">${sym ? "$" + esc(sym) + " · " : ""}${t.t ? ago(t.t) : ""}</small></span></span>
        <span class="pr-num"><b class="mono">${amt(qa)} ${esc(quoteSym(q) || "")}</b><small class="muted">${t.isBuy ? "paid" : "received"}</small></span>
        <span class="pr-num hide-m"><b class="mono">${amt(units(t.tokenAmount))}</b><small class="muted">${esc(sym || "tokens")}</small></span>
        <span class="pr-num hide-m"></span>
        <span class="pr-go">Open ↗</span>
      </a>`;
    }).join("");
    return head(["Trade", "Amount", "Tokens", "", ""]) + rows;
  }

  function renderList(loading) {
    const box = $("pf-list");
    if (loading) { box.innerHTML = Array.from({ length: 5 }, () => '<div class="pr skel"></div>').join(""); return; }
    const fail = empty("Couldn't load this right now", "Montra's API didn't answer. Try again in a moment.", `<button type="button" class="btn white" id="pf-retry">Retry</button>`);
    if (tab === "holdings") box.innerHTML = data.holdings ? holdingsView(data.holdings) : fail;
    if (tab === "launches") box.innerHTML = data.launches ? launchesView(data.launches) : fail;
    if (tab === "fees") box.innerHTML = data.lanes || data.earned ? feesView(data.lanes, data.earned) : fail;
    if (tab === "activity") box.innerHTML = data.trades ? activityView(data.trades) : fail;
    const retry = $("pf-retry");
    if (retry) retry.onclick = () => load(address);
  }

  document.querySelectorAll(".pf-tabs button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".pf-tabs button").forEach((x) => x.classList.toggle("on", x === b));
    tab = b.dataset.tab;
    if (address) renderList();
  }));

  function showConnect() {
    address = null;
    $("pf-body").hidden = true;
    $("pf-connect").hidden = false;
    $("pf-who").textContent = "Connect your wallet to see the tokens you hold and launched on Montra.";
    $("pf-actions").innerHTML = "";
  }

  // ?address= view, otherwise follow the connected wallet
  const viewOnly = isAddr(qs.get("address")) ? qs.get("address") : null;
  function sync(state) {
    if (viewOnly) return;
    if (state && state.account) {
      if (!address || address !== state.account.toLowerCase()) load(state.account);
      $("pf-actions").innerHTML = `<button type="button" class="btn dark" id="pf-refresh">Refresh</button><a class="btn glow" href="launch.html">Launch a token</a>`;
      $("pf-refresh").onclick = () => load(state.account);
    } else showConnect();
  }
  if (viewOnly) {
    load(viewOnly);
    $("pf-actions").innerHTML = `<span class="chip">Viewing ${short(viewOnly)}</span>`;
  } else {
    showConnect();
    window.addEventListener("zomo:wallet", (e) => sync(e.detail));
    ZomoWallet.ready.then(() => sync(ZomoWallet.state));
  }
})();
