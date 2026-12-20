export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > 4000) {
    return res.status(413).json({ error: "Request is too large." });
  }
  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (!query) return res.status(400).json({ error: "Enter a research question first." });
  if (query.length > 600) return res.status(400).json({ error: "Keep research questions under 600 characters." });

  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) return res.status(503).json({ error: "Live research is not configured." });

  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query,
        search_depth: "advanced",
        topic: "general",
        max_results: 5,
        include_answer: false,
        include_raw_content: false
      }),
      signal: AbortSignal.timeout(20000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ error: "The research provider returned an error." });

    const sources = (Array.isArray(data.results) ? data.results : []).slice(0, 5).map((item) => ({
      title: String(item.title || "Source").slice(0, 180),
      url: String(item.url || "").slice(0, 2048),
      content: String(item.content || "").slice(0, 2500),
      publishedDate: item.published_date ? String(item.published_date).slice(0, 40) : null
    })).filter((item) => {
      try {
        const url = new URL(item.url);
        return ["http:", "https:"].includes(url.protocol) && Boolean(item.content);
      } catch {
        return false;
      }
    });
    if (!sources.length) return res.status(404).json({ error: "No useful sources were found. Try a more specific query." });
    return res.status(200).json({ sources, query });
  } catch (_) {
    return res.status(502).json({ error: "Live research is temporarily unavailable." });
  }
}
