// Zomo configuration
window.ZOMO_CONFIG = {
  // Montra Markets on Elysium: tokens are launched directly from the user's wallet through Montra's factory.
  MONTRA_API: "https://api.montramarkets.xyz",
  MONTRA_RPC: "https://rpc.montramarkets.xyz",
  MONTRA_CHAIN_ID: 99901,
  // Our relay for Montra's upload API (api/montra/*.js, deployed as Vercel Edge Functions).
  UPLOAD_RELAY: "/api/montra",
  MONTRA_REGISTRY: "0xF1E2FA75422F889e565F3142bdbf60B28dce2aa7", // the one hard-coded address; the rest is read from it
  // Optional Montra Builders code (register at https://montramarkets.xyz/builders/join).
  // When set, every launch is tagged (ERC-8021) and earns 25% of Montra's protocol fee on that token for 90 days.
  // The official $ZOMO token on Montra (Elysium). Anything else using the name is not ours.
  OFFICIAL_TOKEN: "0x591d9a84ccf279ef4c8e47ea33733baada488e2e",
  BUILDER_CODE: "zomo",
  // Tokens launched through Zomo that the site should not show in "Launched with Zomo" (lowercase addresses).
  // They still exist on-chain and on Montra; this only hides them here.
  HIDDEN_TOKENS: [
    "0xb4bcb537659218b3dc722a9e25f6290cb1169315", // $DOODLES, a test launch
  ],

  // Optional WalletConnect / Reown project id (free at https://cloud.reown.com).
  // When set, the wallet picker adds "WalletConnect" so any mobile wallet can connect by QR code.
  WALLETCONNECT_PROJECT_ID: "",

  // Zora public API (the same one used by @zoralabs/coins-sdk)
  ZORA_API: "https://api-sdk.zora.engineering",
  // Optional: your Zora API key for higher rate limits
  ZORA_API_KEY: "",

  // Where the creator pool comes from (20 creators per page). It is then ranked by followers.
  CREATOR_SOURCES: [
    { listType: "MOST_VALUABLE_CREATORS", pages: 5 },
    { listType: "TOP_VOLUME_CREATORS_24H", pages: 2 },
  ],

  // Rows shown in the Top profiles table before "Show more"
  TOP_COUNT: 10,
  TOP_COUNT_MORE: 50,
};
