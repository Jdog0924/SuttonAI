// Vercel image backend (Cloudflare Workers AI, FLUX.1 schnell).
// Provider credentials remain server-side and are never returned to the browser.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (req.headers?.["sec-fetch-site"] === "cross-site") return res.status(403).json({ error: "Cross-site requests are not allowed." });

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > 12000) {
    return res.status(413).json({ error: "Request is too large." });
  }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return res.status(400).json({ error: "Enter an image prompt first." });
  if (prompt.length > 1200) return res.status(400).json({ error: "Keep image prompts under 1,200 characters." });

  const id = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!id || !token) return res.status(503).json({ error: "Image generation is not configured." });
  if (!/^[a-z0-9_-]{8,128}$/i.test(id)) {
    return res.status(503).json({ error: "Image generation is not configured correctly." });
  }

  try {
    const r = await fetch(
      "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(id) + "/ai/run/@cf/black-forest-labs/flux-1-schnell",
      {
        method: "POST",
        headers: { authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(45000)
      }
    );
    const type = (r.headers.get("content-type") || "").split(";")[0].toLowerCase();
    let b64 = "";
    let mime = "image/png";

    if (type.startsWith("image/")) {
      if (!r.ok) return res.status(502).json({ error: "The image provider returned an error." });
      if (!["image/png", "image/jpeg", "image/webp"].includes(type)) {
        return res.status(502).json({ error: "The image provider returned an unsupported image format." });
      }
      const length = Number(r.headers.get("content-length") || 0);
      if (length > 3_000_000) return res.status(502).json({ error: "The generated image is too large." });
      const bytes = await r.arrayBuffer();
      if (bytes.byteLength > 8_000_000) return res.status(502).json({ error: "The generated image is too large." });
      mime = type;
      b64 = Buffer.from(bytes).toString("base64");
    } else {
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.success === false) {
        return res.status(502).json({ error: "The image provider could not complete the request." });
      }
      b64 = typeof d?.result?.image === "string" ? d.result.image : "";
      mime = typeof d?.result?.mime_type === "string" ? d.result.mime_type : "image/png";
      if (!["image/png", "image/jpeg", "image/webp"].includes(mime)) {
        return res.status(502).json({ error: "The image provider returned an unsupported image format." });
      }
    }

    if (!b64 || b64.length > 4_100_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
      return res.status(502).json({ error: "The image provider returned an invalid or oversized image." });
    }
    return res.status(200).json({ image: "data:" + mime + ";base64," + b64 });
  } catch (_) {
    return res.status(502).json({ error: "Image generation is temporarily unavailable." });
  }
}
