# Zomo — Tokenize Zora Profile

Situs statis untuk men-tokenize profil Zora:

1. **Halaman utama (`index.html`)** — hero + preview aplikasi, grid fitur, tabel **Top profil** Zora (market cap / volume 24j / terbaru, data live dari Zora public API) dengan tombol **Tokenize**, CTA, dan footer.
2. **Klik Tokenize → formulir dua langkah (`launch.html`)** — (1) Profil: handle + tombol Deteksi yang mengambil nama, avatar, bio, X, website, dan wallet dari Zora; (2) Review & launch: nama token, ticker, hook, avatar, wallet Elysium.
3. **Luncurkan** — formulir mengarahkan ke **https://montramarkets.xyz** (jaringan **Elysium**) dengan data token sebagai query string
   (`?source=zomo&zora=<handle>&handle=…&displayName=…&bio=…&name=…&symbol=…&chain=elysium&image=…&description=…&website=…&twitter=…&wallet=…`).

## Menjalankan lokal

```bash
python3 -m http.server 8080
```

Buka http://localhost:8080.

## Konfigurasi

Ubah `js/config.js`:

- `LAUNCH_URL` — tujuan peluncuran (default `https://montramarkets.xyz`). Sesuaikan path/nama parameter jika Montra Markets memakai format lain.
- `ZORA_API_KEY` — opsional, API key Zora untuk rate limit lebih tinggi.

Jika Zora API tidak bisa diakses, halaman utama menampilkan data **Demo** dengan pemberitahuan.

## Deploy

Tanpa build step — upload folder ini ke Vercel, Netlify, Cloudflare Pages, atau GitHub Pages.

> Zomo adalah proyek independen dan tidak berafiliasi dengan Zora.
