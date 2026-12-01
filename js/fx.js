// Visual effects: scroll reveal, card spotlight, live trade ticker
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Reveal on scroll
  const els = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach((el, i) => { el.style.setProperty("--rd", (i % 3) * 80 + "ms"); io.observe(el); });
  }

  // Spotlight that follows the cursor on cards
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".tile, .how-card, .panel, .opt");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", e.clientX - r.left + "px");
    card.style.setProperty("--my", e.clientY - r.top + "px");
  });

  // Nav shadow on scroll
  const nav = document.querySelector(".nav");
  const onScroll = () => nav && nav.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Fake live trades ticker in the preview window
  const trades = document.querySelector(".trades");
  if (trades && !reduce) {
    const hex = () => Math.random().toString(16).slice(2, 4);
    setInterval(() => {
      const up = Math.random() > 0.3;
      const amt = (Math.random() * (up ? 3 : 1.6) + 0.05).toFixed(2);
      const row = document.createElement("div");
      row.className = "new";
      row.innerHTML = `<span>0x${hex()}…${hex()}${hex()}</span><b class="${up ? "up" : "down"}">${up ? "+" : "−"}${amt}</b>`;
      trades.prepend(row);
      while (trades.children.length > 5) trades.lastElementChild.remove();
    }, 1800);
  }
})();
