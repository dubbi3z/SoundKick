# QA evidence and release gates

## Executed

The generated source was exercised in the available Linux environment with Node v20.20.2. The declared shipping target is Node >=22.13.0; testing on that target was NOT possible here.

- Node built-in test runner: 74 tests passed, zero failed/cancelled/skipped.
- This count includes 62 top-level tests and 12 nested loopback-server subtests; it is not 74 live integration cases.
- Parser edge cases, queue ownership/lifecycle/limits, track/URL validation, command dedup/cooldown and serialized engine behavior.
- Provider request construction with injected mock transports; OAuth-vs-Bearer headers, official chat path, bounded 429 retries, no write retry, one-time refresh, concurrent single-use refresh guard.
- Real ephemeral loopback HTTP server tests for auth, exact Host, hostile Origin, JSON content type/parse, pre-connect mutation refusal, no credentials in state, local disconnect, CSP separation, no arbitrary static-file serving. Offline fixture mode bypasses BOTH real provider validation and the SDK worker; it is test injection only, never enabled by CLI startup.
- JavaScript parser checks and manifest referenced-file/permission checks.
- JSON/YAML manifest equivalence and tar archive/resource checks in packaging.

An initial Host-check test failed because the environment's fetch client did not transmit the overridden Host header. The test was corrected to use node:http to send an actual custom Host; the server's rejection was then verified. The failing test was not silently removed.

Raw final test output is in test-results.tap. Static output is in static-check.txt.

## Not executed — must pass before production

1. Install the pinned kick-js package and transitive dependencies; inspect package contents; generate/commit lockfile; run npm audit and investigate findings. Confirm readOnly initialization and ChatMessage schema of that exact package, readiness, reconnection, Worker termination, and absence of unexpected session requirements.
2. Run the local suite on Node >=22.13.0 on macOS, Windows and Linux. Current test evidence is Node 20 Linux only. start.ps1 has not been run on Windows.
3. Load extension in real Chrome and inspect popup/service-worker/content-script errors, host permissions, storage.session restrictions and extension-to-loopback CORS/private-network behavior. Installation has NOT been tested.
4. Complete SoundCloud and Kick app registration using real owner accounts, exact localhost callback registration, PKCE authorization, state mismatch rejection and successful token exchange. This package did not create an app in either account.
5. Validate Kick token introspection and channel response schemas against the current primary Swagger; confirm user:read is not needed for the chosen channel lookup; verify chat write request body, output rate limits, delivery and OAuth scopes. Use a private/test stream, not production chat.
6. Test real !sr URL/title, edit, remove, current, position, duplicate deliveries, per-user cooldown, queue full, accepted/pending ownership and bot echo behavior. Confirm output errors are actionable.
7. Search and resolve SoundCloud tracks including on.soundcloud.com shortlinks, URNs, 302s, revoked/expired tokens, private/preview/blocked tracks, geographic restrictions, duration bounds, missing metadata, and rate-limit responses.
8. Verify actual SoundCloud widget operation inside the opaque sandbox. Check remote script/CSP loading, nested iframe playback, browser autoplay, cookies, PLAY/PAUSE/FINISH behavior, refresh, reloading and multiple-controller-tab behavior. The isolation design has NOT been browser-tested.
9. Confirm an actual widget PLAY emits one Kick announcement with correct canonical title, metadata_artist or uploader fallback, and URL. Verify accepting a queue entry does NOT announce playback; actual audio output and OBS capture are outside automated tests.
10. Test the opt-in SoundCloud website observer against the live site's current DOM. Reload old tabs after installing. Expect this unofficial integration to break on website redesigns. Confirm other tabs and paused tracks cannot trigger the normal observer path.
11. Test a WebMCP-enabled Chrome/agent on the localhost document: opt-in discovery, all three tools, schema errors, each approval, denial/cancellation, disabling tools during calls, tab close and unsupported-browser fallback. Do not assume extension-page WebMCP support.
12. Exercise token expiry/refresh rotations with real single-use credentials, concurrent 401s, network loss during refresh, revoke, restart with stale refresh token and reconnect. Verify no tokens appear in provider errors/UI/logs during normal operation.
13. Test corrupt queue files, disk full/permissions, process crash during write, storage quotas, shutdown and rapid reconnects. Queue rename is not a database transaction or fsync guarantee.
14. Security review: dependency supply chain, local key exposure/history, hostile chat/metadata, sandbox escape assumptions, browser extension threat model, loopback authentication, and privacy disclosure.
15. Review GPL obligations and platform/music terms; obtain necessary music broadcast rights and any commercial API approval before shipping.

## Known limitations

Mandatory Node companion; no extension-only runtime, full Twitch-bot feature parity, subscriber mode, legacy import, automatic next-track playback, durable refresh-token storage, packaged SDK dependencies, reproducible lockfile, OBS overlay, or browser/store certification. The website monitor is best-effort. The controller keeps last-detected playback on pause; !current is not a guaranteed live transport query. Token-only setup requires reauthentication after expiry. No fixed latency or uninterrupted streaming guarantee is made.

## Verdict

Local automated checks passed. Live provider integration, dependency validation and browser acceptance are NOT PASSED or implied. Release classification: implementation preview / integration candidate, not finalized production software.
