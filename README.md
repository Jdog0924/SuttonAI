# Sutton AI

Sutton AI is an independent AI workspace created by Josiah Sutton. The project currently includes a browser chat interface, a multi-provider serverless chat API, image generation, and a focused development workspace.

## Current capabilities

- Chat interface with conversation history, optional browser-local memory, incognito mode, image and text/source-file attachments, voice input, and image generation.
- Manual selection between configured Groq, OpenAI, and Anthropic models, plus automatic routing and provider fallback.
- General, Development, Writing, and Research response modes.
- Live web research through Tavily, with source links shown beneath the research response.
- Provider/model attribution on assistant responses.
- Development workspace at `/studio.html` for editing a local scratch file, asking for code reviews or revisions, and downloading the result.
- Image generation through Cloudflare Workers AI.

## Provider configuration

Set secrets in the Vercel project environment. Never place API keys in browser code or commit them to Git.

| Variable | Required | Purpose |
|---|---|---|
| `GROQ_API_KEY` | At least one provider key | Groq chat and vision |
| `OPENAI_API_KEY` | Optional | OpenAI models |
| `ANTHROPIC_API_KEY` | Optional | Claude models |
| `TAVILY_API_KEY` | Research mode | Live web search and source snippets |
| `MODEL` | Optional | Groq default text model |
| `GROQ_FAST_MODEL` | Optional | Groq fast model |
| `OPENAI_MODEL` | Optional | OpenAI model override |
| `ANTHROPIC_MODEL` | Optional | Claude model override |
| `VISION_MODEL` | Optional | Groq vision model |
| `CLOUDFLARE_ACCOUNT_ID` | Image generation | Cloudflare account |
| `CLOUDFLARE_API_TOKEN` | Image generation | Cloudflare AI token |

The defaults are configured in `api/chat.js`. Check model availability and billing in each provider dashboard before enabling a provider. Sutton AI does not pool subscriptions or provide access to paid provider models without the corresponding API credentials.

## Additional model provider

Google Gemini is also supported. Add `GEMINI_API_KEY` to the Vercel environment variables to enable the Gemini option in chat. Text and source-code attachments support common text formats; PDF and Word document extraction are not included yet. You can optionally set `GEMINI_MODEL`; the default is `gemini-2.5-flash`. Provider API usage is billed by Google separately.

## Development workspace limitations

The current Development workspace sends the selected file and task to the configured AI model and lets the user download a revised result. It does not execute arbitrary code, access a local project directory, create Git commits, or change GitHub repositories. Those capabilities require a separate isolated execution service and explicit repository permissions. Do not treat model-generated code as tested until it has been run in a controlled environment.

## Security and deployment

- Store provider credentials only in Vercel environment variables.
- Do not commit secrets.
- The API validates request methods, message roles, payload sizes, and image data URL formats.
- Provider fallback is enabled only for Auto mode. Manually selected providers return their own errors rather than silently switching.
- Production-grade rate limiting, authenticated accounts, durable server-side memory, sandboxed code execution, and live web research are not implemented yet.
- The existing browser-local chat history and memory are stored in the user's browser, not synced across devices.

## Local development

The project uses ES modules and Vercel serverless API routes. Use the Vercel CLI with the environment variables configured locally.

```bash
npm install
npx vercel dev
```
