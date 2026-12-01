window.fmtNum = function (n) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n || 0);
};
window.esc = function (s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
};
window.avatarHTML = function (p, cls) {
  const initial = esc((p.name || p.handle || "?").charAt(0).toUpperCase());
  if (p.avatar) {
    return `<img class="${cls}" src="${esc(p.avatar)}" alt="" loading="lazy" onerror="this.outerHTML='<div class=&quot;${cls} ph&quot;>${initial}</div>'">`;
  }
  return `<div class="${cls} ph">${initial}</div>`;
};
window.PLATFORM_LABEL = { twitter: "X", farcaster: "Farcaster", instagram: "Instagram", tiktok: "TikTok" };
window.platformBadge = function (k) {
  if (!k) return "";
  const glyph = { twitter: "𝕏", farcaster: "F", instagram: "IG", tiktok: "TT" }[k] || "";
  return `<i class="pf pf-${k}" title="${PLATFORM_LABEL[k]}">${glyph}</i>`;
};
