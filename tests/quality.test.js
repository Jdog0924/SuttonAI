import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [home, chat, studio, preview, favicon, vercel] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../chat.html", import.meta.url), "utf8"),
  readFile(new URL("../studio.html", import.meta.url), "utf8"),
  readFile(new URL("../social-preview.svg", import.meta.url), "utf8"),
  readFile(new URL("../favicon.svg", import.meta.url), "utf8"),
  readFile(new URL("../vercel.json", import.meta.url), "utf8")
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

test("Chat defaults to the light theme and validates upload types", () => {
  assert.match(chat, /applyTheme\(localStorage\.getItem\("sutton_theme"\)!=="dark"\)/);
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
