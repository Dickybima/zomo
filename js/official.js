// Official $ZOMO token: live stats from Montra's API, and copy-to-clipboard for the contract address.
(function () {
  const cfg = window.ZOMO_CONFIG || {};
  const CA = (cfg.OFFICIAL_TOKEN || "").toLowerCase();
  const API = cfg.MONTRA_API || "https://api.montramarkets.xyz";

  // copy buttons: <button class="ca-copy" data-copy="0x…">
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.classList.add("copied");
      setTimeout(() => b.classList.remove("copied"), 1400);
    } catch (_) {}
  });

  const fields = document.querySelectorAll("[data-zomo]");
  if (!CA || !fields.length) return;

  const usd = (n) => {
    if (n == null || !isFinite(n)) return "—";
    n = Number(n);
    if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return "$" + (n / 1e3).toFixed(2) + "K";
    if (n >= 1) return "$" + n.toFixed(2);
    if (n === 0) return "$0";
    // small prices: 0.0₅64696 style
    const s = n.toFixed(20).split(".")[1] || "";
    const zeros = s.match(/^0*/)[0].length;
    if (zeros >= 4) {
      const sub = String(zeros).split("").map((d) => "₀₁₂₃₄₅₆₇₈₉"[d]).join("");
      return "$0.0" + sub + s.slice(zeros, zeros + 4);
    }
    return "$" + n.toPrecision(3);
  };
  const set = (k, html) => document.querySelectorAll(`[data-zomo="${k}"]`).forEach((el) => (el.innerHTML = html));

  async function load() {
    const r = await fetch(`${API}/api/tokens/${CA}`);
    if (!r.ok) return;
    const t = await r.json();
    set("price", usd(t.priceUsd));
    set("mcap", usd(t.marketCapUsd));
    const c = t.change24hPct;
    set("change", c == null || !isFinite(c) ? "—" : `<span class="${c >= 0 ? "up" : "down"}">${c >= 0 ? "▲" : "▼"} ${Math.abs(c).toFixed(1)}%</span>`);
    set("holders", typeof fmtNum === "function" ? fmtNum(t.holders || 0) : String(t.holders || 0));
  }
  load().catch(() => {});
  setInterval(() => load().catch(() => {}), 60_000);
})();
