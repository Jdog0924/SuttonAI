// Vercel image backend (Cloudflare Workers AI, FLUX.1 schnell).
// The provider credential is read only on the server and is never returned to the browser.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (JSON.stringify(body).length > 12000) return res.status(413).json({ error: "Request is too large." });
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return res.status(400).json({ error: "Enter an image prompt first." });
  if (prompt.length > 1500) return res.status(400).json({ error: "Keep image prompts under 1,500 characters." });

  const id = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!id || !token) return res.status(503).json({ error: "Image generation is not configured." });

  try {
    const response = await fetch(
      "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(id) + "/ai/run/@cf/black-forest-labs/flux-1-schnell",
      {
        method: "POST",
        headers: { authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(45000)
      }
    );
    if (!response.ok) return res.status(502).json({ error: "The image provider could not complete the request." });

    const type = (response.headers.get("content-type") || "").split(";")[0].toLowerCase();
    let base64 = "";
    let mime = "image/png";
    if (["image/png", "image/jpeg", "image/webp"].includes(type)) {
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 8 * 1024 * 1024) {
        return res.status(502).json({ error: "The image provider returned an unsupported image size." });
      }
      base64 = bytes.toString("base64");
      mime = type;
    } else {
      const data = await response.json().catch(() => null);
      const candidate = data?.result?.image;
      if (data?.success === false || typeof candidate !== "string" || candidate.length > 12 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(candidate)) {
        return res.status(502).json({ error: "The image provider returned an invalid response." });
      }
      base64 = candidate;
    }
    if (!base64) return res.status(502).json({ error: "The image provider returned no image." });
    return res.status(200).json({ image: "data:" + mime + ";base64," + base64 });
  } catch {
    return res.status(502).json({ error: "Image generation is temporarily unavailable." });
  }
}
