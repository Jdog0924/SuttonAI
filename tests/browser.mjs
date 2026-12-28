import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
async function openModelControls(page) {
  const panel = page.locator(".modelbar");
  if (!(await panel.evaluate(element => element.open))) await panel.locator("summary").click();
  await page.locator("#model").waitFor();
}
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml"
};
let chatRequests = 0;
const receivedPayloads = [];
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url || "/", "http://127.0.0.1").pathname;
  if (pathname === "/api/status") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({
      providers: { groq: true, openai: false, nvidia: false, cloudflare: false, openrouter: false, gemini: false, anthropic: false },
      services: { research: false }
    }));
    return;
  }
  if (pathname === "/api/chat" && req.method === "POST") {
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", chunk => { raw += chunk; });
    req.on("end", () => {
      const payload = JSON.parse(raw);
      receivedPayloads.push(payload);
      chatRequests += 1;
      if (payload.stream !== true || payload.model !== "auto") {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "The browser test expects Groq Auto streaming." }));
        return;
      }
      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive"
      });
      if (chatRequests === 1) {
        res.write('data: {"delta":"<script>window.__suttonXss = 1</script>Partial"}\n\n');
        const timer = setTimeout(() => {
          if (!res.writableEnded && !res.destroyed) {
            res.write('data: {"delta":" should not arrive"}\n\n');
            res.write('data: {"done":true,"provider":"groq","model":"mock","label":"Groq · Fast","mode":"general"}\n\n');
            res.end();
          }
        }, 5000);
        res.on("close", () => clearTimeout(timer));
      } else if (chatRequests === 2) {
        const longText = "Additional streamed content. ".repeat(120);
        res.write("data: " + JSON.stringify({ delta: "Safe response. " + longText }) + "\n\n");
        const timer = setTimeout(() => {
          if (!res.writableEnded && !res.destroyed) {
            res.write("data: " + JSON.stringify({ delta: " Stream tail." }) + "\n\n");
            res.write("data: " + JSON.stringify({ done: true, provider: "groq", model: "mock", label: "Groq · Fast", mode: "general" }) + "\n\n");
            res.end();
          }
        }, 350);
        res.on("close", () => clearTimeout(timer));
      } else if (chatRequests === 3) {
        res.write("data: " + JSON.stringify({ delta: "Partial before error" }) + "\n\n");
        res.write("data: " + JSON.stringify({ error: "Simulated provider interruption" }) + "\n\n");
        res.end();
      } else {
        res.write("data: " + JSON.stringify({ delta: "Safe response" }) + "\n\n");
        res.write("data: " + JSON.stringify({ done: true, provider: "groq", model: "mock", label: "Groq · Fast", mode: "general" }) + "\n\n");
        res.end();
      }
    });
    return;
  }
  try {
    const relative = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
    const file = resolve(root, "." + relative);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

await new Promise((resolveListen, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolveListen);
});
const address = server.address();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
const pageErrors = [];
const externalRequests = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("request", request => {
  const url = new URL(request.url());
  if (url.hostname !== "127.0.0.1" && url.protocol !== "data:") externalRequests.push(request.url());
});

try {
  const base = "http://127.0.0.1:" + address.port;
  await page.goto(base + "/chat.html", { waitUntil: "networkidle" });
  await openModelControls(page);
  assert.equal(await page.locator("#model").inputValue(), "auto");
  assert.equal(await page.locator('#model option[value="openai"]').isDisabled(), true);
  assert.equal(await page.locator('#mode option[value="research"]').isDisabled(), true);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "normal");
  assert.equal(await page.locator('link[rel="icon"]').getAttribute("href"), "/favicon.svg");
  await page.locator("#settingsb").click();
  await page.locator("#settingsmodal").waitFor({ state: "visible" });
  await page.locator("#theme-select").selectOption("old-money");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "old-money");
  assert.equal(await page.evaluate(() => localStorage.getItem("sutton_theme")), "old-money");
  await page.locator("#settings-done").click();
  await page.reload();
  await openModelControls(page);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "old-money", "The selected theme must persist after reload.");
  await page.locator("#settingsb").click();
  for (const theme of ["dark", "fun", "normal"]) {
    await page.locator("#theme-select").selectOption(theme);
    assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
  }
  await page.locator("#settings-done").click();
  assert.equal(await page.locator("body").evaluate(el => el.classList.contains("light")), true);
  assert.equal(await page.locator("#stop").isHidden(), true);

  await page.locator("#in").fill("Test a stoppable streaming response");
  await page.locator("#send").click();
  await page.locator("#stop").waitFor({ state: "visible" });
  await page.getByText("Partial", { exact: false }).waitFor();
  await page.locator("#stop").click();
  await page.locator("#stop").waitFor({ state: "hidden" });
  const saved = await page.evaluate(() => localStorage.getItem("sutton_chats"));
  assert.match(saved || "", /Partial/, "Partial streamed output should be saved locally.");
  assert.match(saved || "", /Stopped/, "Stopped responses should be marked in chat history.");
  assert.equal(await page.evaluate(() => window.__suttonXss), undefined, "Streamed assistant HTML must not execute.");
  assert.equal(await page.locator("#chat script").count(), 0);
  assert.match(await page.locator("#chat").textContent(), /<script>window\.__suttonXss = 1<\/script>Partial/);

  await page.reload();
  await openModelControls(page);
  await page.locator("#list .ci").first().click();
  await page.getByText("Partial", { exact: false }).waitFor();
  await page.locator("#in").fill("Complete a second response");
  await page.locator("#send").click();
  await page.getByText("Safe response", { exact: false }).waitFor();
  const scrollState = await page.locator("#chat").evaluate(el => { el.scrollTop = 0; return { top: el.scrollTop, height: el.scrollHeight, viewport: el.clientHeight }; });
  assert.ok(scrollState.height > scrollState.viewport + 120, "The streamed conversation should be tall enough to scroll.");
  await page.getByText("Stream tail", { exact: false }).waitFor();
  assert.equal(await page.locator("#chat").evaluate(el => el.scrollTop), 0, "Streaming should not pull a reader back to the bottom after they scroll up.");
  assert.equal(await page.locator("#log .provider-tag").last().textContent(), "Groq · Fast");
  assert.equal(receivedPayloads[0].model, "auto");
  assert.equal(receivedPayloads[0].stream, true);
  assert.ok(receivedPayloads[0].messages.some(message => message.role === "user" && message.content === "Test a stoppable streaming response"));
  assert.equal(chatRequests, 2);

  await page.locator("#in").fill("Test a provider interruption");
  await page.locator("#send").click();
  await page.getByText("Partial before error", { exact: false }).waitFor();
  await page.getByText("Interrupted", { exact: false }).waitFor();
  const interruptedHistory = await page.evaluate(() => localStorage.getItem("sutton_chats"));
  assert.match(interruptedHistory || "", /Partial before error/);
  assert.match(interruptedHistory || "", /Interrupted/);
  assert.equal(await page.locator("#stop").isHidden(), true);
  assert.equal(chatRequests, 3);

  await page.goto(base + "/studio.html", { waitUntil: "networkidle" });
  assert.equal(await page.locator("html").getAttribute("data-theme"), "normal", "The development workspace must use the same saved theme.");
  assert.equal(await page.locator('link[rel="icon"]').getAttribute("href"), "/favicon.svg");
  await page.locator("#task").waitFor();
  await page.locator("#code").waitFor();

  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() { throw new DOMException("Storage disabled for this test", "SecurityError"); }
    });
  });
  await page.goto(base + "/chat.html", { waitUntil: "networkidle" });
  await openModelControls(page);
  await page.locator("#in").fill("Chat should still work without browser storage");
  await page.locator("#send").click();
  await page.getByText("Safe response", { exact: false }).waitFor();
  assert.equal(chatRequests, 4);
  assert.deepEqual(pageErrors, [], "Sutton AI pages must not throw browser runtime errors.");
  assert.deepEqual(externalRequests, [], "Mocked chat must not contact third-party services.");

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth }));
  assert.ok(mobile.content <= mobile.viewport, "Sutton AI must not scroll horizontally on mobile.");
  console.log("Sutton AI browser checks passed: Groq-only streaming, Stop, partial persistence, XSS safety, studio loading, blocked storage, and mobile layout.");
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
