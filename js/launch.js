(function () {
  const qs = new URLSearchParams(location.search);
  const form = document.getElementById("form");
  const f = (n) => form.elements[n];
  const det = document.getElementById("det");

  function avPrevRef() {
    const cur = document.getElementById("av-prev");
    const url = f("image").value.trim();
    const name = f("name").value || f("handle").value;
    const initial = esc((name || "?").charAt(0).toUpperCase());
    cur.outerHTML = url
      ? `<img id="av-prev" class="av lg" src="${esc(url)}" alt="" onerror="this.outerHTML='<div id=&quot;av-prev&quot; class=&quot;av lg ph&quot;>${initial}</div>'">`
      : `<div id="av-prev" class="av lg ph">${initial}</div>`;
  }

  function fill(p, overwrite) {
    const set = (k, v) => { if (v && (overwrite || !f(k).value)) f(k).value = v; };
    set("handle", p.handle);
    set("displayName", p.name);
    set("bio", p.bio);
    set("name", p.name);
    if (p.handle) set("symbol", p.handle.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase());
    set("image", p.avatar);
    set("description", p.bio && p.bio.slice(0, 120));
    set("twitter", p.twitter && "@" + p.twitter);
    set("website", p.website);
    set("wallet", p.wallet);
    avPrevRef();
  }

  function showDetected(p, ok) {
    det.hidden = false;
    det.innerHTML = ok
      ? `${avatarHTML(p, "av")}<div class="grow"><b>${esc(p.name)}</b><small class="muted">@${esc(p.handle)}${p.topFollowers ? " · " + fmtNum(p.topFollowers) + " followers on " + PLATFORM_LABEL[p.topPlatform] : ""}</small></div><span class="badge">Detected</span>`
      : `<div class="av ph">!</div><div class="grow"><b>Profile not found</b><small class="muted">Check the handle, or fill in the fields manually.</small></div><span class="badge off">Manual</span>`;
  }

  async function detect(overwrite) {
    const h = f("handle").value.trim().replace(/^@/, "");
    if (!h) return;
    const btn = document.getElementById("detect");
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

  document.getElementById("detect").addEventListener("click", () => detect(true));
  f("handle").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); detect(true); } });
  f("image").addEventListener("change", avPrevRef);

  // Prefill from the homepage
  const handle = (qs.get("handle") || "").replace(/^@/, "");
  if (handle) {
    fill({ handle, name: qs.get("name") || handle, avatar: qs.get("avatar") || "" }, false);
    detect(true);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = document.getElementById("err");
    const data = Object.fromEntries(new FormData(form));
    data.symbol = (data.symbol || "").toUpperCase().replace(/^\$/, "").trim();
    data.handle = (data.handle || "").replace(/^@/, "").trim();

    const problems = [];
    if (!data.handle) problems.push("Zora handle is required.");
    if (!data.name) problems.push("Token name is required.");
    if (!/^[A-Z0-9]{2,10}$/.test(data.symbol)) problems.push("Ticker must be 2–10 letters or numbers.");
    if (data.wallet && !/^0x[a-fA-F0-9]{40}$/.test(data.wallet)) problems.push("Wallet address is not valid.");
    if (!data.agree) problems.push("Please confirm you own this profile.");
    if (problems.length) { err.innerHTML = problems.map(esc).join("<br>"); err.hidden = false; return; }
    err.hidden = true;

    delete data.agree;
    const params = new URLSearchParams({ source: "zomo", zora: data.handle });
    Object.entries(data).forEach(([k, v]) => v && params.set(k, v));
    const target = ZOMO_CONFIG.LAUNCH_URL.replace(/\/$/, "") + "/?" + params.toString();

    document.getElementById("modal-sum").textContent = `${data.name} ($${data.symbol}) · @${data.handle} · Elysium`;
    document.getElementById("go").href = target;
    document.getElementById("modal").hidden = false;
    setTimeout(() => (location.href = target), 1800);
  });
})();
