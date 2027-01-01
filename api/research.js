export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (req.headers?.["sec-fetch-site"] === "cross-site") return res.status(403).json({ error: "Cross-site requests are not allowed." });

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  let bodyBytes;
  try { bodyBytes = Buffer.byteLength(JSON.stringify(body), "utf8"); }
  catch { return res.status(400).json({ error: "Invalid request body." }); }
  if (bodyBytes > 5000) return res.status(413).json({ error: "Request is too large." });
  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (!query) return res.status(400).json({ error: "Enter a research question first." });
  if (query.length > 800) return res.status(400).json({ error: "Keep research questions under 800 characters." });

  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) return res.status(503).json({ error: "Live research is not configured." });

  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query,
        search_depth: "basic",
        topic: "general",
        max_results: 5,
        include_answer: false,
        include_raw_content: false
      }),
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) return res.status(502).json({ error: "The research provider could not complete the request." });
    const data = await response.json().catch(() => ({}));
    const sources = (Array.isArray(data?.results) ? data.results : []).slice(0, 25).filter(item => item && typeof item === "object" && !Array.isArray(item)).map((item) => {
      let url = "";
      try {
        const parsed = new URL(typeof item.url === "string" ? item.url : "");
        if ((parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password && parsed.href.length <= 2048) url = parsed.href;
      } catch {}
      return {
        title: typeof item.title === "string" ? item.title.trim().slice(0, 240) : "Source",
        url,
        content: typeof item.content === "string" ? item.content.trim().slice(0, 3000) : "",
        publishedDate: typeof item.published_date === "string" ? item.published_date.slice(0, 40) : null
      };
    }).filter((item) => item.url && item.content).slice(0, 5);
    if (!sources.length) return res.status(404).json({ error: "No useful sources were found. Try a more specific query." });
    return res.status(200).json({ sources, query });
  } catch {
    return res.status(502).json({ error: "Live research is temporarily unavailable." });
  }
}
