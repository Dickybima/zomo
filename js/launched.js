// "Launched with Zomo": tokens Montra credits to our Builder code (ERC-8021 suffix on each launch).
// Needs ZOMO_CONFIG.BUILDER_CODE to be a code registered at https://montramarkets.xyz/builders/join.
(function () {
  const cfg = window.ZOMO_CONFIG || {};
  const code = (cfg.BUILDER_CODE || "").trim();
  const API = cfg.MONTRA_API || "https://api.montramarkets.xyz";
  const LIMIT = 12;
  const $ = (id) => document.getElementById(id);
  if (!code) return; // keep the empty state

  const usd = (n) => {
    n = Number(n) || 0;
    if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
    return "$" + n.toFixed(n < 10 ? 2 : 0);
  };
  const ago = (ms) => {
    const s = Math.max(60, (Date.now() - ms) / 1000);
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    return Math.floor(s / 86400) + "d ago";
  };
  const ROUTE = { holders: "Pays holders", creator: "Pays its creator", wallet: "Pays a wallet", splitter: "Split fees" };

  function card(l, t, i) {
    const ch = t && t.change24hPct != null ? Number(t.change24hPct) : null;
    const chHTML = ch == null || !isFinite(ch) ? "" : `<span class="lc-ch ${ch >= 0 ? "up" : "down"}">${ch >= 0 ? "▲" : "▼"} ${Math.abs(ch).toFixed(1)}%</span>`;
    const letter = esc((l.symbol || "?").charAt(0));
    const img = l.imageUrl
      ? `<img class="lc-img" src="${esc(l.imageUrl)}" alt="" loading="lazy" onerror="this.outerHTML='<div class=&quot;lc-img av ph&quot;>${letter}</div>'">`
      : `<div class="lc-img av ph">${letter}</div>`;
    const pair = l.quote && l.quote.symbol ? "Paired with " + l.quote.symbol.replace(/^xyz:/, "") : "";
    return `
      <a class="lcard" style="animation-delay:${i * 50}ms" href="https://montramarkets.xyz/token/${esc(l.token.toLowerCase())}" target="_blank" rel="noopener">
        <div class="lc-top">${img}<div class="grow"><b>${esc(l.name)}</b><small class="mono muted">$${esc(l.symbol)}</small></div><span class="lc-time muted">${ago(l.launchedAt)}</span></div>
        <div class="lc-mc"><span class="muted">Market cap</span><b class="mono">${t ? usd(t.marketCapUsd) : "—"}</b>${chHTML}</div>
        <div class="lc-tags"><span>${esc(pair)}</span>${t && ROUTE[t.recipientKind] ? `<span>${ROUTE[t.recipientKind]}</span>` : ""}${t ? `<span>${fmtNum(t.holders || 0)} holder${t.holders === 1 ? "" : "s"}</span>` : ""}</div>
        <span class="lc-cta">Trade on Montra ↗</span>
      </a>`;
  }

  async function load() {
    const r = await fetch(`${API}/api/builders/${encodeURIComponent(code)}/launches?limit=${LIMIT + (cfg.HIDDEN_TOKENS || []).length}`);
    if (!r.ok) return; // code not registered yet, or API busy: keep the empty state
    const data = await r.json();
    const hidden = new Set((cfg.HIDDEN_TOKENS || []).map((a) => a.toLowerCase()));
    const all = (data.launches || []).filter((l) => l.token);
    const launches = all.filter((l) => !hidden.has(l.token.toLowerCase()));
    const hiddenHere = all.length - launches.length;
    if (!launches.length) return;
    const tokens = await Promise.all(launches.map((l) =>
      fetch(`${API}/api/tokens/${l.token.toLowerCase()}`).then((x) => (x.ok ? x.json() : null)).catch(() => null)));
    $("launched-grid").innerHTML = launches.slice(0, LIMIT).map((l, i) => card(l, tokens[i], i)).join("");
    $("launched-grid").hidden = false;
    $("launched-empty").hidden = true;
    const total = Math.max(launches.length, (data.total || launches.length) - hiddenHere);
    $("launched-sub").textContent = `${total} profile token${total === 1 ? "" : "s"} launched through Zomo, live on Montra Markets.`;
    const seeAll = $("launched-all");
    seeAll.href = `https://montramarkets.xyz/builders/${encodeURIComponent(code)}`;
    seeAll.hidden = false;
  }
  load().catch((e) => console.warn("launched:", e));
})();
