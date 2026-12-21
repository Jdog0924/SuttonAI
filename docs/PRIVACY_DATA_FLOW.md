# Sutton AI data-flow inventory

This document records what the current source code does. It is an engineering inventory, not a complete legal privacy policy or a promise about third-party retention.

## Data stored in the browser

- Chat messages and chat titles are stored in browser local storage when normal chat mode is used.
- Saved preferences are stored in browser local storage.
- Incognito mode avoids saving the current conversation and disables the saved-memory context. It does not prevent network requests, provider processing, or hosting logs.
- Image thumbnails and conversation data may remain in browser storage until the user deletes them or clears site data.

## Data sent to service providers

- Chat messages and attached images are sent from the Sutton AI server to the selected AI provider. Auto mode uses Groq only. A different provider is used only when the visitor selects it manually.
- Research mode sends the search query to Tavily. Selected result excerpts are then supplied to the configured AI provider as context.
- Image-generation prompts are sent to Cloudflare Workers AI.
- Voice input uses the browser's SpeechRecognition or webkitSpeechRecognition API when available. The browser may rely on its own speech service. This source does not establish the browser vendor's retention or processing terms.

The relevant third-party providers have their own terms and privacy practices. Users should review those terms before submitting information.

## Hosting and diagnostics

The application is hosted through Vercel. Hosting infrastructure may process request metadata and operational logs. This repository does not define or verify Vercel's retention period, and no retention period is promised here.

## Cookies, analytics, and fonts

- The current app uses browser local storage for core functionality.
- No analytics SDK or advertising tracker was identified in the current HTML and API source reviewed for this change.
- The public pages use system fonts and do not import Google Fonts.
- Local storage is not a cookie, but privacy rules in some jurisdictions also regulate other technologies used to store or access information on a device. A jurisdiction-specific legal review is still needed before commercial launch.

## Current limitations

- There is no account registration or server-side user profile system.
- There is no payment or subscription flow.
- There is no formal age-verification flow.
- There is no server-side conversation sync or user deletion portal.
- This inventory does not establish provider retention, international transfer, or subprocessors.

## Before a public commercial launch

A complete notice still needs the operator's legal/business identity and contact details, confirmed hosting and provider terms, retention and deletion practices, the intended audience and age policy, jurisdiction-specific review, and a documented process for privacy requests. Do not treat this inventory as a substitute for that work.
