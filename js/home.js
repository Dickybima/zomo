(function () {
  const grid = document.getElementById("grid");
  const notice = document.getElementById("notice");
  const cache = {};

  function skeleton() {
    grid.innerHTML = Array.from({ length: 8 }, () => '<div class="card skel"></div>').join("");
  }

  function card(p, i) {
    const ch = p.change24h;
    const chHTML = ch == null || !isFinite(ch) ? "" :
      `<span class="chg ${ch >= 0 ? "up" : "down"}">${ch >= 0 ? "▲" : "▼"} ${Math.abs(ch).toFixed(1)}%</span>`;
    const href = "launch.html?" + new URLSearchParams({ handle: p.handle, name: p.name, avatar: p.avatar || "", ref: p.address || "" });
    return `
      <a class="card" href="${esc(href)}">
        <span class="rank">#${i + 1}</span>
        ${avatarHTML(p, "av")}
        <div class="who">
          <strong>${esc(p.name)}</strong>
          <span>@${esc(p.handle)}${p.demo ? ' <em class="tag">Demo</em>' : ""}</span>
        </div>
        <dl class="stats">
          <div><dt>Market cap</dt><dd>${fmtUSD(p.marketCap)} ${chHTML}</dd></div>
          <div><dt>Vol 24j</dt><dd>${fmtUSD(p.volume24h)}</dd></div>
          <div><dt>Holders</dt><dd>${fmtNum(p.holders)}</dd></div>
        </dl>
        <span class="cta">Tokenize →</span>
      </a>`;
  }

  async function load(list) {
    skeleton();
    notice.hidden = true;
    let items;
    try {
      items = cache[list] || (cache[list] = await ZoraAPI.topProfiles(list, ZOMO_CONFIG.TOP_COUNT));
      if (!items.length) throw new Error("kosong");
    } catch (e) {
      console.warn(e);
      items = ZoraAPI.DEMO;
      notice.textContent = "Tidak bisa memuat data live dari Zora saat ini — menampilkan data demo.";
      notice.hidden = false;
    }
    grid.innerHTML = items.map(card).join("");
  }

  document.querySelectorAll(".tab").forEach((t) =>
    t.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === t));
      load(t.dataset.list);
    })
  );

  document.getElementById("search").addEventListener("submit", (e) => {
    e.preventDefault();
    const h = document.getElementById("q").value.trim().replace(/^@/, "");
    if (h) location.href = "launch.html?handle=" + encodeURIComponent(h);
  });

  load("MOST_VALUABLE_CREATORS");
})();
