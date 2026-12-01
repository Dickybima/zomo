// Zomo configuration
window.ZOMO_CONFIG = {
  // Token launch destination: Montra Markets (Elysium network). Form data is sent as a query string.
  LAUNCH_URL: "https://montramarkets.xyz",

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
