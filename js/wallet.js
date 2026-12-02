// Zomo wallet picker: installed wallets (EIP-6963), popular wallets (deep links / install),
// and WalletConnect (QR) when a project id is configured. Exposes window.ZomoWallet.
(function () {
  const cfg = window.ZOMO_CONFIG || {};
  const scriptBase = document.currentScript ? document.currentScript.src : new URL("js/wallet.js", location.href).href;
  const STORE = "zomo:wallet";
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const here = () => location.href.replace(/^https?:\/\//, "");
  const enc = encodeURIComponent;

  // Popular wallets. `rdns` matches the EIP-6963 announcement; `open` is the mobile deep link
  // that opens this page inside the wallet's own browser.
  const CATALOG = [
    { id: "metamask", name: "MetaMask", rdns: ["io.metamask", "io.metamask.mobile"], color: "#f6851b", glyph: "M", install: "https://metamask.io/download/", open: () => `https://metamask.app.link/dapp/${here()}` },
    { id: "rabby", name: "Rabby", rdns: ["io.rabby"], color: "#7084ff", glyph: "R", install: "https://rabby.io/" },
    { id: "coinbase", name: "Coinbase Wallet", rdns: ["com.coinbase.wallet"], color: "#0052ff", glyph: "C", install: "https://www.coinbase.com/wallet/downloads", open: () => `https://go.cb-w.com/dapp?cb_url=${enc(location.href)}` },
    { id: "okx", name: "OKX Wallet", rdns: ["com.okex.wallet"], color: "#111111", glyph: "OK", install: "https://www.okx.com/web3", open: () => `okx://wallet/dapp/url?dappUrl=${enc(location.href)}` },
    { id: "trust", name: "Trust Wallet", rdns: ["com.trustwallet.app"], color: "#0500ff", glyph: "T", install: "https://trustwallet.com/download", open: () => `https://link.trustwallet.com/open_url?coin_id=60&url=${enc(location.href)}` },
    { id: "phantom", name: "Phantom", rdns: ["app.phantom"], color: "#ab9ff2", glyph: "P", install: "https://phantom.com/download", open: () => `https://phantom.app/ul/browse/${enc(location.href)}?ref=${enc(location.origin)}` },
    { id: "rainbow", name: "Rainbow", rdns: ["me.rainbow"], color: "#174299", glyph: "R", install: "https://rainbow.me/download" },
    { id: "zerion", name: "Zerion", rdns: ["io.zerion.wallet"], color: "#2962ef", glyph: "Z", install: "https://zerion.io/download" },
    { id: "bitget", name: "Bitget Wallet", rdns: ["com.bitget.web3"], color: "#00c2d1", glyph: "B", install: "https://web3.bitget.com/en/wallet-download" },
    { id: "brave", name: "Brave Wallet", rdns: ["com.brave.wallet"], color: "#fb542b", glyph: "B", install: "https://brave.com/wallet/" },
  ];

  let modal = null, pending = null; // picker element and the open() promise waiting on it

  // ---------- EIP-6963 discovery ----------
  const announced = [];
  window.addEventListener("eip6963:announceProvider", (e) => {
    const d = e.detail;
    if (d && d.info && !announced.some((a) => a.info.uuid === d.info.uuid)) announced.push(d);
    if (modal && !modal.hidden) renderList();
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));

  function installed() {
    const list = announced.map((d) => ({ key: "6963:" + d.info.rdns, name: d.info.name, icon: d.info.icon, rdns: d.info.rdns, provider: d.provider }));
    if (!list.length && window.ethereum) list.push({ key: "injected", name: "Browser wallet", icon: "", rdns: "injected", provider: window.ethereum });
    return list;
  }

  // ---------- state ----------
  const state = { provider: null, account: null, name: "", icon: "", kind: null };
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  function emit() { window.dispatchEvent(new CustomEvent("zomo:wallet", { detail: { ...state } })); renderButtons(); }
  function save(v) { try { v ? localStorage.setItem(STORE, JSON.stringify(v)) : localStorage.removeItem(STORE); } catch (_) {} }
  function load() { try { return JSON.parse(localStorage.getItem(STORE) || "null"); } catch (_) { return null; } }

  function attach(provider, account, meta) {
    Object.assign(state, { provider, account, name: meta.name, icon: meta.icon || "", kind: meta.kind });
    if (provider.on && !provider.__zomo) {
      provider.__zomo = true;
      provider.on("accountsChanged", (a) => { if (state.provider !== provider) return; if (a && a[0]) { state.account = a[0]; emit(); } else disconnect(); });
      provider.on("disconnect", () => { if (state.provider === provider && state.kind === "wc") disconnect(); });
    }
    emit();
  }

  async function connectInjected(w) {
    const [acct] = await w.provider.request({ method: "eth_requestAccounts" });
    if (!acct) throw new Error("No account returned by the wallet.");
    attach(w.provider, acct, { name: w.name, icon: w.icon, kind: "injected" });
    save({ kind: "injected", rdns: w.rdns });
  }

  let wcModule = null;
  async function wcProvider() {
    if (!wcModule) wcModule = await import(new URL("vendor/walletconnect/walletconnect.js", scriptBase).href);
    return wcModule.EthereumProvider.init({
      projectId: cfg.WALLETCONNECT_PROJECT_ID,
      optionalChains: [cfg.MONTRA_CHAIN_ID || 99901],
      rpcMap: { [cfg.MONTRA_CHAIN_ID || 99901]: cfg.MONTRA_RPC || "https://rpc.montramarkets.xyz" },
      showQrModal: true,
      qrModalOptions: { themeMode: "dark", themeVariables: { "--wcm-accent-color": "#2f6bff", "--wcm-z-index": "100" } },
      metadata: { name: "Zomo", description: "Tokenize your Zora profile on Montra", url: location.origin, icons: [new URL("assets/logo-128.png", location.href).href] },
    });
  }
  async function connectWC() {
    const p = await wcProvider();
    await p.connect();
    const acct = p.accounts && p.accounts[0];
    if (!acct) throw new Error("WalletConnect returned no account.");
    const peer = p.session && p.session.peer && p.session.peer.metadata;
    attach(p, acct, { name: peer ? peer.name : "WalletConnect", icon: peer && peer.icons ? peer.icons[0] : "", kind: "wc" });
    save({ kind: "wc" });
  }

  async function disconnect() {
    const p = state.provider, kind = state.kind;
    Object.assign(state, { provider: null, account: null, name: "", icon: "", kind: null });
    save(null);
    emit();
    try { if (kind === "wc" && p && p.disconnect) await p.disconnect(); else if (p) await p.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] }); } catch (_) {}
  }

  // silently restore the last connection on page load
  const ready = (async () => {
    const last = load();
    if (!last) return;
    try {
      if (last.kind === "wc") {
        if (!cfg.WALLETCONNECT_PROJECT_ID) return;
        const p = await wcProvider();
        if (p.session && p.accounts && p.accounts[0]) {
          const peer = p.session.peer && p.session.peer.metadata;
          attach(p, p.accounts[0], { name: peer ? peer.name : "WalletConnect", icon: peer && peer.icons ? peer.icons[0] : "", kind: "wc" });
        }
        return;
      }
      await new Promise((r) => setTimeout(r, 250)); // let wallets announce themselves
      const w = installed().find((x) => x.rdns === last.rdns) || (last.rdns === "injected" && installed()[0]);
      if (!w) return;
      const accts = await w.provider.request({ method: "eth_accounts" });
      if (accts && accts[0]) attach(w.provider, accts[0], { name: w.name, icon: w.icon, kind: "injected" });
    } catch (_) {}
  })();

  // ---------- picker UI ----------
  function tile(w) {
    return w.icon
      ? `<img class="wl-ic" src="${escAttr(w.icon)}" alt="">`
      : `<span class="wl-ic wl-glyph" style="background:${w.color || "#2a2a31"}">${w.glyph || "?"}</span>`;
  }
  function escAttr(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  function build() {
    modal = document.createElement("div");
    modal.className = "modal wl-modal";
    modal.hidden = true;
    modal.innerHTML = `
      <div class="box wl-box" role="dialog" aria-modal="true" aria-labelledby="wl-title">
        <div class="wl-head">
          <h3 id="wl-title">Connect a wallet</h3>
          <button type="button" class="wl-x" aria-label="Close">×</button>
        </div>
        <div class="wl-body" id="wl-body"></div>
        <p class="err" id="wl-err" hidden></p>
        <p class="wl-foot muted small">New to wallets? A wallet holds your keys and signs for you. Zomo never sees your keys. Launching uses <b>Elysium</b> (chain ${cfg.MONTRA_CHAIN_ID || 99901}); your wallet will be asked to switch.</p>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest(".wl-x")) close(Object.assign(new Error("Wallet connection cancelled."), { code: 4001 }));
      const b = e.target.closest("[data-wl]");
      if (b) choose(b.dataset.wl, b);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal && !modal.hidden) close(Object.assign(new Error("Wallet connection cancelled."), { code: 4001 })); });
  }

  function renderList() {
    const inst = installed();
    const instRdns = new Set(inst.map((w) => w.rdns));
    const others = CATALOG.filter((c) => !c.rdns.some((r) => instRdns.has(r)));
    const wcOn = !!cfg.WALLETCONNECT_PROJECT_ID;
    const row = (key, w, right) => `<button type="button" class="wl-opt" data-wl="${escAttr(key)}">${tile(w)}<b>${escAttr(w.name)}</b>${right}</button>`;
    let html = "";
    if (inst.length) {
      html += `<h6>Installed</h6><div class="wl-grid">` + inst.map((w) => row(w.key, w, `<span class="wl-tag ok">Detected</span>`)).join("") + `</div>`;
    }
    if (wcOn) {
      html += `<h6>Any wallet</h6><div class="wl-grid">` + row("wc", { name: "WalletConnect", color: "#3b99fc", glyph: "≋" }, `<span class="wl-tag">QR code</span>`) + `</div>`;
    }
    html += `<h6>${inst.length ? "More wallets" : "Popular wallets"}</h6><div class="wl-grid">` +
      others.map((c) => row("cat:" + c.id, c, `<span class="wl-tag">${isMobile && c.open ? "Open app" : "Get"} ↗</span>`)).join("") + `</div>`;
    if (!inst.length && !isMobile) html = `<p class="muted small wl-none">No wallet extension found in this browser. Install one below${wcOn ? ", or scan with your phone using WalletConnect" : ""}, then reload this page.</p>` + html;
    if (!inst.length && isMobile) html = `<p class="muted small wl-none">On a phone, open Zomo inside your wallet app's browser: tap your wallet below${wcOn ? ", or use WalletConnect" : ""}.</p>` + html;
    modal.querySelector("#wl-body").innerHTML = html;
  }

  async function choose(key, btn) {
    const err = modal.querySelector("#wl-err");
    err.hidden = true;
    if (key.startsWith("cat:")) {
      const c = CATALOG.find((x) => "cat:" + x.id === key);
      window.open(isMobile && c.open ? c.open() : c.install, "_blank", "noopener");
      return;
    }
    modal.querySelectorAll(".wl-opt").forEach((b) => b.classList.toggle("busy", b === btn));
    try {
      if (key === "wc") { modal.hidden = true; await connectWC(); }
      else {
        const w = installed().find((x) => x.key === key);
        await connectInjected(w);
      }
      close(null, { ...state });
    } catch (e) {
      modal.hidden = false;
      btn.classList.remove("busy");
      if (e && (e.code === 4001 || /reject|denied|closed|cancel/i.test(e.message || ""))) { err.textContent = "Request cancelled in your wallet."; }
      else err.textContent = (e && (e.shortMessage || e.message)) || "Couldn't connect.";
      err.hidden = false;
    }
  }

  function open() {
    if (!modal) build();
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    renderList();
    modal.querySelector("#wl-err").hidden = true;
    modal.hidden = false;
    if (pending) pending.reject(Object.assign(new Error("Superseded"), { code: 4001 }));
    return new Promise((resolve, reject) => { pending = { resolve, reject }; });
  }
  function close(err, value) {
    modal.hidden = true;
    const p = pending; pending = null;
    if (!p) return;
    err ? p.reject(err) : p.resolve(value);
  }

  // Connected state if already connected, otherwise open the picker
  async function ensure() {
    await ready;
    if (state.account) return { ...state };
    return open();
  }

  // ---------- nav buttons: [data-wallet-btn] ----------
  let menu = null;
  function renderButtons() {
    document.querySelectorAll("[data-wallet-launches]").forEach((a) => {
      a.href = state.account ? `https://montramarkets.xyz/wallet/${state.account.toLowerCase()}` : "https://montramarkets.xyz/portfolio";
    });
    document.querySelectorAll("[data-wallet-open]").forEach((a) => { a.textContent = state.account ? short(state.account) : "Connect wallet"; });
    document.querySelectorAll("[data-wallet-btn]").forEach((b) => {
      if (state.account) {
        b.innerHTML = `${state.icon ? `<img class="wl-mini" src="${escAttr(state.icon)}" alt="">` : `<span class="wl-dot"></span>`}${short(state.account)}`;
        b.classList.remove("glow"); b.classList.add("dark", "is-connected");
      } else {
        b.textContent = "Connect wallet";
        b.classList.add("glow"); b.classList.remove("dark", "is-connected");
      }
    });
  }
  function toggleMenu(btn) {
    if (menu) { menu.remove(); menu = null; return; }
    menu = document.createElement("div");
    menu.className = "wl-menu";
    menu.innerHTML = `
      <div class="wl-menu-h">${state.icon ? `<img class="wl-mini" src="${escAttr(state.icon)}" alt="">` : ""}<div><b>${escAttr(state.name || "Wallet")}</b><small class="mono muted">${short(state.account)}</small></div></div>
      <button type="button" data-a="copy">Copy address</button>
      <a href="https://montramarkets.xyz/wallet/${state.account.toLowerCase()}" target="_blank" rel="noopener">View on Montra ↗</a>
      <button type="button" data-a="switch">Switch wallet</button>
      <button type="button" data-a="disconnect" class="danger">Disconnect</button>`;
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    if (r.bottom + 300 > innerHeight) menu.style.bottom = innerHeight - r.top + 8 + "px"; else menu.style.top = r.bottom + 8 + "px";
    menu.style.right = Math.max(12, innerWidth - r.right) + "px";
    menu.addEventListener("click", async (e) => {
      const a = e.target.closest("[data-a]");
      if (!a) return;
      if (a.dataset.a === "copy") { try { await navigator.clipboard.writeText(state.account); a.textContent = "Copied ✓"; setTimeout(() => toggleMenu(btn), 700); } catch (_) {} return; }
      toggleMenu(btn);
      if (a.dataset.a === "disconnect") disconnect();
      if (a.dataset.a === "switch") { await disconnect(); open().catch(() => {}); }
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-wallet-btn]");
    if (b) { e.preventDefault(); state.account ? toggleMenu(b) : open().catch(() => {}); return; }
    if (e.target.closest("[data-wallet-open]")) { e.preventDefault(); state.account ? toggleMenu(e.target.closest("[data-wallet-open]")) : open().catch(() => {}); return; }
    if (menu && !e.target.closest(".wl-menu")) { menu.remove(); menu = null; }
  });
  addEventListener("resize", () => { if (menu) { menu.remove(); menu = null; } });
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", renderButtons) : renderButtons();
  ready.then(renderButtons);

  window.ZomoWallet = { open, ensure, disconnect, ready, get state() { return { ...state }; }, CATALOG };
})();
