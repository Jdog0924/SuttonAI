# Sutton AI

Sutton AI is an independent AI assistant project with a browser-based chat interface and serverless API routes for text conversations and image generation.

## Features

- Responsive chat interface with a sidebar for conversations.
- Text conversations powered by the Groq API.
- Image-aware chat support for user-provided images.
- Image generation through Cloudflare Workers AI using FLUX.1 schnell.
- Optional user memory context passed with chat requests.
- Request validation and basic error handling in the API routes.

## Project structure

```text
.
├── api/
│   ├── chat.js    # Chat and image-understanding endpoint
│   └── image.js   # Image-generation endpoint
├── index.html     # Browser interface
└── package.json   # Enables ES module syntax
```

## API configuration

The API routes read credentials and model settings from environment variables. Add these in your deployment platform's environment settings. Do not commit API keys or other secrets to this repository.

### Chat endpoint

`api/chat.js` sends chat requests to Groq.

Required:
- `GROQ_API_KEY`

Optional:
- `MODEL`: text model name. Defaults to `openai/gpt-oss-120b`.
- `VISION_MODEL`: model used when supported image attachments are included. Defaults to `qwen/qwen3.8-27b`.

The route accepts POST requests containing a `messages` array. It keeps a limited recent conversation history, filters message roles, and only forwards supported image data URLs within its size limits.

### Image-generation endpoint

`api/image.js` sends prompts to Cloudflare Workers AI using `@cf/black-forest-labs/flux-1-schnell`.

Required:
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

The route accepts POST requests with a non-empty `prompt` and returns the generated image as a data URL.

## Local development

The repository uses ES modules. The API handlers are written in the Vercel serverless-function format, so run the project in a compatible environment with the required environment variables configured.

For local testing with Vercel CLI:

1. Install the Vercel CLI.
2. Configure the environment variables listed above in your local environment or Vercel project settings.
3. Run `vercel dev` from the repository root.

The browser interface is in `index.html`.

## Security notes

- Keep all API credentials in environment variables.
- Never expose provider tokens in browser-side code.
- Rotate a key immediately if it is accidentally committed.
- Review provider usage limits and billing settings in the provider dashboards.

## Current scope

This repository contains the chat interface and the two API routes described above. Deployment configuration and provider credentials are managed outside the repository.
