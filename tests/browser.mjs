import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml"
};
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://127.0.0.1").pathname;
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

await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const address = server.address();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pageErrors = [];
let receivedPayload;
page.on("pageerror", (error) => pageErrors.push(error.message));
await page.route("**/api/status", async (route) => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      providers: {
        groq: true,
        openai: false,
        nvidia: false,
        cloudflare: false,
        openrouter: false,
        gemini: false,
        anthropic: false
      },
      services: { research: false }
    })
  });
});
await page.route("**/api/chat", async (route) => {
  receivedPayload = route.request().postDataJSON();
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      reply: "<script>window.__suttonXss = 1</script>Safe response",
      label: "Groq · Fast",
      provider: "groq",
      model: "openai/gpt-oss-20b",
      mode: "general"
    })
  });
});

try {
  await page.goto("http://127.0.0.1:" + address.port + "/chat.html", { waitUntil: "networkidle" });
  await page.locator("#model").waitFor();
  assert.equal(await page.locator("#model").inputValue(), "auto");
  assert.equal(await page.locator('#model option[value="openai"]').isDisabled(), true);
  assert.equal(await page.locator('#mode option[value="research"]').isDisabled(), true);

  await page.locator("#in").fill("Test the chat interface");
  await page.locator("#send").click();
  await page.waitForFunction(() => document.querySelector("#chat")?.textContent.includes("Safe response"));
  assert.equal(receivedPayload.model, "auto");
  assert.equal(receivedPayload.mode, "general");
  assert.ok(receivedPayload.messages.some((message) => message.role === "user" && message.content === "Test the chat interface"));

  assert.equal(await page.evaluate(() => window.__suttonXss), undefined, "Assistant HTML must not execute as script.");
  assert.equal(await page.locator("#chat script").count(), 0);
  assert.match(await page.locator("#chat").textContent(), /<script>window\.__suttonXss = 1<\/script>/);
  assert.deepEqual(pageErrors, [], "Sutton AI chat must not throw browser runtime errors.");

  await page.goto("http://127.0.0.1:" + address.port + "/studio.html", { waitUntil: "networkidle" });
  await page.locator("#task").waitFor();
  await page.locator("#code").waitFor();
  assert.deepEqual(pageErrors, [], "Sutton AI studio must not throw browser runtime errors.");

  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() { throw new DOMException("Storage disabled for this test", "SecurityError"); }
    });
  });
  await page.goto("http://127.0.0.1:" + address.port + "/chat.html", { waitUntil: "networkidle" });
  await page.locator("#model").waitFor();
  await page.locator("#in").fill("Chat should still work without browser storage");
  await page.locator("#send").click();
  await page.waitForFunction(() => document.querySelector("#chat")?.textContent.includes("Safe response"));
  assert.deepEqual(pageErrors, [], "Sutton AI chat must remain usable when browser storage is blocked.");
  console.log("Sutton AI browser checks passed: Groq-only Auto, provider gating, XSS-safe rendering, studio loading, and blocked-storage resilience.");
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
