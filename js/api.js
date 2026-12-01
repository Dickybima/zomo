// Pembungkus kecil untuk Zora public API
(function () {
  const cfg = window.ZOMO_CONFIG;

  async function get(path, params) {
    const url = new URL(cfg.ZORA_API + path);
    Object.entries(params || {}).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
    const headers = { Accept: "application/json" };
    if (cfg.ZORA_API_KEY) headers["api-key"] = cfg.ZORA_API_KEY;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error("Zora API " + res.status);
    return res.json();
  }

  function normalizeCoin(node) {
    const p = node.creatorProfile || {};
    const handle = p.handle || node.name || node.symbol || "";
    return {
      handle: handle.replace(/^@/, ""),
      name: node.name || handle,
      symbol: node.symbol || "",
      address: node.address || "",
      avatar:
        (p.avatar && p.avatar.previewImage && (p.avatar.previewImage.medium || p.avatar.previewImage.small)) ||
        (node.mediaContent && node.mediaContent.previewImage && (node.mediaContent.previewImage.medium || node.mediaContent.previewImage.small)) ||
        "",
      marketCap: Number(node.marketCap || 0),
      volume24h: Number(node.volume24h || 0),
      holders: Number(node.uniqueHolders || 0),
      change24h: node.marketCapDelta24h != null && node.marketCap
        ? (Number(node.marketCapDelta24h) / Math.max(Number(node.marketCap) - Number(node.marketCapDelta24h), 1)) * 100
        : null,
    };
  }

  // listType: MOST_VALUABLE_CREATORS | TOP_VOLUME_CREATORS_24H | NEW_CREATORS
  async function topProfiles(listType, count) {
    const data = await get("/explore", { listType, count });
    const edges = (data && data.exploreList && data.exploreList.edges) || [];
    return edges.map((e) => normalizeCoin(e.node || {})).filter((x) => x.handle);
  }

  async function profile(handle) {
    const data = await get("/profile", { identifier: handle });
    const p = data && data.profile;
    if (!p) return null;
    const coin = p.creatorCoin || {};
    return {
      handle: (p.handle || handle).replace(/^@/, ""),
      name: p.displayName || p.handle || handle,
      bio: p.bio || "",
      avatar: (p.avatar && (p.avatar.medium || p.avatar.small)) || "",
      website: p.website || "",
      twitter: (p.socialAccounts && p.socialAccounts.twitter && p.socialAccounts.twitter.username) || "",
      wallet: (p.publicWallet && p.publicWallet.walletAddress) || "",
      address: coin.address || "",
      marketCap: Number(coin.marketCap || 0),
    };
  }

  // Data contoh jika API tidak bisa diakses (diberi label "Demo" di UI)
  const DEMO = Array.from({ length: 12 }, (_, i) => ({
    handle: "creator" + (i + 1),
    name: "Demo Creator " + (i + 1),
    symbol: "DEMO" + (i + 1),
    address: "",
    avatar: "",
    marketCap: Math.round(2_000_000 / (i + 1)),
    volume24h: Math.round(150_000 / (i + 1)),
    holders: Math.round(9000 / (i + 1)),
    change24h: ((i * 37) % 40) - 15,
    demo: true,
  }));

  window.ZoraAPI = { topProfiles, profile, DEMO };
})();
