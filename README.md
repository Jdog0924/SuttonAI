# Sutton AI

Sutton AI is an independent AI workspace created by Josiah Sutton. The project currently includes a browser chat interface, a multi-provider serverless chat API, image generation, and a focused development workspace.

## Current capabilities

- Chat interface with conversation history, optional browser-local memory, incognito mode, image attachments, voice input, and image generation.
- Manual selection across Groq, OpenAI, NVIDIA NIM, Cloudflare Workers AI, OpenRouter, Google Gemini, and Anthropic, plus a Groq-only Auto mode.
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

The model menu checks provider configuration through `/api/status`. Auto mode uses Groq only and will not silently call another potentially billable provider. Manually selecting another provider may incur charges according to that provider's account and plan. Manually selected models never silently switch providers. Image attachments are sent only to models marked as image-capable.
 
## Development workspace limitations

The current Development workspace sends the selected file and task to the configured AI model and lets the user download a revised result. It does not execute arbitrary code, access a local project directory, create Git commits, or change GitHub repositories. Those capabilities require a separate isolated execution service and explicit repository permissions. Do not treat model-generated code as tested until it has been run in a controlled environment.

## Security and deployment

- Store provider credentials only in Vercel environment variables.
- Do not commit secrets.
- The API validates request methods, message roles, payload sizes, image data URL formats, image prompts, and research queries. Chat image payloads are capped below Vercel's default 4.5 MB function request limit.
- Untrusted web excerpts are passed as a separate user message, not elevated into the system prompt. Research uses Tavily basic search to limit unnecessary provider usage.
- Auto mode is restricted to Groq to avoid unexpected paid-provider usage. If Groq is unavailable, the request fails clearly instead of falling back. Other providers remain available for explicit manual selection.
- Vercel Firewall applies one shared limit of 15 POST requests per minute per IP across `/api/chat`, `/api/research`, and `/api/image`. The Hobby plan permits only one active custom rate-limit rule per project, so this is a basic burst limit, not account-based or distributed abuse protection.
- Authenticated accounts, durable server-side memory, and sandboxed code execution are not implemented.
- The existing browser-local chat history and memory are stored in the user's browser, not synced across devices.

## Local development

The project uses ES modules and Vercel serverless API routes. Use the Vercel CLI with the environment variables configured locally.

```bash
npm install
npm test
npm run check
npx vercel dev
```
## Community Contributions

SuttonAI is an evolving AI workspace. 
Community contributions help improve its usability, 
features, and overall experience.
