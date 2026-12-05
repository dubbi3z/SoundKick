# Security model and limitations

## Boundaries

- Local owner trusts their OS account, browser profile, extension installation and local companion source.
- The service listens on 127.0.0.1 only; exact Host checks defend against routine DNS rebinding.
- A fresh 256-bit bearer pairing key gates all API operations. Static controller/relay assets contain no key or provider token.
- Origin checks reject arbitrary websites. Chrome extension origins are allowed only as a CORS class, not an authentication grant: they still need the random key. Pinning a known extension ID is a recommended further hardening step.
- Tokens live in companion process memory; the extension stores only pairing key and selected monitor tab in storage.session. Optional .env credentials are an explicit user-created disk exception. Queue metadata persists in .data/queue.json using atomic rename. The app does not log tokens during routine operation; the interactive OAuth helper intentionally displays its token result.
- The local controller temporarily receives the pairing key as a URL fragment, removes the fragment immediately and keeps it in sessionStorage. Fragments are not sent in HTTP requests but may briefly appear in browser history/telemetry before replacement; this is not a claim of protection against a compromised browser or privileged extension.
- The widget relay is sandboxed without allow-same-origin; external widget JS cannot read the token-bearing controller's storage. Only public URLs and transport commands cross that boundary.
- The SDK worker receives no provider secrets and runs only read-only public-chat code. It can still make external requests as your local OS user; Worker isolation is not a hostile-code OS sandbox.
- Metadata renders using textContent. No arbitrary HTML or arbitrary chat-send method is exposed to agents. All WebMCP mutations require a visible local owner approval.
- Token refresh is single-flight, rotates in memory and never retries a possibly consumed refresh token after an uncertain failure. No durable keychain or crash-safe credential persistence is provided.

## Data stored/transmitted

Queue disk state contains request IDs, viewer IDs/names, canonical track titles/artists/URLs, duration, status and timestamps. Kick receives bot replies/announcements. SoundCloud receives API searches/resolution and widget traffic; its widget may process IP address, cookies and analytics under its own policies. The SDK reads the configured public Kick chat. No vendor SoundKick backend, telemetry, agent model service, or public webhook is configured.

## Limits and failure semantics

Read 429s use bounded backoff in the common JSON API client. Resolve's custom redirect handler currently surfaces 429 directly rather than retrying. Non-idempotent chat writes are not retried on rate limits or network uncertainty. An explicit provider 401 permits one refresh and one retry. Acknowledgements may fail after a queue mutation; queue state remains the record. Queue writes are rename-atomic, not fsync-durable, and there is no transactional rollback if disk persistence fails after mutation. No automatic backup or multi-process locking is implemented. Run only one companion per data directory.

The server does not implement a global per-request IP/token rate limiter; all callers already need the local pairing capability. API bodies are size bounded; viewer commands have quotas/cooldowns and stable-ID deduplication. Denial-of-service protection is not a substitute for keeping the key private. The website monitor is susceptible to changes or malicious behavior of the monitored website; it is not cryptographic proof of audible playback.

## Out of scope

Host malware, local administrator access, malicious privileged extensions, compromised npm dependencies, malicious official widget service, compromised provider accounts, browser implementation vulnerabilities, general-purpose web hosting, a public multi-tenant deployment, and protection from the streamer intentionally sharing the pairing key. Do not reverse-proxy the companion onto the internet. This release has not undergone a security audit or Chrome Web Store review.

## Before distribution

Resolve and lock dependencies, inspect/audit the installed SDK, test on Node 22.13+ and current Chrome, verify OAuth scopes/identity and exact API schemas, perform browser CSP/sandbox tests, add OS keychain storage, improve transactional persistence and output scheduling, and make privacy/permissions disclosures suitable for the target store. Use music with appropriate broadcast rights; API access does not grant those rights.
