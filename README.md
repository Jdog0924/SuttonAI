# Sutton AI

Sutton AI is an independent, browser-based AI workspace for everyday questions, writing, research-style analysis, image-aware conversations, and coding help.

## What is included

- A redesigned, responsive chat interface with a calm, understated dark theme.
- Separate Chat, Code, and Research modes.
- Server-side provider routing for Claude, Groq, and OpenAI.
- Automatic routing: Code mode prefers Claude when configured; otherwise it uses Groq.
- Manual provider selection when the corresponding API key is configured.
- Image attachments for models that support image input, plus small text and source-code file attachments for code review.
- Existing Cloudflare Workers AI image generation endpoint.
- Optional browser-local conversation history and user-managed memory notes.
- Incognito conversations that are not saved to browser storage and do not send memory.
- Voice dictation where the browser supports the Web Speech API.

## Provider setup

Add provider credentials in **Vercel → Project → Settings → Environment Variables**. Never put provider keys in browser code or commit them to GitHub.

| Variable | Required for | Default / notes |
| --- | --- | --- |
| `GROQ_API_KEY` | Groq chat and automatic fallback | Existing provider |
| `MODEL` | Optional Groq model override | `openai/gpt-oss-120b` |
| `ANTHROPIC_API_KEY` | Claude and automatic Code mode routing | Claude API key |
| `CLAUDE_MODEL` | Optional Claude model override | `claude-opus-5-5` |
| `OPENAI_API_KEY` | OpenAI provider option | OpenAI API key |
| `OPENAI_MODEL` | Optional OpenAI model override | `gpt-5.1` |
| `CLOUDFLARE_ACCOUNT_ID` | Image generation | Existing Cloudflare account |
| `CLOUDFLARE_API_TOKEN` | Image generation | Token with Workers AI permissions |

After adding or changing environment variables, redeploy the Vercel project so the serverless functions receive them.

## How model routing works

- **Auto select + Chat:** uses Groq.
- **Auto select + Code:** uses Claude when `ANTHROPIC_API_KEY` is configured; otherwise it uses Groq.
- **Auto select + Research:** uses Groq with research-oriented instructions.
- **Claude / Groq / OpenAI:** manually selects that provider. The matching server-side key must exist.

Provider APIs are billed independently. Sutton AI does not include provider subscriptions or free API usage. Check each provider's pricing and usage limits before enabling it.

## Important capability boundary

Code mode is a coding-focused assistant. It can explain code, design implementations, review snippets, debug errors, and generate patches. This version does **not** include a remote terminal, filesystem access, repository write access, browser automation, or a persistent Claude Code-style agent runtime. Those require a separate, permissioned execution environment and should not be simulated by a chat prompt.

Research mode currently provides structured analysis, but it does not independently browse the live web or attach verified citations. Add a search provider and source-handling workflow before marketing it as live web research.

## Local development

This is a Vercel serverless project using native ES modules and no frontend build step.

1. Install Node.js and the Vercel CLI.
2. Clone the repository.
3. Add the environment variables above to your local Vercel environment.
4. Run `vercel dev`.

The frontend is `index.html`; API routes are in `api/`.

## Privacy and security

- Provider credentials stay in server-side environment variables.
- Conversation history and memory notes are stored in the current browser's local storage.
- Incognito chats are not written to local storage and do not include memory in API requests. The request still passes through the configured provider to generate a reply.
- Do not enter highly sensitive information into a third-party model unless you understand that provider's data and retention policies.
- Review provider usage limits and billing controls.

## Deployment

Vercel deploys the project from the connected GitHub repository. Preview deployments can be used to test changes before merging them into the production branch.
