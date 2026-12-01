# Zomo — Tokenize Zora Profile

Situs statis untuk men-tokenize profil Zora:

1. **Halaman utama (`index.html`)** — menampilkan top profil Zora (market cap, volume 24 jam, terbaru) dari Zora public API, plus kolom pencarian handle.
2. **Klik profil → formulir (`launch.html`)** — data profil (nama, avatar, bio) otomatis terisi; pengguna melengkapi nama token, simbol, supply, jaringan, dll.
3. **Luncurkan** — formulir mengarahkan ke **https://montramarkets.xyz** (jaringan **Elysium**) dengan data token sebagai query string
   (`?source=zomo&zora=<handle>&handle=…&name=…&symbol=…&supply=…&chain=elysium&image=…&description=…&website=…&twitter=…&wallet=…`).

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
