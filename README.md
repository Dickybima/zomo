# Zomo — Tokenize your Zora profile

A static site for tokenizing Zora profiles and launching them on **Montra Markets** (Elysium network).

1. **Homepage (`index.html`)** — hero with app preview, feature grid, and a **Top profiles** table: Zora creators ranked by **followers** (highest count across their linked X, Farcaster, Instagram or TikTok accounts, via the Zora public API). Tabs: All / X / Farcaster. Each row has a **Tokenize** button.
2. **Tokenize → launch form (`launch.html`)**, mirroring Montra's own launch settings:
   1. **Your profile** — Zora handle + **Detect** (name, avatar, bio, X, website, wallet from Zora).
   2. **Identity** — token image, name (48), symbol (16), description (600), website / X / Telegram / Discord.
   3. **The market** — pair (MONTRA, KNTQ, HYPE, plus index/stock/leveraged markets) and supply (1B–1 quadrillion).
   4. **Fees** — who earns them (Holders / You / Split between 2–4 recipients) and fee per trade (1, 2, 3, 5, 10%) with the per-trade breakdown from Montra's docs.
   5. **Anti-snipe** (optional) — off/on, falling to the trade fee over 5s–30m.
   6. **First buy** (optional) — amount in the paired asset.
   A live preview card summarises the launch.
3. **Launch on Montra, directly from the user's wallet** (`js/montra.js`), following [Montra's build docs](https://montramarkets.xyz/docs/build#launch-a-token):
   1. Connect a wallet from the picker (`js/wallet.js`: installed wallets via EIP-6963, popular wallets with mobile deep links / install links, WalletConnect when configured) and switch it to **Elysium** (chain 99901) with the Montra RPC.
   2. Check the wallet has HYPE on Elysium for gas (and the first buy); otherwise point to Montra's bridge.
   3. Upload the token image and metadata to Montra's API (`/api/metadata/image`, `/api/metadata`).
   4. Pick the factory row (`configId`) matching pair + fee tier + anti-snipe window from the live menu (read via Multicall3, cached 30 min).
   5. For an ERC-20 pair with a first buy, `approve` the factory.
   6. Simulate, then send `LaunchFactory.launch(...)` — fee route: holders = `address(1)`, creator = sender (or a chosen wallet), split = 2–4 recipients summing to 10,000.
   7. Wait for the receipt, read `TokenLaunched` and link to `https://montramarkets.xyz/token/<address>`.

   The token, its locked pool and the first buy are created in that one transaction, so it shows up on Montra like any other launch.

4. **Portfolio (`portfolio.html`)** — after connecting a wallet: portfolio value, HYPE on Elysium, holdings, the wallet's launches, creator fees / holder rewards (claimed on Montra) and recent trades, from Montra's public API. `?address=0x…` shows any wallet read-only.

## Run locally

```bash
python3 -m http.server 8080
```

Open http://localhost:8080.

## Configuration

Edit `js/config.js`:

- `MONTRA_API`, `MONTRA_RPC`, `MONTRA_CHAIN_ID`, `MONTRA_REGISTRY` — Montra endpoints on Elysium. Only the registry address is hard-coded; the factory is read from it.
- `WALLETCONNECT_PROJECT_ID` — optional (free at https://cloud.reown.com). Adds **WalletConnect** (QR code) to the wallet picker so any mobile wallet can connect. The WalletConnect bundle (`js/vendor/walletconnect/`, Apache-2.0) is only downloaded when someone picks it.
- `OFFICIAL_TOKEN` — the official $ZOMO contract on Elysium (`0x591d9a84ccf279ef4c8e47ea33733baada488e2e`): shown with live stats on the homepage, in the nav and in every footer.
- `HIDDEN_TOKENS` — token addresses launched through Zomo to leave out of "Launched with Zomo" (they stay on-chain and on Montra).
- `BUILDER_CODE` — optional [Montra Builders](https://montramarkets.xyz/docs/builders) code. When set, each launch carries an ERC-8021 suffix and earns 25% of Montra's protocol fee on that token for 90 days.
- `CREATOR_SOURCES` — which Zora explore lists (and how many 20-creator pages) make up the pool ranked by followers.
- `ZORA_API_KEY` — optional Zora API key for higher rate limits.

If the Zora API is unreachable, the homepage shows **Demo** data with a notice.

## Deploy

No build step — `js/vendor/viem.js` is a pre-built bundle of [viem](https://viem.sh) 2.21.55 (MIT). Upload this folder to Vercel, Netlify, Cloudflare Pages or GitHub Pages.

> Zomo is an independent project and is not affiliated with Zora.
