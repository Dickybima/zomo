(function () {
  const qs = new URLSearchParams(location.search);
  const form = document.getElementById("form");
  const f = (n) => form.elements[n];
  const $ = (id) => document.getElementById(id);

  // ---- Montra launch options (mirrors montramarkets.xyz/launch and /docs/fees) ----
  const PAIRS = [
    { sym: "MONTRA", name: "Montra", note: "Montra's own token. Buys paid in HYPE also buy MONTRA." },
    { sym: "KNTQ", name: "Kinetiq", note: "Fees and holder rewards are paid in KNTQ." },
    { sym: "HYPE", name: "Hyperliquid", note: "Buyers pay in HYPE directly, with no swap.", tag: "Most traded" },
  ];
  const MORE_PAIRS = [
    { sym: "wSPYx", name: "S&P 500 ETF", tag: "Index" },
    { sym: "wQQQx", name: "Nasdaq-100 ETF", tag: "Index" },
    { sym: "wNVDAx", name: "NVIDIA", tag: "Stock" },
    { sym: "EQTSLA", name: "Tesla", tag: "Stock" },
    { sym: "EQSPCX", name: "SpaceX", tag: "Stock" },
    { sym: "EQANT", name: "Anthropic", tag: "Stock" },
    { sym: "NVDA3L", name: "NVIDIA 3× long", tag: "Leveraged" },
    { sym: "ANT3L", name: "Anthropic 3× long", tag: "Leveraged" },
  ];
  // creator side below / past the LP line, LP share past the line; protocol is always 0.4%
  const TIERS = {
    1: { below: 0.6, past: 0.5, lp: 0.1 },
    2: { below: 1.6, past: 1.3, lp: 0.3 },
    3: { below: 2.6, past: 2.1, lp: 0.5 },
    5: { below: 4.6, past: 3.6, lp: 1 },
    10: { below: 9.6, past: 8.6, lp: 1 },
  };
  const ROUTE_LABEL = { holders: "Pays holders", creator: "Pays its creator", split: "Split fees" };
  const ROUTE_TO = { holders: "holders", creator: "you", split: "the split" };
  const ROUTE_NOTE = {
    holders: "None of it reaches you unless you hold the token. Streams to everyone holding it, over 60 minutes. Locked for good: this route can never change and the fee can never be lowered.",
    creator: "Your share waits in the pool's hook until you claim it, at any time. You can later hand it on, turn it into a split, give it to the holders, or lower the fee to its floor.",
    split: "Two to four recipients on fixed shares, through a small splitter contract. Shares never change and the fee is fixed from launch.",
  };
  const BUY_QUICK = { HYPE: [0.1, 0.5, 1, 5], MONTRA: [100, 500, 1000, 5000], KNTQ: [10, 50, 100, 500] };

  // ---- helpers ----
  const fmtSupply = (n) => (n >= 1e15 ? n / 1e15 + "Q" : n >= 1e12 ? n / 1e12 + "T" : n >= 1e9 ? n / 1e9 + "B" : n >= 1e6 ? n / 1e6 + "M" : String(n));
  const supplyVal = () => Number(String(f("supply").value).replace(/[^0-9]/g, "")) || 0;
  const pairCard = (p, on) => `
    <button type="button" class="opt${on ? " on" : ""}" data-v="${p.sym}">
      ${p.tag ? `<em class="opt-tag">${esc(p.tag)}</em>` : ""}
      <b class="mono">${esc(p.sym)}</b><small>${esc(p.name)}</small>
    </button>`;

  function pills(containerId, onPick) {
    const box = $(containerId);
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      onPick(b.dataset.v, b);
      updatePreview();
    });
  }

  // ---- market ----
  $("pairs").innerHTML = PAIRS.map((p, i) => pairCard(p, i === 0)).join("");
  $("pairs-more").innerHTML = MORE_PAIRS.map((p) => pairCard(p, false)).join("");
  $("more-pairs").addEventListener("click", (e) => {
    const box = $("pairs-more");
    box.hidden = !box.hidden;
    e.target.textContent = box.hidden ? "More markets ↓" : "Fewer markets ↑";
  });
  function pickPair(sym) {
    f("pair").value = sym;
    document.querySelectorAll("#pairs .opt, #pairs-more .opt").forEach((x) => x.classList.toggle("on", x.dataset.v === sym));
    const p = PAIRS.concat(MORE_PAIRS).find((x) => x.sym === sym);
    $("pair-note").textContent = (p.note ? p.note + " " : "") + `Fees and holder rewards are paid in ${sym}. Your token's dollar value moves with ${sym}'s price.`;
    $("buy-unit").textContent = sym;
    const q = BUY_QUICK[sym] || [1, 5, 10, 50];
    $("buy-pills").innerHTML = q.map((v) => `<button type="button" data-v="${v}">${v} ${sym}</button>`).join("");
    updatePreview();
  }
  ["pairs", "pairs-more"].forEach((id) =>
    $(id).addEventListener("click", (e) => { const b = e.target.closest(".opt"); if (b) pickPair(b.dataset.v); })
  );

  pills("supply-pills", (v) => { f("supply").value = Number(v).toLocaleString("en-US"); });
  f("supply").addEventListener("input", () => {
    const v = supplyVal();
    document.querySelectorAll("#supply-pills button").forEach((x) => x.classList.toggle("on", Number(x.dataset.v) === v));
    updatePreview();
  });
  f("supply").addEventListener("blur", () => { const v = supplyVal(); if (v) f("supply").value = v.toLocaleString("en-US"); });

  // ---- fees ----
  function pickRoute(v) {
    f("feeRoute").value = v;
    document.querySelectorAll("#routes .opt").forEach((x) => x.classList.toggle("on", x.dataset.v === v));
    $("route-note").textContent = ROUTE_NOTE[v];
    $("wallet-wrap").hidden = v !== "creator";
    $("split").hidden = v !== "split";
    if (v === "split" && !$("split-rows").children.length) { addSplit(f("wallet").value, 50); addSplit("", 50); }
    renderFees();
    updatePreview();
  }
  $("routes").addEventListener("click", (e) => { const b = e.target.closest(".opt"); if (b) pickRoute(b.dataset.v); });

  function addSplit(addr, pct) {
    const rows = $("split-rows");
    if (rows.children.length >= 4) return;
    const div = document.createElement("div");
    div.className = "split-row";
    div.innerHTML = `
      <input class="sp-addr" placeholder="0x… or holders" value="${esc(addr || "")}" autocomplete="off">
      <div class="inp-group sp-pct"><input class="sp-share" inputmode="decimal" value="${pct || ""}"><span class="suf">%</span></div>
      <button type="button" class="btn dark sm sp-del" aria-label="Remove">×</button>`;
    rows.appendChild(div);
    syncSplit();
  }
  function splitData() {
    return Array.from(document.querySelectorAll(".split-row")).map((r) => ({
      to: r.querySelector(".sp-addr").value.trim(),
      pct: Number(r.querySelector(".sp-share").value) || 0,
    }));
  }
  function syncSplit() {
    const rows = splitData();
    const total = rows.reduce((a, r) => a + r.pct, 0);
    $("split-total").textContent = `Total ${+total.toFixed(2)}%`;
    $("split-total").className = "mono small " + (Math.abs(total - 100) < 0.001 ? "up" : "down");
    $("split-add").disabled = rows.length >= 4;
    document.querySelectorAll(".sp-del").forEach((b) => (b.disabled = rows.length <= 2));
  }
  $("split-add").addEventListener("click", () => addSplit("", 0));
  $("split-rows").addEventListener("input", syncSplit);
  $("split-rows").addEventListener("click", (e) => {
    if (e.target.classList.contains("sp-del") && $("split-rows").children.length > 2) { e.target.closest(".split-row").remove(); syncSplit(); }
  });

  function renderFees() {
    const t = TIERS[f("fee").value];
    const to = ROUTE_TO[f("feeRoute").value];
    $("fee-break").innerHTML = `
      <div><dt>Each trade</dt><dd>${t.below}% to ${to}, 0.4% to Montra</dd></div>
      <div><dt>Once grown</dt><dd>${t.past}% to ${to}, ${t.lp}% to liquidity, 0.4% to Montra</dd></div>
      <div><dt>Liquidity</dt><dd>Launch liquidity is locked for good; anyone may add more</dd></div>`;
  }
  pills("fees", (v) => { f("fee").value = v; renderFees(); });

  // ---- anti-snipe ----
  pills("snipe", (v) => { f("antiSnipe").value = v; $("snipe-len").hidden = v !== "on"; });
  pills("snipe-pills", (v) => { f("antiSnipeDuration").value = v; });

  // ---- first buy ----
  $("buy-pills").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b) return;
    f("firstBuy").value = b.dataset.v;
    updatePreview();
  });
  f("firstBuy").addEventListener("input", updatePreview);

  // ---- preview ----
  function avatarSwap(id, url, initial) {
    $(id).outerHTML = url
      ? `<img id="${id}" class="av lg" src="${esc(url)}" alt="" onerror="this.outerHTML='<div id=&quot;${id}&quot; class=&quot;av lg ph&quot;>${initial}</div>'">`
      : `<div id="${id}" class="av lg ph">${initial}</div>`;
  }
  let lastImg = null;
  function updatePreview() {
    const name = f("name").value.trim();
    const sym = f("symbol").value.trim().toUpperCase().replace(/^\$/, "");
    $("pc-name").textContent = name || "Your token";
    $("pc-sym").textContent = sym || "SYMBOL";
    $("pc-route").textContent = ROUTE_LABEL[f("feeRoute").value];
    $("pc-pair").textContent = "Paired with " + f("pair").value;
    $("pc-fee").textContent = f("fee").value + "%";
    $("pc-snipe").textContent = f("antiSnipe").value === "on" ? "On · " + f("antiSnipeDuration").value : "Off";
    const buy = Number(f("firstBuy").value);
    $("pc-buy").textContent = buy > 0 ? `${buy} ${f("pair").value} first buy` : "No first buy";
    $("pc-supply").textContent = fmtSupply(supplyVal());
    const url = f("image").value.trim();
    const initial = esc((name || f("handle").value || "?").charAt(0).toUpperCase());
    const key = url + "|" + initial;
    if (key !== lastImg) { lastImg = key; avatarSwap("pc-av", url, initial); avatarSwap("av-prev", url, initial); }
    document.querySelectorAll(".cnt").forEach((c) => { const el = f(c.dataset.for); c.textContent = `${el.value.length}/${el.maxLength}`; });
  }
  ["name", "symbol", "image", "description"].forEach((n) => f(n).addEventListener("input", updatePreview));

  // ---- Zora detect ----
  function fill(p, overwrite) {
    const set = (k, v) => { if (v && (overwrite || !f(k).value)) f(k).value = v; };
    set("handle", p.handle);
    set("displayName", p.name);
    set("bio", p.bio);
    set("name", p.name && p.name.slice(0, 48));
    if (p.handle) set("symbol", p.handle.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase());
    set("image", p.avatar);
    set("description", p.bio && p.bio.slice(0, 600));
    set("twitter", p.twitter && "https://x.com/" + p.twitter);
    set("website", p.website && (/^https?:/.test(p.website) ? p.website : "https://" + p.website));
    set("wallet", p.wallet);
    updatePreview();
  }

  function showDetected(p, ok) {
    const det = $("det");
    det.hidden = false;
    det.innerHTML = ok
      ? `${avatarHTML(p, "av")}<div class="grow"><b>${esc(p.name)}</b><small class="muted">@${esc(p.handle)}${p.topFollowers ? " · " + fmtNum(p.topFollowers) + " followers on " + PLATFORM_LABEL[p.topPlatform] : ""}</small></div><span class="badge">Detected</span>`
      : `<div class="av ph">!</div><div class="grow"><b>Profile not found</b><small class="muted">Check the handle, or fill in the fields manually.</small></div><span class="badge off">Manual</span>`;
  }

  async function detect(overwrite) {
    const h = f("handle").value.trim().replace(/^@/, "");
    if (!h) return;
    const btn = $("detect");
    btn.textContent = "Detecting…"; btn.disabled = true;
    try {
      const p = await ZoraAPI.profile(h);
      if (p) { fill(p, overwrite); showDetected(p, true); } else showDetected({}, false);
    } catch (e) {
      console.warn(e); showDetected({}, false);
    } finally {
      btn.textContent = "Detect"; btn.disabled = false;
    }
  }
  $("detect").addEventListener("click", () => detect(true));
  f("handle").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); detect(true); } });

  // ---- init ----
  pickPair("MONTRA");
  pickRoute("holders");
  const handle = (qs.get("handle") || "").replace(/^@/, "");
  if (handle) {
    fill({ handle, name: qs.get("name") || handle, avatar: qs.get("avatar") || "" }, false);
    detect(true);
  }
  updatePreview();

  // ---- submit ----
  const isAddr = (a) => /^0x[a-fA-F0-9]{40}$/.test(a);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("err");
    const data = Object.fromEntries(new FormData(form));
    data.symbol = (data.symbol || "").toUpperCase().replace(/^\$/, "").trim();
    data.handle = (data.handle || "").replace(/^@/, "").trim();
    data.supply = String(supplyVal());

    const problems = [];
    if (!data.handle) problems.push("Zora handle is required.");
    if (!data.name) problems.push("Token name is required.");
    if (!/^[A-Z0-9]{1,16}$/.test(data.symbol)) problems.push("Symbol must be 1–16 letters or numbers.");
    if (supplyVal() < 1e9 || supplyVal() > 1e15) problems.push("Supply must be between one billion and one quadrillion.");
    if (data.feeRoute === "creator" && !isAddr(data.wallet || "")) problems.push("Enter your wallet address to receive fees.");
    if (data.feeRoute === "split") {
      const s = splitData();
      if (s.length < 2 || s.length > 4) problems.push("A split needs two to four recipients.");
      if (s.some((r) => !(isAddr(r.to) || r.to.toLowerCase() === "holders"))) problems.push("Each split recipient must be a 0x address or \"holders\".");
      if (s.some((r) => r.pct <= 0)) problems.push("Each split share must be above 0%.");
      if (Math.abs(s.reduce((a, r) => a + r.pct, 0) - 100) > 0.001) problems.push("Split shares must add up to 100%.");
      data.split = s.map((r) => `${r.to}:${r.pct}`).join(",");
    }
    if (data.firstBuy && !(Number(data.firstBuy) >= 0)) problems.push("First buy must be a number.");
    if (!data.agree) problems.push("Please confirm you own this profile.");
    if (problems.length) { err.innerHTML = problems.map(esc).join("<br>"); err.hidden = false; return; }
    err.hidden = true;

    delete data.agree;
    if (data.feeRoute !== "creator") delete data.wallet;
    if (data.antiSnipe !== "on") delete data.antiSnipeDuration;
    if (!(Number(data.firstBuy) > 0)) delete data.firstBuy;

    const params = new URLSearchParams({ source: "zomo", zora: data.handle, chain: "elysium" });
    Object.entries(data).forEach(([k, v]) => v && params.set(k, v));
    const target = ZOMO_CONFIG.LAUNCH_URL.replace(/\/$/, "") + "/launch?" + params.toString();

    $("modal-sum").textContent = `${data.name} ($${data.symbol}) · ${data.pair} · ${data.fee}% fee · ${ROUTE_LABEL[data.feeRoute]}` +
      (data.firstBuy ? ` · first buy ${data.firstBuy} ${data.pair}` : "");
    $("go").href = target;
    $("modal").hidden = false;
    setTimeout(() => (location.href = target), 2000);
  });
})();
