import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/chat.js";

function createResponse() {
  const listeners = new Map();
  return {
    statusCode: 200,
    headers: {},
    body: "",
    headersSent: false,
    writableEnded: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    json(value) {
      this.headersSent = true;
      this.body = JSON.stringify(value);
      this.writableEnded = true;
      return this;
    },
    write(chunk) {
      this.headersSent = true;
      this.body += chunk;
      this.onWrite?.();
      return true;
    },
    end() {
      this.writableEnded = true;
      return this;
    },
    on(name, callback) {
      const entries = listeners.get(name) || new Set();
      entries.add(callback);
      listeners.set(name, entries);
      return this;
    },
    off(name, callback) {
      listeners.get(name)?.delete(callback);
      return this;
    },
    emit(name) {
      if (name === "close") this.writableEnded = true;
      for (const callback of listeners.get(name) || []) callback();
    }
  };
}

const request = () => ({
  method: "POST",
  body: {
    model: "auto",
    mode: "general",
    stream: true,
    messages: [{ role: "user", content: "Say hello." }]
  }
});

test("Auto streams Groq token deltas without contacting paid providers", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GROQ_API_KEY;
  let calledUrl = "";
  let sentBody;
  let sentSignal;
  process.env.GROQ_API_KEY = "test-groq-key";
  globalThis.fetch = async (url, options) => {
    calledUrl = String(url);
    sentBody = JSON.parse(options.body);
    sentSignal = options.signal;
    const events = [
      { choices: [{ delta: { content: "Hello" } }] },
      { choices: [{ delta: { content: " there." } }] }
    ];
    const stream = events.map(event => "data: " + JSON.stringify(event) + "\n\n").join("") + "data: [DONE]\n\n";
    return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
  };

  try {
    const res = createResponse();
    await handler(request(), res);
    assert.equal(calledUrl, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(sentBody.stream, true);
    assert.ok(sentSignal instanceof AbortSignal);
    assert.match(res.headers["Content-Type"], /text\/event-stream/);
    assert.match(res.body, /"delta":"Hello"/);
    assert.match(res.body, /"delta":" there\."/);
    assert.match(res.body, /"done":true/);
    assert.equal(res.writableEnded, true);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
  }
});

test("Closing the client aborts the upstream Groq stream", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GROQ_API_KEY;
  let sentSignal;
  process.env.GROQ_API_KEY = "test-groq-key";
  globalThis.fetch = async (_url, options) => {
    sentSignal = options.signal;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Partial"}}]}\n\n'));
        sentSignal.addEventListener("abort", () => {
          try {
            controller.error(new DOMException("Aborted", "AbortError"));
          } catch {}
        });
      }
    });
    return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
  };

  try {
    const res = createResponse();
    let resolveFirstWrite;
    const firstWrite = new Promise(resolve => { resolveFirstWrite = resolve; });
    res.onWrite = () => resolveFirstWrite();
    const running = handler(request(), res);
    await firstWrite;
    res.emit("close");
    await running;
    assert.equal(sentSignal.aborted, true);
    assert.match(res.body, /"delta":"Partial"/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
  }
});
