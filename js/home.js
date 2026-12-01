(function () {
  const cfg = window.ZOMO_CONFIG;
  const rows = document.getElementById("rows");
  const notice = document.getElementById("notice");
  const moreBtn = document.getElementById("more");
  let pool = [];
  let demo = false;
  let platform = "all";
  let limit = cfg.TOP_COUNT;

  const tokenizeHref = (p) =>
    "launch.html?" + new URLSearchParams({ handle: p.handle, name: p.name, avatar: p.avatar || "" });

  const countFor = (p) => (platform === "all" ? p.topFollowers : (p.followers[platform] || {}).count || 0);
  const platformFor = (p) => (platform === "all" ? p.topPlatform : platform);

  function ranked() {
    return pool.filter((p) => countFor(p) > 0).sort((a, b) => countFor(b) - countFor(a));
  }

  function row(p, i) {
    const pf = platformFor(p);
    return `
      <div class="tr">
        <span class="mono muted">${i + 1}</span>
        <a class="who" href="https://zora.co/@${encodeURIComponent(p.handle)}" target="_blank" rel="noopener">
          ${avatarHTML(p, "av")}
          <span class="grow"><b>${esc(p.name)}</b><small class="muted"><i class="z">Z</i>@${esc(p.handle)}${p.demo ? ' <em class="tagx">Demo</em>' : ""}</small></span>
        </a>
        <span class="mono">${fmtNum(countFor(p))}</span>
        <span class="hide-m pf-cell">${platformBadge(pf)}<span class="muted">${esc(PLATFORM_LABEL[pf] || "—")}</span></span>
        <a class="btn dark sm" href="${esc(tokenizeHref(p))}">Tokenize</a>
      </div>`;
  }

  function renderTable() {
    const list = ranked();
    if (!list.length) {
      rows.innerHTML = Array.from({ length: 10 }, () => '<div class="tr skel"></div>').join("");
      moreBtn.hidden = true;
      return;
    }
    rows.innerHTML = list.slice(0, limit).map(row).join("");
    moreBtn.hidden = list.length <= limit || limit >= cfg.TOP_COUNT_MORE;
    notice.hidden = !demo;
  }

  function renderSide() {
    const list = pool.filter((p) => p.topFollowers > 0).sort((a, b) => b.topFollowers - a.topFollowers);
    document.getElementById("pv-list").innerHTML = list.slice(0, 7).map((p, i) => `
      <a class="pv-item${i === 0 ? " on" : ""}" href="${esc(tokenizeHref(p))}">
        ${avatarHTML(p, "av xs")}
        <span class="grow"><b>${esc(p.name)}</b><small class="muted">@${esc(p.handle)}</small></span>
        <span class="mono muted">${fmtNum(p.topFollowers)}</span>
      </a>`).join("");

    const first = list[0];
    if (first) {
      document.getElementById("det-row").innerHTML = `
        ${avatarHTML(first, "av")}
        <div class="grow"><b>${esc(first.name)}</b><small class="muted">@${esc(first.handle)} · ${fmtNum(first.topFollowers)} followers</small></div>
        <span class="badge">Detected</span>`;
    }
    const top = list.slice(0, cfg.TOP_COUNT_MORE);
    document.getElementById("stat-reach").textContent = fmtNum(top.reduce((a, p) => a + p.topFollowers, 0));
    document.getElementById("stat-count").textContent = pool.length;
    document.getElementById("stat-avatars").innerHTML = list.slice(0, 6).map((p) => avatarHTML(p, "av xs")).join("");
  }

  function update(list) {
    pool = list;
    renderTable();
    renderSide();
  }

  function drawCandles() {
    const svg = document.getElementById("candles");
    const W = 560, H = 260, n = 56, w = W / n;
    let v = 40, out = "";
    const pts = [];
    for (let i = 0; i < n; i++) {
      const o = v;
      v = Math.max(10, v + Math.sin(i * 0.7) * 6 + (i < 44 ? 4.2 : -0.5) + ((i * 13) % 7) - 3);
      const c = v, hi = Math.max(o, c) + 4 + (i % 3) * 2, lo = Math.min(o, c) - 4 - (i % 4);
      pts.push({ o, c, hi, lo });
    }
    const max = Math.max(...pts.map((p) => p.hi)), min = Math.min(...pts.map((p) => p.lo));
    const y = (val) => H - 30 - ((val - min) / (max - min)) * (H - 50);
    pts.forEach((p, i) => {
      const x = i * w + w / 2, up = p.c >= p.o, col = up ? "#34d399" : "#f43f5e";
      out += `<line x1="${x}" x2="${x}" y1="${y(p.hi)}" y2="${y(p.lo)}" stroke="${col}" stroke-width="1"/>`;
      out += `<rect x="${x - w * 0.32}" y="${Math.min(y(p.o), y(p.c))}" width="${w * 0.64}" height="${Math.max(2, Math.abs(y(p.o) - y(p.c)))}" fill="${col}" rx="1"/>`;
      out += `<rect x="${x - w * 0.32}" y="${H - 14 - (i % 5) * 2 - 4}" width="${w * 0.64}" height="${(i % 5) * 2 + 4}" fill="${col}" opacity=".35"/>`;
    });
    out += `<line x1="0" x2="${W}" y1="${y(max) + 4}" y2="${y(max) + 4}" stroke="#34d399" stroke-dasharray="3 4" opacity=".6"/>`;
    svg.innerHTML = out;
  }

  document.querySelectorAll(".sec-head .seg button").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".sec-head .seg button").forEach((x) => x.classList.toggle("on", x === b));
      platform = b.dataset.pf;
      limit = cfg.TOP_COUNT;
      renderTable();
    })
  );
  moreBtn.addEventListener("click", () => { limit = cfg.TOP_COUNT_MORE; renderTable(); });

  drawCandles();
  renderTable();
  ZoraAPI.creatorPool(update).then((list) => {
    if (!list.some((p) => p.topFollowers > 0)) {
      demo = true;
      notice.textContent = "Live Zora data is unavailable right now — showing demo data.";
      update(ZoraAPI.DEMO);
    }
  });
})();
