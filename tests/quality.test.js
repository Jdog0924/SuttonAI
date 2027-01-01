import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [home, chat, studio, preview, favicon, vercel, privacy, terms, cookiePolicy] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../chat.html", import.meta.url), "utf8"),
  readFile(new URL("../studio.html", import.meta.url), "utf8"),
  readFile(new URL("../og-image.svg", import.meta.url), "utf8"),
  readFile(new URL("../favicon.svg", import.meta.url), "utf8"),
  readFile(new URL("../vercel.json", import.meta.url), "utf8"),
  readFile(new URL("../privacy.html", import.meta.url), "utf8"),
  readFile(new URL("../terms.html", import.meta.url), "utf8"),
  readFile(new URL("../cookie-policy.html", import.meta.url), "utf8")
]);

test("Landing page has share metadata and a canonical URL", () => {
  assert.match(home, /rel="canonical"/);
  assert.match(home, /property="og:image"/);
  assert.match(home, /name="twitter:card"/);
  assert.match(home, /rel="icon"/);
});

test("Social preview and favicon are valid SVG documents", () => {
  assert.match(preview, /<svg[^>]+width="1200"[^>]+height="630"/);
  assert.match(preview, /<title/);
  assert.match(favicon, /<svg/);
});

test("Public pages retain keyboard focus and reduced-motion support", () => {
  for (const [name, html] of [["home", home], ["chat", chat], ["studio", studio]]) {
    assert.match(html, /:focus-visible/, name + " needs visible keyboard focus");
    assert.match(html, /prefers-reduced-motion/, name + " needs reduced-motion support");
  }
});

test("Public pages avoid remote font dependencies", () => {
  for (const [name, html] of [["home", home], ["chat", chat], ["studio", studio]]) {
    assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+url\(/i, name);
  }
  assert.doesNotMatch(studio, /\bInter\b/);
});

test("Chat defaults to the light theme and validates upload types", async () => {
  const chatJs = await readFile(new URL("../chat.js", import.meta.url), "utf8");
  assert.match(chat, /<body class="light">/);
  assert.match(chatJs, /applyTheme\(readSetting\("sutton_theme","light"\)\)/);
  assert.match(chatJs, /writeSetting\("sutton_theme",themeChoice.value\)/);
  assert.match(chatJs, /function readSetting\(key,fallback\)/);
  assert.match(chatJs, /function writeSetting\(key,value\)/);
  assert.match(chat, /image\/jpeg/);
  assert.match(chat, /image\/png/);
  assert.match(chat, /image\/webp/);
});

test("Vercel response headers are configured as valid JSON", () => {
  const config = JSON.parse(vercel);
  assert.ok(Array.isArray(config.headers));
  const headers = config.headers.flatMap((entry) => entry.headers || []);
  const names = new Set(headers.map((entry) => entry.key.toLowerCase()));
  for (const name of ["strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"]) {
    assert.ok(names.has(name), "Missing security header: " + name);
  }
});

test("Research mode is disabled when the research provider is not configured", async () => {
  const status = await readFile(new URL("../api/status.js", import.meta.url), "utf8");
  const chatJs = await readFile(new URL("../chat.js", import.meta.url), "utf8");
  assert.match(status, /services:\s*\{\s*research:\s*Boolean\(process\.env\.TAVILY_API_KEY/);
  assert.match(chatJs, /researchOption\.disabled=!researchReady/);
  assert.match(chatJs, /Research is unavailable until TAVILY_API_KEY is configured/);
});

test("All chat provider requests use a bounded timeout", async () => {
  const api = await readFile(new URL("../api/chat.js", import.meta.url), "utf8");
  assert.match(api, /AbortSignal\.timeout\(30000\)/);
  assert.equal((api.match(/await timedFetch\(/g) || []).length, 4);
});

test("Browser composers enforce the same limits as the API", async () => {
  assert.match(chat, /id="in"[^>]*maxlength="16000"/);
  assert.match(await readFile(new URL("../chat.js", import.meta.url), "utf8"), /pending.length>=2/);
  assert.match(chat, /accept="image\/png,image\/jpeg,image\/webp,image\/gif"/);
  assert.match(studio, /id="task" maxlength="4000"/);
  assert.match(studio, /id="code" class="editor" maxlength="60000"/);
});

test("Prototype legal notices are linked and disclose incomplete launch details", () => {
  assert.match(home, /href="\/privacy\.html"/);
  assert.match(chat, /href="\/privacy\.html"/);
  assert.match(studio, /href="\/privacy\.html"/);
  assert.match(privacy, /Prototype notice/);
  assert.match(terms, /Prototype terms only/);
  assert.match(cookiePolicy, /Prototype notice/);
  assert.match(privacy, /Do not submit sensitive information/);
});


test("Public pages load external scripts under a script-src self policy", () => {
  for (const [name, html, src] of [
    ["home", home, "/landing.js"],
    ["chat", chat, "/chat.js"],
    ["studio", studio, "/studio.js"]
  ]) {
    assert.ok(html.includes('<script src="' + src + '" defer></script>'), name + " must load its external script");
    assert.doesNotMatch(html, /<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i, name + " must not contain inline scripts");
  }
  const config = JSON.parse(vercel);
  const csp = config.headers.flatMap((entry) => entry.headers || []).find((entry) => entry.key === "Content-Security-Policy")?.value || "";
  assert.match(csp, /script-src 'self';/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
});

test("Provider usage costs are disclosed near the model selector", () => {
  assert.match(chat, /Auto uses Groq only/);
  assert.match(chat, /may incur usage charges/);
});
test("Groq streaming is available in Auto and can be stopped safely", async () => {
  const api = await readFile(new URL("../api/chat.js", import.meta.url), "utf8");
  const chatJs = await readFile(new URL("../chat.js", import.meta.url), "utf8");
  assert.match(api, /async function streamCompatible/);
  assert.match(api, /body\.stream===true/);
  assert.match(api, /provider:"groq"/);
  assert.match(chatJs, /async function readSuttonStream/);
  assert.match(chatJs, /activeController\.abort\(\)/);
  assert.match(chatJs, /visibilitychange/);
  assert.match(chat, /id="stop"[^>]*aria-label="Stop response"/);
  assert.match(chatJs, /modelSelect\.value==="auto"\|\|modelSelect\.value\.startsWith\("groq-"\)/);
});

test("Public client files contain no server environment access, key-shaped secrets, or analytics trackers", async () => {
  const clientFiles = await Promise.all([
    readFile(new URL("../index.html", import.meta.url), "utf8"),
    readFile(new URL("../chat.html", import.meta.url), "utf8"),
    readFile(new URL("../studio.html", import.meta.url), "utf8"),
    readFile(new URL("../landing.js", import.meta.url), "utf8"),
    readFile(new URL("../chat.js", import.meta.url), "utf8"),
    readFile(new URL("../studio.js", import.meta.url), "utf8")
  ]);
  const source = clientFiles.join("\\n");
  assert.doesNotMatch(source, /process\\.env/);
  assert.doesNotMatch(source, /(?:gsk_[A-Za-z0-9]{20,}|sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|nvapi-[A-Za-z0-9_-]{20,})/);
  assert.doesNotMatch(source, /googletagmanager\\.com|google-analytics\\.com|hotjar\\.com|segment\\.com|mixpanel\\.com|posthog\\.com|amplitude\\.com/i);
});

test("Provider cost notice appears once beside the model controls", () => {
  assert.equal((chat.match(/Auto uses Groq only/g) || []).length, 1);
  assert.match(chat, /class="modelbar"[\s\S]*?<details id="providerinfo"[\s\S]*?Auto uses Groq only[\s\S]*?<\/details>/);
});


test("All public pages use the same color for visited and unvisited links", () => {
  for (const [name, html] of [["home", home], ["chat", chat], ["studio", studio], ["privacy", privacy], ["terms", terms], ["storage", cookiePolicy]]) {
    assert.match(html, /:where\(a:link,a:visited\)\{color:[^}]+\}/, name + " must not use the browser's purple visited-link color");
    assert.match(html, /a:focus-visible/, name + " must retain keyboard focus indication");
  }
});
