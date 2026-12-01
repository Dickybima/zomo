# Zomo — Tokenize your Zora profile

A static site for tokenizing Zora profiles and launching them on **Montra Markets** (Elysium network).

1. **Homepage (`index.html`)** — hero with app preview, feature grid, and a **Top profiles** table: Zora creators ranked by **followers** (highest count across their linked X, Farcaster, Instagram or TikTok accounts, via the Zora public API). Tabs: All / X / Farcaster. Each row has a **Tokenize** button.
2. **Tokenize → two-step form (`launch.html`)** — (1) Your profile: handle + **Detect**, which pulls name, avatar, bio, X, website and wallet from Zora; (2) Review and launch: token name, ticker, hook, avatar, Elysium wallet.
3. **Launch** — redirects to **https://montramarkets.xyz** with the form data as a query string
   (`?source=zomo&zora=<handle>&handle=…&displayName=…&bio=…&name=…&symbol=…&chain=elysium&image=…&description=…&website=…&twitter=…&wallet=…`).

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
