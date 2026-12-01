// Small wrapper around the Zora public API
(function () {
  const cfg = window.ZOMO_CONFIG;
  const PLATFORMS = ["twitter", "farcaster", "instagram", "tiktok"];

  async function get(path, params) {
    const url = new URL(cfg.ZORA_API + path);
    Object.entries(params || {}).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
    const headers = { Accept: "application/json" };
    if (cfg.ZORA_API_KEY) headers["api-key"] = cfg.ZORA_API_KEY;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error("Zora API " + res.status);
    return res.json();
  }

  // Follower counts per linked social account
  function socials(s) {
    const out = {};
    PLATFORMS.forEach((k) => {
      const a = s && s[k];
      if (a && a.followerCount) out[k] = { count: Number(a.followerCount), username: a.username || "" };
    });
    return out;
  }

  function bestPlatform(f) {
    let best = null;
    Object.entries(f).forEach(([k, v]) => { if (!best || v.count > best.count) best = { platform: k, count: v.count }; });
    return best || { platform: null, count: 0 };
  }

  function normalizeCreator(node) {
    const p = node.creatorProfile || {};
    const handle = (p.handle || node.name || "").replace(/^@/, "");
    const followers = socials(p.socialAccounts);
    const best = bestPlatform(followers);
    const tw = followers.twitter && followers.twitter.username;
    return {
      handle,
      name: ((p.socialAccounts && (p.socialAccounts.twitter || p.socialAccounts.farcaster)) || {}).displayName || handle,
      avatar: (p.avatar && p.avatar.previewImage && (p.avatar.previewImage.medium || p.avatar.previewImage.small)) || "",
      followers,
      topFollowers: best.count,
      topPlatform: best.platform,
      twitter: tw || "",
    };
  }

  // Collect a pool of Zora creators and stream them back as pages arrive.
  // onUpdate(list) is called with the merged, de-duplicated pool after every page.
  async function creatorPool(onUpdate) {
    const pool = new Map();
    const plan = cfg.CREATOR_SOURCES;
    const emit = () => onUpdate(Array.from(pool.values()));
    await Promise.all(plan.map(async ({ listType, pages }) => {
      let after = null;
      for (let i = 0; i < pages; i++) {
        let d;
        try { d = (await get("/explore", { listType, count: 20, after })).exploreList; } catch (e) { console.warn(e); break; }
        (d.edges || []).forEach((e) => {
          const c = normalizeCreator(e.node || {});
          if (c.handle && !pool.has(c.handle)) pool.set(c.handle, c);
        });
        emit();
        if (!d.pageInfo || !d.pageInfo.hasNextPage) break;
        after = d.pageInfo.endCursor;
      }
    }));
    return Array.from(pool.values());
  }

  async function profile(handle) {
    const data = await get("/profile", { identifier: handle });
    const p = data && data.profile;
    if (!p) return null;
    const followers = socials(p.socialAccounts);
    const best = bestPlatform(followers);
    return {
      handle: (p.handle || handle).replace(/^@/, ""),
      name: p.displayName || p.handle || handle,
      bio: p.bio || "",
      avatar: (p.avatar && (p.avatar.medium || p.avatar.small)) || "",
      website: p.website || "",
      twitter: (followers.twitter && followers.twitter.username) || "",
      wallet: (p.publicWallet && p.publicWallet.walletAddress) || "",
      followers,
      topFollowers: best.count,
      topPlatform: best.platform,
    };
  }

  // Sample data used only when the API cannot be reached (labelled "Demo" in the UI)
  const DEMO = Array.from({ length: 12 }, (_, i) => ({
    handle: "creator" + (i + 1),
    name: "Demo Creator " + (i + 1),
    avatar: "",
    followers: { twitter: { count: Math.round(900000 / (i + 1)) } },
    topFollowers: Math.round(900000 / (i + 1)),
    topPlatform: "twitter",
    demo: true,
  }));

  window.ZoraAPI = { creatorPool, profile, DEMO, PLATFORMS };
})();
