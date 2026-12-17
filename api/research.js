export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.TAVILY_API_KEY;
  if (!key) return res.status(503).json({ error: "Live research is not configured yet. Add TAVILY_API_KEY to the Vercel environment variables." });
  const query = typeof req.body?.query === "string" ? req.body.query.trim().slice(0, 800) : "";
  if (!query) return res.status(400).json({ error: "Enter a research question first." });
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
      signal: AbortSignal.timeout(30000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ error: data?.detail || data?.message || "The research provider returned an error." });
    const sources = (Array.isArray(data.results) ? data.results : []).slice(0, 5).map((item) => ({
      title: String(item.title || "Source").slice(0, 240),
      url: String(item.url || ""),
      content: String(item.content || "").slice(0, 4000),
      publishedDate: item.published_date ? String(item.published_date).slice(0, 40) : null
    })).filter((item) => /^https?:\/\//i.test(item.url) && item.content);
    if (!sources.length) return res.status(404).json({ error: "No useful sources were found. Try a more specific query." });
    return res.status(200).json({ sources, query });
  } catch (_) {
    return res.status(502).json({ error: "Live research is temporarily unavailable." });
  }
}
