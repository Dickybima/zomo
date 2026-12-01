(function () {
  const qs = new URLSearchParams(location.search);
  const form = document.getElementById("form");
  const box = document.getElementById("profile");
  const f = (n) => form.elements[n];

  function renderProfile(p) {
    if (!p || !p.handle) { box.innerHTML = ""; return; }
    box.innerHTML = `
      ${avatarHTML(p, "av lg")}
      <div><strong>${esc(p.name || p.handle)}</strong><span>@${esc(p.handle)}</span>
      ${p.bio ? `<p class="muted">${esc(p.bio)}</p>` : ""}</div>
      <a class="btn ghost sm" href="https://zora.co/@${encodeURIComponent(p.handle)}" target="_blank" rel="noopener">Lihat di Zora ↗</a>`;
  }

  function prefill(p) {
    if (!f("handle").value) f("handle").value = p.handle || "";
    if (!f("name").value && p.name) f("name").value = p.name;
    if (!f("symbol").value && p.handle) f("symbol").value = p.handle.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase();
    if (!f("image").value && p.avatar) f("image").value = p.avatar;
    if (!f("description").value && p.bio) f("description").value = p.bio.slice(0, 500);
  }

  const handle = (qs.get("handle") || "").replace(/^@/, "");
  if (handle) {
    const p = { handle, name: qs.get("name") || handle, avatar: qs.get("avatar") || "" };
    renderProfile(p);
    prefill(p);
    ZoraAPI.profile(handle).then((full) => {
      if (full) { renderProfile(full); prefill(full); }
    }).catch(() => {});
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = document.getElementById("err");
    const data = Object.fromEntries(new FormData(form));
    data.symbol = (data.symbol || "").toUpperCase().trim();
    data.handle = (data.handle || "").replace(/^@/, "").trim();

    const problems = [];
    if (!data.handle) problems.push("Handle Zora wajib diisi.");
    if (!data.name) problems.push("Nama token wajib diisi.");
    if (!/^[A-Z0-9]{2,10}$/.test(data.symbol)) problems.push("Simbol harus 2–10 huruf/angka.");
    if (data.wallet && !/^0x[a-fA-F0-9]{40}$/.test(data.wallet)) problems.push("Alamat wallet tidak valid.");
    if (!data.agree) problems.push("Centang persetujuan kepemilikan.");
    if (problems.length) { err.innerHTML = problems.map(esc).join("<br>"); err.hidden = false; return; }
    err.hidden = true;

    delete data.agree;
    const params = new URLSearchParams({ source: "zomo", zora: data.handle });
    Object.entries(data).forEach(([k, v]) => v && params.set(k, v));
    const target = ZOMO_CONFIG.LAUNCH_URL + "/?" + params.toString();

    try { localStorage.setItem("zomo:last", JSON.stringify(data)); } catch (_) {}

    document.getElementById("modal-sum").textContent = `${data.name} ($${data.symbol}) · @${data.handle}`;
    const go = document.getElementById("go");
    go.href = target;
    document.getElementById("modal").hidden = false;
    setTimeout(() => (location.href = target), 1800);
  });
})();
