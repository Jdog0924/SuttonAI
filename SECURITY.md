# Security Policy

## Status and scope

Sutton AI is an early-stage, provider-backed AI workspace. The supported development line is `main`. This is not a guarantee that the service is production-safe.

## Report a vulnerability

Please do not publish exploit details in a public issue. Use GitHub's private vulnerability reporting feature from the repository's **Security** tab when it is enabled. If private reporting is unavailable, contact the repository owner privately through GitHub before sharing technical details.

## Initial review findings

- The chat, image-generation, and research serverless endpoints accept public POST requests. The inspected handlers validate methods and some payload fields, but no durable, shared rate limiter or authenticated usage quota was present. This creates a provider-spend and denial-of-service abuse risk. Treat this as a launch blocker before offering unrestricted public access with paid provider credentials.
- The image-generation endpoint now checks upstream response status and content type, applies a 45-second timeout, caps accepted image data at 8 MB, and marks generated responses as non-cacheable. This does not prevent request-volume abuse.
- Provider credentials are read from server environment variables in the inspected API handlers. Keep them out of browser bundles, logs, client-visible errors, and Git history.
- `/api/status` reports which providers are configured. It does not return credentials, but the configuration detail should be minimized if it is not needed by the public client.
- AI prompts, uploaded content, and retrieved research must be treated as untrusted data. Model output must never gain authority to invoke tools, access secrets, or execute code by itself.
- The development workspace does not execute code or write to GitHub. Preserve that boundary unless a separately isolated, permissioned execution service is designed and reviewed.

## Required controls before a public production launch

- Add durable per-IP and per-account rate limits, request quotas, provider spend caps, timeouts, and abuse monitoring.
- Add authentication and per-user quotas if accounts or persistent user data are introduced.
- Enforce strict request schemas, image MIME/content validation, byte limits, and safe error responses.
- Keep provider keys server-side and rotate any key that may have been exposed.
- Add prompt-injection tests and explicit tool allowlists before introducing agent actions.
- Test security headers, dependency updates, privacy disclosures, accessibility, and incident response.

Only test systems and accounts you own or are explicitly authorized to assess.
