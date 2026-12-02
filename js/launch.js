(function () {
  const qs = new URLSearchParams(location.search);
  const form = document.getElementById("form");
  const f = (n) => form.elements[n];
  const $ = (id) => document.getElementById(id);
  let M = null; // window.Montra once loaded

  // ---- Montra launch options (shown before the live menu loads; replaced by it after) ----
  const NOTES = {
    MONTRA: { name: "Montra", note: "Montra's own token. Buys paid in HYPE also buy MONTRA." },
    KNTQ: { name: "Kinetiq", note: "Fees and holder rewards are paid in KNTQ." },
    HYPE: { name: "Hyperliquid", note: "Buyers pay in HYPE directly, with no swap.", tag: "Most traded" },
    wSPYx: { name: "S&P 500 ETF", tag: "Index" },
    wQQQx: { name: "Nasdaq-100 ETF", tag: "Index" },
    wNVDAx: { name: "NVIDIA", tag: "Stock" },
    EQTSLA: { name: "Tesla", tag: "Stock" },
    EQSPCX: { name: "SpaceX", tag: "Stock" },
    EQANT: { name: "Anthropic", tag: "Stock" },
    NVDA3L: { name: "NVIDIA 3× long", tag: "Leveraged" },
    ANT3L: { name: "Anthropic 3× long", tag: "Leveraged" },
  };
  const MAIN = ["MONTRA", "KNTQ", "HYPE"];
  let pairList = Object.keys(NOTES);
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
  const winLabel = (s) => (s >= 60 ? s / 60 + "m" : s + "s");

  // ---- helpers ----
  const fmtSupply = (n) => (n >= 1e15 ? n / 1e15 + "Q" : n >= 1e12 ? n / 1e12 + "T" : n >= 1e9 ? n / 1e9 + "B" : n >= 1e6 ? n / 1e6 + "M" : String(n));
  const supplyVal = () => Number(String(f("supply").value).replace(/[^0-9]/g, "")) || 0;
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  const pairCard = (sym, on) => {
    const n = NOTES[sym] || { name: sym };
    return `
    <button type="button" class="opt${on ? " on" : ""}" data-v="${esc(sym)}">
      ${n.tag ? `<em class="opt-tag">${esc(n.tag)}</em>` : ""}
      <b class="mono">${esc(sym)}</b><small>${esc(n.name)}</small>
    </button>`;
  };

  function pills(containerId, onPick) {
    const box = $(containerId);
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b || b.disabled) return;
      box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      onPick(b.dataset.v, b);
      updatePreview();
    });
  }

  // ---- market ----
  function renderPairs() {
    const cur = f("pair").value;
    $("pairs").innerHTML = pairList.filter((s) => MAIN.includes(s)).map((s) => pairCard(s, s === cur)).join("");
    $("pairs-more").innerHTML = pairList.filter((s) => !MAIN.includes(s)).map((s) => pairCard(s, s === cur)).join("");
  }
  $("more-pairs").addEventListener("click", (e) => {
    const box = $("pairs-more");
    box.hidden = !box.hidden;
    e.target.textContent = box.hidden ? "More markets ↓" : "Fewer markets ↑";
  });
  function pickPair(sym) {
    f("pair").value = sym;
    document.querySelectorAll("#pairs .opt, #pairs-more .opt").forEach((x) => x.classList.toggle("on", x.dataset.v === sym));
    const n = NOTES[sym] || {};
    $("pair-note").textContent = (n.note ? n.note + " " : "") + `Fees and holder rewards are paid in ${sym}. Your token's dollar value moves with ${sym}'s price.`;
    $("buy-unit").textContent = sym;
    const q = BUY_QUICK[sym] || [1, 5, 10, 50];
    $("buy-pills").innerHTML = q.map((v) => `<button type="button" data-v="${v}">${v} ${sym}</button>`).join("");
    syncMenu();
    updatePreview();
  }
  ["pairs", "pairs-more"].forEach((id) =>
    $(id).addEventListener("click", (e) => { const b = e.target.closest(".opt"); if (b) pickPair(b.dataset.v); })
  );

  // Enable only the fee tiers and anti-snipe windows Montra actually offers for this pair
  function syncMenu() {
    if (!M) return;
    const pair = f("pair").value;
    const fees = M.feesFor(pair);
    document.querySelectorAll("#fees button").forEach((b) => (b.disabled = !fees.includes(Number(b.dataset.v))));
    if (!fees.includes(Number(f("fee").value)) && fees.length) {
      f("fee").value = fees[0];
      document.querySelectorAll("#fees button").forEach((b) => b.classList.toggle("on", Number(b.dataset.v) === fees[0]));
      renderFees();
    }
    const wins = M.snipeWindowsFor(pair, Number(f("fee").value));
    $("snipe-pills").innerHTML = wins.map((w) => `<button type="button" data-v="${w}">${winLabel(w)}</button>`).join("");
    const onBtn = document.querySelector('#snipe button[data-v="on"]');
    onBtn.disabled = !wins.length;
    $("snipe-none").hidden = !!wins.length;
    if (!wins.length && f("antiSnipe").value === "on") document.querySelector('#snipe button[data-v="off"]').click();
    let w = Number(f("antiSnipeDuration").value);
    if (!wins.includes(w)) w = wins.includes(300) ? 300 : wins[0] || 0;
    f("antiSnipeDuration").value = w;
    document.querySelectorAll("#snipe-pills button").forEach((b) => b.classList.toggle("on", Number(b.dataset.v) === w));
    updatePreview();
  }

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
    if (v === "split" && !$("split-rows").children.length) { addSplit(M && M.account ? M.account : "", 50); addSplit("holders", 50); }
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
      <input class="sp-addr" placeholder="0x…, holders, or empty = your wallet" value="${esc(addr || "")}" autocomplete="off">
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
  pills("fees", (v) => { f("fee").value = v; renderFees(); syncMenu(); });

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

  // ---- image ----
  let imageFile = null, imageObjUrl = null;
  $("image-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { $("img-note").textContent = "Use a PNG, JPEG, WebP or GIF."; return; }
    imageFile = file;
    if (imageObjUrl) URL.revokeObjectURL(imageObjUrl);
    imageObjUrl = URL.createObjectURL(file);
    $("img-note").textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB${file.size > 2e6 ? " (will be resized)" : ""}`;
    lastImg = null;
    updatePreview();
  });
  f("image").addEventListener("input", () => { imageFile = null; $("img-note").textContent = "PNG, JPEG, WebP or GIF, up to 2 MB. Square looks best."; });

  // Zora's image CDN sends no CORS headers, so a browser can't read it directly.
  // Its URLs carry the original IPFS address (base64 in the path); fetch that from gateways that allow browsers.
  const IPFS_GATEWAYS = ["https://magic.decentralized-content.com/ipfs/", "https://ipfs.filebase.io/ipfs/", "https://gateway.pinata.cloud/ipfs/"];
  // the IPFS path (cid[/file]) behind a Zora avatar URL, if there is one
  function ipfsPathOf(url) {
    const ipfs = url.match(/^ipfs:\/\/(?:ipfs\/)?(.+)$/i) || url.match(/\/ipfs\/([^?#]+)/i);
    if (ipfs) return ipfs[1];
    const b64 = url.match(/choicecdn\.com\/.*\/([A-Za-z0-9+/_-]{20,}={0,2})$/);
    if (b64) {
      try {
        const orig = atob(b64[1].replace(/-/g, "+").replace(/_/g, "/"));
        const m = orig.match(/\/ipfs\/([^?#]+)/i) || orig.match(/^ipfs:\/\/([^?#]+)/i);
        if (m) return m[1];
      } catch (_) {}
    }
    return null;
  }
  function imageCandidates(url) {
    const out = [url];
    let cidPath = null;
    const ipfs = url.match(/^ipfs:\/\/(?:ipfs\/)?(.+)$/i) || url.match(/\/ipfs\/(.+)$/i);
    if (ipfs) cidPath = ipfs[1];
    const b64 = url.match(/choicecdn\.com\/.*\/([A-Za-z0-9+/_-]{20,}={0,2})$/);
    if (!cidPath && b64) {
      try {
        const orig = atob(b64[1].replace(/-/g, "+").replace(/_/g, "/"));
        if (/^https?:\/\//.test(orig)) out.push(orig);
        const m = orig.match(/\/ipfs\/(.+)$/i) || orig.match(/^ipfs:\/\/(.+)$/i);
        if (m) cidPath = m[1];
      } catch (_) {}
    }
    if (cidPath) IPFS_GATEWAYS.forEach((g) => out.push(g + cidPath));
    return [...new Set(out)].filter((u) => !/^ipfs:/i.test(u));
  }
  async function fetchImage(u) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(u, { mode: "cors", signal: ctl.signal });
      if (!r.ok) throw new Error(r.status);
      const b = await r.blob();
      if (!b.size || (b.type && !b.type.startsWith("image/"))) throw new Error("not an image");
      return b;
    } finally { clearTimeout(timer); }
  }
  async function imageBlob() {
    if (imageFile) return imageFile;
    const url = f("image").value.trim();
    if (!url) throw new Error("Add a token image: upload one, or detect your Zora profile to use its avatar.");
    for (const u of imageCandidates(url)) {
      try { return await fetchImage(u); } catch (e) { console.warn("image source failed:", u, e.message || e); }
    }
    throw new Error("Couldn't download the image from that URL. Please upload the image file instead (Upload image).");
  }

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
    $("pc-snipe").textContent = f("antiSnipe").value === "on" ? "On · " + winLabel(Number(f("antiSnipeDuration").value)) : "Off";
    const buy = Number(f("firstBuy").value);
    $("pc-buy").textContent = buy > 0 ? `${buy} ${f("pair").value} first buy` : "No first buy";
    $("pc-supply").textContent = fmtSupply(supplyVal());
    const url = imageObjUrl && imageFile ? imageObjUrl : f("image").value.trim();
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
    if (!imageFile) set("image", p.avatar);
    set("description", p.bio && p.bio.slice(0, 600));
    set("twitter", p.twitter && "https://x.com/" + p.twitter);
    set("website", p.website && (/^https?:/.test(p.website) ? p.website : "https://" + p.website));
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

  // ---- wallet (picker lives in js/wallet.js) ----
  function setConnected(addr) {
    const first = document.querySelector(".split-row .sp-addr");
    if (addr && first && !first.value) first.value = addr;
  }
  // Pick a wallet (or reuse the connected one), then hand it to Montra, which switches it to Elysium
  async function connectWallet() {
    const w = await ZomoWallet.ensure();
    if (!M) M = await window.montraReady;
    const addr = await M.connect(w.provider);
    setConnected(addr);
    return addr;
  }
  window.addEventListener("zomo:wallet", (e) => setConnected(e.detail.account));
  ZomoWallet.ready.then(() => setConnected(ZomoWallet.state.account));

  // ---- init ----
  f("pair").value = "MONTRA";
  renderPairs();
  pickPair("MONTRA");
  pickRoute("holders");
  const handle = (qs.get("handle") || "").replace(/^@/, "");
  if (handle) {
    fill({ handle, name: qs.get("name") || handle, avatar: qs.get("avatar") || "" }, false);
    detect(true);
  }
  updatePreview();

  window.montraReady.then((m) => {
    M = m;
    const live = M.quotes.map((q) => q.label).filter((s) => M.feesFor(s).length);
    pairList = MAIN.filter((s) => live.includes(s)).concat(live.filter((s) => !MAIN.includes(s)));
    if (!pairList.includes(f("pair").value)) f("pair").value = pairList[0];
    renderPairs();
    pickPair(f("pair").value);
    $("launch-fee").textContent = M.launchFee === 0n ? "free" : `${Number(M.launchFee) / 1e18} HYPE`;
  }).catch(() => {
    $("launch-note").innerHTML = 'Couldn\'t reach Montra right now, so launching from here is unavailable. You can still <a href="https://montramarkets.xyz/launch" target="_blank" rel="noopener">launch on montramarkets.xyz</a>.';
  });

  // ---- launch ----
  const modal = $("modal");
  function resetSteps() {
    document.querySelectorAll("#m-steps li").forEach((li) => { li.className = ""; li.hidden = false; });
    $("m-err").hidden = true;
    $("m-actions").innerHTML = "";
    $("m-orb").hidden = false;
    $("m-title").textContent = "Launching on Montra…";
  }
  function onStep(key, state, info) {
    const li = document.querySelector(`#m-steps li[data-k="${key}"]`);
    if (!li) return;
    if (state === "skip") { li.hidden = true; return; }
    li.className = state;
  }
  function closeModal() { modal.hidden = true; $("launch-btn").disabled = false; }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("err");
    const data = Object.fromEntries(new FormData(form));
    data.symbol = (data.symbol || "").toUpperCase().replace(/^\$/, "").trim();
    data.handle = (data.handle || "").replace(/^@/, "").trim();
    const isAddr = (a) => /^0x[a-fA-F0-9]{40}$/.test(a);

    const problems = [];
    if (!data.name) problems.push("Token name is required.");
    if (!/^[A-Z0-9]{1,16}$/.test(data.symbol)) problems.push("Symbol must be 1–16 letters or numbers.");
    if (!imageFile && !f("image").value.trim()) problems.push("Add a token image (upload one or detect your Zora profile).");
    if (supplyVal() < 1e9 || supplyVal() > 1e15) problems.push("Supply must be between one billion and one quadrillion.");
    if (data.feeRoute === "creator" && data.wallet && !isAddr(data.wallet)) problems.push("Fee wallet is not a valid address.");
    let split = [];
    if (data.feeRoute === "split") {
      split = splitData();
      if (split.length < 2 || split.length > 4) problems.push("A split needs two to four recipients.");
      if (split.filter((r) => !r.to).length > 1) problems.push("Only one split recipient can be left empty (your wallet).");
      if (split.some((r) => r.to && !(isAddr(r.to) || r.to.toLowerCase() === "holders"))) problems.push("Each split recipient must be a 0x address, \"holders\", or empty for your wallet.");
      if (split.some((r) => r.pct <= 0)) problems.push("Each split share must be above 0%.");
      if (Math.abs(split.reduce((a, r) => a + r.pct, 0) - 100) > 0.001) problems.push("Split shares must add up to 100%.");
    }
    if (data.firstBuy && !(Number(data.firstBuy) >= 0)) problems.push("First buy must be a number.");
    if (!data.agree) problems.push("Please confirm you own this profile or have permission to tokenize it.");
    if (problems.length) { err.innerHTML = problems.map(esc).join("<br>"); err.hidden = false; return; }
    err.hidden = true;

    resetSteps();
    $("modal-sum").textContent = `${data.name} ($${data.symbol}) · ${data.pair} · ${data.fee}% fee · ${ROUTE_LABEL[data.feeRoute]}` +
      (Number(data.firstBuy) > 0 ? ` · first buy ${data.firstBuy} ${data.pair}` : "");
    modal.hidden = false;
    $("launch-btn").disabled = true;

    try {
      if (!M) M = await window.montraReady;
      // get the image first, so a failed download is reported on the image step, not the wallet one
      // A Zora avatar already lives on IPFS: name it directly instead of uploading a copy
      // (Montra's upload route is rate-limited). Uploaded files still go through the upload.
      const ipfsPath = !imageFile ? ipfsPathOf(f("image").value.trim()) : null;
      let blob = null;
      if (!ipfsPath) {
        onStep("image", "active");
        blob = await imageBlob();
        document.querySelector('#m-steps li[data-k="image"]').className = "";
      }
      onStep("wallet", "active");
      await connectWallet();
      split = split.map((r) => ({ ...r, to: r.to || M.account }));
      const res = await M.launch({
        name: data.name, symbol: data.symbol, description: data.description, imageBlob: blob,
        imageUri: ipfsPath ? "ipfs://" + ipfsPath : null,
        links: { website: data.website, twitter: data.twitter, telegram: data.telegram, discord: data.discord },
        pair: data.pair, feePct: Number(data.fee),
        snipeWindow: data.antiSnipe === "on" ? Number(data.antiSnipeDuration) : 0,
        supply: String(supplyVal()), route: data.feeRoute, feeWallet: data.wallet, split,
        firstBuy: data.firstBuy,
      }, onStep);

      $("m-orb").hidden = true;
      $("m-title").textContent = "🎉 Your token is live on Montra";
      $("m-actions").innerHTML = (res.url
        ? `<a class="btn glow full" href="${esc(res.url)}" target="_blank" rel="noopener">View ${esc(data.symbol)} on Montra →</a>`
        : `<a class="btn glow full" href="https://montramarkets.xyz/wallet/${esc(M.account.toLowerCase())}" target="_blank" rel="noopener">View your launches on Montra →</a>`) +
        `<button type="button" class="btn dark full" id="m-close">Close</button>`;
      $("m-close").onclick = closeModal;
      try { localStorage.setItem("zomo:lastLaunch", JSON.stringify({ token: res.token, symbol: data.symbol, at: Date.now() })); } catch (_) {}
    } catch (e2) {
      console.error(e2);
      const msg = M ? M.explain(e2) : e2.message;
      const active = document.querySelector("#m-steps li.active");
      if (active) active.className = "error";
      $("m-orb").hidden = true;
      $("m-title").textContent = "Launch not completed";
      $("m-err").textContent = msg;
      $("m-err").hidden = false;
      const bridge = e2.code === "funds" ? `<a class="btn glow full" href="https://montramarkets.xyz/bridge" target="_blank" rel="noopener">Get HYPE on Elysium →</a>` : "";
      $("m-actions").innerHTML = bridge +
        `<button type="button" class="btn ${bridge ? "dark" : "glow"} full" id="m-retry">Try again</button>` +
        `<button type="button" class="btn dark full" id="m-close">Close</button>`;
      $("m-retry").onclick = () => { closeModal(); form.requestSubmit(); };
      $("m-close").onclick = closeModal;
    }
  });
})();
