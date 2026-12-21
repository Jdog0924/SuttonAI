// Vercel image backend (Cloudflare Workers AI, FLUX.1 schnell).
// Requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in server-only env.
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1500) : "";
  if (!prompt) return res.status(400).json({ error: "No prompt" });

  const id = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!id || !token) return res.status(503).json({ error: "Image service is not configured." });

  try {
    const response = await fetch(
      "https://api.cloudflare.com/client/v4/accounts/" +
        encodeURIComponent(id) +
        "/ai/run/@cf/black-forest-labs/flux-1-schnell",
      {
        method: "POST",
        headers: {
          authorization: "Bearer " + token,
          "content-type": "application/json",
        },
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(45000),
      },
    );

    if (!response.ok) {
      return res.status(502).json({ error: "The image provider could not complete the request." });
    }

    const type = (response.headers.get("content-type") || "").split(";")[0].toLowerCase();
    let base64 = "";
    let mime = "image/png";

    if (["image/png", "image/jpeg", "image/webp"].includes(type)) {
      const declaredLength = Number(response.headers.get("content-length"));
      if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
        return res.status(502).json({ error: "The generated image exceeded the allowed size." });
      }

      const bytes = await response.arrayBuffer();
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
        return res.status(502).json({ error: "The generated image was empty or too large." });
      }
      mime = type;
      base64 = Buffer.from(bytes).toString("base64");
    } else if (type === "application/json" || type.endsWith("+json")) {
      const data = await response.json().catch(() => null);
      const candidate = data?.result?.image;
      if (data?.success === false || typeof candidate !== "string") {
        return res.status(502).json({ error: "The image provider returned an invalid response." });
      }
      const normalized = candidate.replace(/^data:image\/(?:png|jpeg|webp);base64,/i, "");
      if (
        normalized.length === 0 ||
        normalized.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 4 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)
      ) {
        return res.status(502).json({ error: "The image provider returned an invalid or oversized image." });
      }
      const decoded = Buffer.from(normalized, "base64");
      if (decoded.byteLength === 0 || decoded.byteLength > MAX_IMAGE_BYTES) {
        return res.status(502).json({ error: "The image provider returned an invalid or oversized image." });
      }
      base64 = decoded.toString("base64");
    } else {
      return res.status(502).json({ error: "The image provider returned an unsupported content type." });
    }

    res.setHeader("Cache-Control", "no-store, max-age=0");
    return res.status(200).json({ image: "data:" + mime + ";base64," + base64 });
  } catch (_) {
    return res.status(502).json({ error: "Image generation is temporarily unavailable." });
  }
}
