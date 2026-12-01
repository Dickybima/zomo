# Zomo — Tokenize your Zora profile

A static site for tokenizing Zora profiles and launching them on **Montra Markets** (Elysium network).

1. **Homepage (`index.html`)** — hero with app preview, feature grid, and a **Top profiles** table: Zora creators ranked by **followers** (highest count across their linked X, Farcaster, Instagram or TikTok accounts, via the Zora public API). Tabs: All / X / Farcaster. Each row has a **Tokenize** button.
2. **Tokenize → launch form (`launch.html`)**, mirroring Montra's own launch settings:
   1. **Your profile** — Zora handle + **Detect** (name, avatar, bio, X, website, wallet from Zora).
   2. **Identity** — token image, name (48), symbol (16), description (600), website / X / Telegram / Discord.
   3. **The market** — pair (MONTRA, KNTQ, HYPE, plus index/stock/leveraged markets) and supply (1B–1 quadrillion).
   4. **Fees** — who earns them (Holders / You / Split between 2–4 recipients) and fee per trade (1, 2, 3, 5, 10%) with the per-trade breakdown from Montra's docs.
   5. **Anti-snipe** (optional) — off/on, falling to the trade fee over 5s–30m.
   6. **First buy / dev buy** (optional) — amount in the paired asset.
   A live preview card summarises the launch.
3. **Launch** — redirects to **https://montramarkets.xyz/launch** with everything as a query string:
   `source, zora, chain=elysium, handle, displayName, bio, image, name, symbol, description, website, twitter, telegram, discord, pair, supply, feeRoute (holders|creator|split), fee, wallet (creator route), split (addr:pct,…), antiSnipe, antiSnipeDuration, firstBuy`.

## Run locally

```bash
python3 -m http.server 8080
```

Open http://localhost:8080.

## Configuration

Edit `js/config.js`:

- `LAUNCH_URL` — launch destination (default `https://montramarkets.xyz`). Adjust the path/parameter names if Montra Markets expects a different format.
- `CREATOR_SOURCES` — which Zora explore lists (and how many 20-creator pages) make up the pool ranked by followers.
- `ZORA_API_KEY` — optional Zora API key for higher rate limits.

If the Zora API is unreachable, the homepage shows **Demo** data with a notice.

## Deploy

No build step — upload this folder to Vercel, Netlify, Cloudflare Pages or GitHub Pages.

> Zomo is an independent project and is not affiliated with Zora.
