(function () {
  const rows = document.getElementById("rows");
  const notice = document.getElementById("notice");
  const moreBtn = document.getElementById("more");
  const cache = {};
  let current = "MOST_VALUABLE_CREATORS";
  let showAll = false;

  const tokenizeHref = (p) =>
    "launch.html?" + new URLSearchParams({ handle: p.handle, name: p.name, avatar: p.avatar || "" });

  async function getList(list) {
    if (cache[list]) return cache[list];
    try {
      const items = await ZoraAPI.topProfiles(list, ZOMO_CONFIG.TOP_COUNT);
      if (!items.length) throw new Error("kosong");
      return (cache[list] = { items, demo: false });
    } catch (e) {
      console.warn(e);
      return { items: ZoraAPI.DEMO, demo: true };
    }
  }

  function row(p, i) {
    return `
      <div class="tr">
        <span class="mono muted">${i + 1}</span>
        <a class="who" href="https://zora.co/@${encodeURIComponent(p.handle)}" target="_blank" rel="noopener">
          ${avatarHTML(p, "av")}
          <span class="grow"><b>${esc(p.name)}</b><small class="muted"><i class="z">Z</i>@${esc(p.handle)}${p.demo ? ' <em class="tagx">Demo</em>' : ""}</small></span>
        </a>
        <span class="mono">${fmtUSD(p.marketCap)}</span>
        <span class="mono hide-m">${fmtUSD(p.volume24h)}</span>
        <span class="mono hide-m">${fmtNum(p.holders)}</span>
        <a class="btn dark sm" href="${esc(tokenizeHref(p))}">Tokenize</a>
      </div>`;
  }

  async function renderTable() {
    rows.innerHTML = Array.from({ length: 10 }, () => '<div class="tr skel"></div>').join("");
    const { items, demo } = await getList(current);
    notice.hidden = !demo;
    if (demo) notice.textContent = "Tidak bisa memuat data live dari Zora saat ini — menampilkan data demo.";
    const list = showAll ? items : items.slice(0, 10);
    rows.innerHTML = list.map(row).join("");
    moreBtn.hidden = showAll || items.length <= 10;
  }

  function renderPreview(items) {
    document.getElementById("pv-list").innerHTML = items.slice(0, 7).map((p, i) => `
      <a class="pv-item${i === 0 ? " on" : ""}" href="${esc(tokenizeHref(p))}">
        ${avatarHTML(p, "av xs")}
        <span class="grow"><b>${esc(p.name)}</b><small class="muted">@${esc(p.handle)}</small></span>
        <span class="mono muted">${fmtUSD(p.marketCap)}</span>
      </a>`).join("");

    const first = items[0];
    if (first) {
      document.getElementById("det-row").innerHTML = `
        ${avatarHTML(first, "av")}
        <div class="grow"><b>${esc(first.name)}</b><small class="muted">@${esc(first.handle)} · ${fmtNum(first.holders)} holders</small></div>
        <span class="badge">Terdeteksi</span>`;
    }
    const sumM = items.reduce((a, p) => a + p.marketCap, 0);
    const sumH = items.reduce((a, p) => a + p.holders, 0);
    document.getElementById("stat-mcap").textContent = fmtUSD(sumM);
    document.getElementById("stat-holders").textContent = fmtNum(sumH);
    document.getElementById("stat-avatars").innerHTML = items.slice(0, 6).map((p) => avatarHTML(p, "av xs")).join("");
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
      current = b.dataset.list;
      renderTable();
    })
  );
  moreBtn.addEventListener("click", () => { showAll = true; renderTable(); });
  document.querySelectorAll("[data-full]").forEach((a) => a.addEventListener("click", () => { showAll = true; renderTable(); }));

  drawCandles();
  renderTable();
  getList("MOST_VALUABLE_CREATORS").then((r) => renderPreview(r.items));
})();
