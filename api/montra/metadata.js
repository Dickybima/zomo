// Vercel Edge Function: forwards a token metadata document to Montra's upload API (see image.js for why).
export const config = { runtime: "edge" };

const UPSTREAM = "https://api.montramarkets.xyz/api/metadata";
const FIELDS = ["name", "symbol", "description", "image", "website", "twitter", "telegram", "discord"];
const MAX = 16 * 1024;

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async function handler(request) {
  if (request.method !== "POST") return json(405, { error: "POST only" });
  const text = await request.text();
  if (text.length > MAX) return json(413, { error: "Metadata too large." });
  let doc;
  try { doc = JSON.parse(text); } catch { return json(400, { error: "Send JSON." }); }
  if (!doc || typeof doc !== "object") return json(400, { error: "Send a JSON object." });
  // forward only the fields Montra's document takes
  const clean = {};
  for (const k of FIELDS) if (typeof doc[k] === "string" && doc[k]) clean[k] = doc[k].slice(0, 2000);
  try {
    const r = await fetch(UPSTREAM, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(clean) });
    return new Response(await r.text(), { status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/json", "cache-control": "no-store" } });
  } catch (e) {
    return json(502, { error: "Couldn't reach Montra's upload API." });
  }
}
