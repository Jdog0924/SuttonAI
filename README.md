# Sutton AI

Sutton AI is an independent AI workspace created by Josiah Sutton. The project currently includes a browser chat interface, a multi-provider serverless chat API, image generation, and a focused development workspace.

## Current capabilities

- Chat interface with conversation history, optional browser-local memory, incognito mode, image attachments, voice input, and image generation.
- Manual selection across Groq, OpenAI, NVIDIA NIM, Cloudflare Workers AI, OpenRouter, Google Gemini, and Anthropic, plus automatic routing and provider fallback.
- General, Development, Writing, and Research response modes.
- Live web research through Tavily, with source links shown beneath the research response.
- Provider/model attribution on assistant responses.
- Development workspace at `/studio.html` for editing a local scratch file, asking for code reviews or revisions, and downloading the result.
- Image generation through Cloudflare Workers AI.

## Provider configuration

Set secrets in the Vercel project environment. Never place API keys in browser code or commit them to Git.

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Groq chat and vision |
| `OPENAI_API_KEY` | OpenAI chat and vision |
| `NVIDIA_API_KEY` | NVIDIA NIM chat |
| `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` | Cloudflare Workers AI chat and image generation |
| `OPENROUTER_API_KEY` | OpenRouter model routing |
| `GEMINI_API_KEY` | Google Gemini chat and vision |
| `ANTHROPIC_API_KEY` | Claude chat and vision |
| `TAVILY_API_KEY` | Live web research |

Optional model overrides: `MODEL`, `GROQ_FAST_MODEL`, `VISION_MODEL`, `OPENAI_MODEL`, `NVIDIA_MODEL`, `CLOUDFLARE_MODEL`, `OPENROUTER_MODEL`, `GEMINI_MODEL`, and `ANTHROPIC_MODEL`. Defaults are defined in `api/chat.js`. Confirm model availability and billing in each provider dashboard. Sutton AI does not pool subscriptions or provide paid model access without the corresponding credentials.

The model menu checks provider configuration through `/api/status`. Auto mode tries configured providers in a mode-aware order and moves to another configured provider if a request fails. Manually selected models do not silently switch providers. Image attachments are sent only to models marked as image-capable.
 
## Development workspace limitations

The current Development workspace sends the selected file and task to the configured AI model and lets the user download a revised result. It does not execute arbitrary code, access a local project directory, create Git commits, or change GitHub repositories. Those capabilities require a separate isolated execution service and explicit repository permissions. Do not treat model-generated code as tested until it has been run in a controlled environment.

## Security and deployment

- Store provider credentials only in Vercel environment variables.
- Do not commit secrets.
- The chat API validates request methods, message roles, message lengths, payload sizes, and image data URL formats. Image and research endpoints also validate inputs and bound provider responses.\n- API responses use no-store and browser security headers. Saved memory and research excerpts are explicitly treated as untrusted context.\n- The browser interface defaults to a light theme, supports visible keyboard focus and reduced motion, and rejects unsupported or oversized image uploads.
- Provider fallback is enabled only for Auto mode. Manually selected providers return their own errors rather than silently switching.
- Production-grade distributed rate limiting, authenticated accounts, durable server-side memory, sandboxed code execution, and a formal legal privacy notice are not implemented yet. The current Vercel Hobby plan rejected IP-based custom firewall rate limiting. Do not treat the anonymous API as protected against sustained automated abuse.
- The existing browser-local chat history and memory are stored in the user's browser, not synced across devices.

## Local development

The project uses ES modules and Vercel serverless API routes. Use the Vercel CLI with the environment variables configured locally.

```bash
npm install
npx vercel dev
```
## Community Contributions

SuttonAI is an evolving AI workspace. 
Community contributions help improve its usability, 
features, and overall experience.
\n## Quality checks\n\nRun the provider and design/security regression tests with `node --test tests/*.test.js`. The GitHub Actions workflow also checks serverless JavaScript syntax, browser JavaScript syntax, and the Vercel configuration.\n\nSee [SECURITY.md](SECURITY.md), [the data-flow inventory](docs/PRIVACY_DATA_FLOW.md), and [the legal launch checklist](docs/LEGAL_LAUNCH_CHECKLIST.md) for current limitations and release requirements.\n