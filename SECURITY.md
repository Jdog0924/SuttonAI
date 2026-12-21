# Security

## Reporting a vulnerability

Please do not publish exploitable details in a public issue or pull request. If GitHub private vulnerability reporting is enabled for this repository, use the **Report a vulnerability** option on the Security tab. Otherwise, contact the maintainer through the GitHub profile and request a private channel.

Include the affected route or file, impact, reproduction steps, and any relevant request/response details. Do not include real API keys, personal data, or other secrets in a report.

## Current product boundaries

Sutton AI is an evolving project. It currently has no user account system, no paid checkout, and no server-side conversation database. Browser chat history and saved preferences are stored in local browser storage. The public API routes use provider credentials configured on the server and accept anonymous requests.

Do not use the current public prototype for confidential data, passwords, API keys, payment information, or regulated personal information. The absence of an account system does not make a request anonymous to the selected AI provider or hosting platform.

## Security expectations

- Provider credentials must remain in server-side environment variables.
- Never commit real secrets or paste them into issues, logs, prompts, or screenshots.
- Validate all untrusted input on the server, including text and uploaded files.
- Treat user content, saved memory, and third-party research as untrusted data.
- Keep API responses private from shared caches.
- Run the automated regression suite before merging changes.
- Review changes to authentication, payment, storage, uploads, or external integrations before release.

## Scope

The latest version on the default branch is the supported version for security fixes. This project does not currently offer a bug bounty or guarantee that every vulnerability can be prevented.
