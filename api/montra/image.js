// Vercel Edge Function: forwards a token image to Montra's upload API.
// Montra's upload routes only allow its own site as a browser origin (CORS), but accept direct
// server-side calls (see https://montramarkets.xyz/docs/build#launch-a-token), so the browser posts here.
export const config = { runtime: "edge" };

const UPSTREAM = "https://api.montramarkets.xyz/api/metadata/image";
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX = 2 * 1024 * 1024; // Montra's own limit

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async function handler(request) {
  if (request.method !== "POST") return json(405, { error: "POST only" });
  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES.includes(type)) return json(415, { error: "Use a PNG, JPEG, WebP or GIF image." });
  const body = await request.arrayBuffer();
  if (!body.byteLength) return json(400, { error: "Empty image." });
  if (body.byteLength > MAX) return json(413, { error: "Image is larger than 2 MB." });
  try {
    const r = await fetch(UPSTREAM, { method: "POST", headers: { "content-type": type }, body });
    return new Response(await r.text(), { status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/json", "cache-control": "no-store" } });
  } catch (e) {
    return json(502, { error: "Couldn't reach Montra's upload API." });
  }
}
