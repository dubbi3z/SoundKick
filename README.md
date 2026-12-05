# SoundKick 0.1.0 — implementation preview

Streamer-owned SoundCloud request bot for Kick, packaged as a Chrome MV3 extension plus a local Node companion. GPL-3.0-only. No warranty. Modified 2026-12-04 from the request parser and queue workflow in dtmajors/Twitch-Song-Bot.

## Release status — read first

This is source and a loadable unpacked extension, NOT a production-certified release. The dependency-free engine/API tests and static checks were executed; no browser, live SoundCloud/Kick credentials, SDK dependency installation, package audit, or registry access were available for runtime validation. See docs/QA.md and docs/RESEARCH.md. Do not equate passing mocked HTTP tests with working provider integration.

The local companion is REQUIRED. An extension-only implementation of the requested Node-oriented kick-js integration is not delivered. The companion owns the bot engine, provider tokens, queue, and controller. The extension provides pairing, provider connection, controller launch, and an optional SoundCloud website observer. The local controller exposes optional WebMCP tools. A future WXT port is planned in docs/WXT-MIGRATION.md, not implemented.

## Start

Requirements: Node.js 22.13+ and npm, Chrome, owner-authorized SoundCloud API access and Kick user OAuth access. Internet access to both platforms remains necessary; self-hosting does not remove provider restrictions or music licensing requirements.

```bash
# From the extracted soundkick directory:
bash start.sh
```

Windows PowerShell:

```powershell
.\start.ps1
```

Or explicitly:

```bash
npm install --ignore-scripts
npm run check
npm test
npm start
```

The install step resolves transitive npm dependencies and creates package-lock.json. There is deliberately no fabricated lockfile in this archive. Review the dependency tree, run npm audit, validate the SDK, and commit the generated lockfile before distribution; use npm ci --ignore-scripts thereafter. Top-level kick-js is pinned to 0.5.3 because that is the published version visible on the provided npm page; GitHub main advertises 0.8.0, so a newer release may exist. See research notes before upgrading. No node_modules are included.

The terminal prints a fresh random pairing key. Treat it as a password. It grants control of the local bot; do not share screenshots of it. It rotates at every companion restart.

## Install and pair the extension

1. Open chrome://extensions and enable Developer mode.
2. Choose Load unpacked and select the `extension` directory from this package.
3. Open SoundKick's toolbar popup. Paste the terminal pairing key and choose Pair companion.
4. Enter the Kick channel slug and numeric broadcaster user ID.
5. Paste a SoundCloud API OAuth access token and a Kick USER OAuth access token with `chat:write channel:read`. A Kick website session token or an app-only client-credentials token is not a substitute.
6. Choose Connect providers. The app validates token activity, Kick channel/broadcaster correspondence, and a public SoundCloud search before starting the reader.
7. Choose Open controller. Click Enable requests there; requests default OFF, including after restarts and reconnections.
8. Check Chat reader: connected before accepting requests. If it stays connecting or becomes error, inspect network connectivity, SDK compatibility, and reconnect. The app does not claim connected merely because configuration was accepted.

Use the canonical controller URL http://localhost:4467. The service binds only IPv4 loopback, not the LAN. If localhost resolves only to IPv6 on your system, correct the local resolution; do not expose the port publicly as a workaround. Keep one controller tab for playback to avoid multiple simultaneous players. The companion can keep collecting requests with the controller closed, but embedded playback and WebMCP need the controller open.

Chrome loads manifest.json, not manifest.yaml. Both are included; YAML is only a readable reference and must be kept in sync manually.

## Get your own tokens

Register your own applications with both platforms. This package cannot create or authorize them without your account interaction.

SoundCloud's current official guidance recommends the API credentials CLI and says Artist Pro is required. Review the remote script before running it:

```bash
curl -fsSL https://raw.githubusercontent.com/soundcloud/api/master/scripts/sc-api-auth.mjs -o sc-api-auth.mjs
# Inspect sc-api-auth.mjs, then run:
node sc-api-auth.mjs --remote --name "SoundKick" --description "Local streamer song requests" --website "YOUR_REAL_WEBSITE"
```

Do not submit a placeholder website. The credentials CLI creates/retrieves application credentials; those are not an OAuth access token. Keep the resulting client secret out of the extension, logs, source control, and AI prompts.

For user authorization, register this exact callback in the provider app settings:

```text
http://localhost:4468/callback
```

Export the corresponding CLIENT_ID and CLIENT_SECRET in your shell or a private .env file (copy .env.example). Then run one provider at a time:

```bash
node --env-file=.env scripts/authorize.js soundcloud
node --env-file=.env scripts/authorize.js kick
```

Open the printed authorization URL. The helper uses PKCE S256, random single-use state, a five-minute timeout, and a local callback listener. It intentionally displays the token response in your local terminal so you can copy access_token into the popup. Do NOT stream or log that terminal. The token exchange is not live-tested here. Provider acceptance of localhost callback registration must be checked in your app settings.

### Refresh behavior

Token-only operation is supported. When that access token expires, reconnect with a fresh token. SoundCloud documents roughly one-hour access token lifetime.

For automatic refresh during a running session, supply that provider's CLIENT_ID, CLIENT_SECRET and REFRESH_TOKEN as environment variables before starting the companion. start.sh/start.ps1 load .env if it exists. Each provider has a single-flight refresh guard, rotates the refresh token in memory, and retries an explicit 401 only once. It never blindly retries uncertain writes. If refresh fails, the possibly consumed refresh token is discarded to avoid reuse.

Rotated credentials are NOT written back to .env. After restart, previously consumed refresh tokens in the environment are stale: reauthorize and replace them. This is a deliberate memory-first tradeoff, not durable automatic login. A production release should integrate OS keychain storage and crash-safe rotation.

Disconnect locally stops the SDK worker and forgets the in-memory provider sessions; it does not revoke tokens at the providers. Revoke SoundCloud app access calls POST /disconnect after an explicit popup confirmation; it does not call /sign-out. Kick revocation can be performed in the provider's app settings. Delete .env yourself if you used it to persist secrets.

## Viewer commands

| Command | Behavior |
|---|---|
| `!sr https://soundcloud.com/artist/track` | Resolve a public playable track and request it |
| `!sr Song by Artist` or `!sr Song - Artist` | Search public playable tracks; request the first result for owner review |
| `!edit ...` | Replace your first pending request |
| `!remove` | Remove your first pending request |
| `!skip` | Upstream-compatible alias: remove YOUR pending request, not the playing track |
| `!pos` | Your pending request's queue position |
| `!current` | Last playback detected from widget/monitored tab, not the queue head |

Case-insensitive commands; aliases: editrequest, editsong, currentsong, position, skipsong. Search matching is deliberately not represented as an exact artist/title match; review before playback. URL requests are the most deterministic. Pending requests require owner acceptance. Limits: 50 active requests, two per viewer, ten-second viewer command cooldown, 15-minute tracks, duplicate-track prevention, stable chat-message-ID deduplication.

Chat output is throttled and not infinitely retried. The latest error is shown in controller health. A provider outage or cooldown can prevent an acknowledgement even when a queue mutation succeeded. The queue is the authoritative record; the bot does not silently undo an accepted request because an acknowledgement failed.

## Playback and announcements

Accept approves a request; it does NOT announce that audio has started. Click Play on an accepted request to load the official SoundCloud embedded widget, then use its play button if browser autoplay is blocked. Actual Widget PLAY events cause the companion to resolve canonical metadata and send:

```text
Now playing: Title — Artist https://soundcloud.com/artist/track
```

Widget FINISH consumes an accepted matching request. There is no automatic advance-to-next, vote-skip, subscriber gating, crossfade, ad suppression, downloading, DRM bypass, playlist support, or OBS overlay in this version. Skipping/stopping via the widget does not automatically remove an accepted request. Pause does not clear the last-detected playback record, so !current is a last-detected track rather than an authoritative live transport status.

The API's metadata_artist is preferred; uploader username is the fallback, so the announced artist is not guaranteed to be an independently verified composer/performer.

### Songs played directly on soundcloud.com

Open the SoundCloud tab, open the popup, and choose Monitor this SoundCloud tab. Only that explicitly selected tab can send playback detections. The observer polls the website's visible playback badge and playing-button state every five seconds; the companion then resolves metadata through the official API. It does not read tokens/cookies from the website or inspect private application internals.

This observer is BEST-EFFORT and relies on non-public DOM selectors. Website redesigns can break it. Same-track resumes are deduplicated. It does not observe other browsers, mobile apps, desktop apps, arbitrary tabs, or the system audio mix. No official account-wide live-now-playing endpoint was established in the reviewed docs. Prefer the embedded controller for the documented playback event contract.

## AI / WebMCP

Open the controller and enable its AI checkbox. The app feature-detects document.modelContext.registerTool; unsupported browsers keep manual controls working. The app does not install a WebMCP polyfill or claim all Chrome releases/extension contexts support this experimental API.

The tools are registered on the LOCAL CONTROLLER DOCUMENT, not the background service worker or the SoundCloud website:

- soundkick_state — read queue, playback metadata, health; no provider secrets.
- soundkick_queue_action — approve/deny/remove/add a request or toggle requests.
- soundkick_play_request — load an accepted request in the player.

All mutations require a separate visible owner approval dialog with exact arguments; annotations alone are not authorization. Tool results containing track/chat content are marked untrusted. Tools are removed using AbortSignal when disabled or the document closes. Agent access depends on your WebMCP-enabled browser and agent's permissions for the localhost document. No AI provider is bundled or required.

## Project layout

- extension/ — loadable MV3 manifest, popup, service worker, opt-in website observer.
- server/ — JS port of queue/parser, serialized engine, official API connectors, token refresh, isolated kick-js worker, authenticated loopback HTTP service.
- web/ — local controller and WebMCP tools; sandboxed SoundCloud widget relay.
- scripts/ — static resource checks and local PKCE authorization helper.
- tests/ — dependency-free Node tests; do not require live accounts.
- docs/ — research, security model, QA evidence, requirement traceability, future WXT plan.

## License and attribution

Based on dtmajors/Twitch-Song-Bot, commit f36f09d4d6f62f996ac21d063010126c22dd2547. The existing Python file cannot run directly in a Chrome service worker. This package ports the parser's `song by artist` / `song - artist` semantics and its pending/accepted/denied queue and requester-command workflow into a JavaScript engine; it does not wrap or execute the original Python server. New validation, canonical SoundCloud resolution, lifecycle handling, Kick transport, storage, and UI replace the upstream platform-specific code.

See LICENSE and NOTICE. Third-party dependencies and SoundCloud/Kick services retain their own licenses and terms. Music availability on SoundCloud is not permission to rebroadcast it. The streamer is responsible for necessary rights.
