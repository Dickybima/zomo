window.fmtUSD = function (n) {
  if (!n) return "$0";
  const a = Math.abs(n);
  if (a >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + n.toFixed(0);
};
window.fmtNum = function (n) {
  return new Intl.NumberFormat("en-US", { notation: "compact" }).format(n || 0);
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
