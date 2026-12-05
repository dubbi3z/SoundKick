# Research and architecture decision record

Date: 2026-12-04. This record distinguishes inspected primary material, implementation decisions, and unresolved verification. It is not a claim that every page of either API was exhaustively crawled.

## Executive summary

A fully local bot is possible with a local process, but the specified kick-js integration is not the same thing as using Kick's official public API everywhere. The chosen design keeps the unofficial SDK restricted to public read-only chat, uses official OAuth HTTP endpoints to send messages, and avoids a public webhook ingress. SoundCloud metadata comes from its public API; documented widget playback events trigger announcements. The extension is a local-owner control surface; the companion runs the bot continuously.

## Requested sources and retrieval results

| Source | Result |
|---|---|
| https://github.com/dtmajors/Twitch-Song-Bot | Direct fetch failed; GitHub connector read tree, LICENSE, and song_request_bot.py at f36f09d4d6f62f996ac21d063010126c22dd2547. The Python file tool output was truncated after the relevant command/parser/queue sections. The entire Python server was NOT available as an untruncated source artifact. |
| https://docs.kick.com | Direct fetch failed. |
| https://docs.kick.com/llms.txt | Direct fetch failed on both attempts. |
| https://docs.kick.com/readme.md | Direct fetch failed. |
| https://github.com/KickEngineering/KickDevDocs | Official source fallback: SUMMARY.md; getting-started/generating-tokens-oauth2-flow.md; scopes/scopes.md; apis/chat.md; apis/channels.md; events/introduction.md; events/webhook-security.md. |
| https://api.kick.com/swagger/doc.json | Fetch failed. The authoritative full machine-readable chat/channel schema was NOT retrieved. |
| https://www.npmjs.com/package/@retconned/kick-js | Retrieved; page showed version 0.5.3 and createClient/readOnly/ChatMessage examples. |
| https://github.com/retconned/kick-js | Connector retrieved main package.json, README.md, src/client/client.ts. Main package version was 0.8.0 and requires Node >=22.13.0. |
| https://registry.npmjs.org/@retconned/kick-js/latest | Retrieval failed; latest published version not independently established. |
| https://developers.soundcloud.com/docs/api/explorer/api.json | Retrieved; primary endpoint contract examined for /tracks, /resolve, /tracks/{track_urn}/streams, /disconnect, security schemes, access/URN fields. Very large tool output truncated; a full parsed spec/codegen artifact was NOT retained. |
| https://developers.soundcloud.com/docs/building-with-ai | Retrieved. |
| https://developers.soundcloud.com/docs/llm-context | Retrieved. |
| https://developers.soundcloud.com/docs/api/guide | Retrieved. |
| https://developers.soundcloud.com/docs/api/html5-widget | Retrieved. |
| https://w.soundcloud.com/player/api.js | Source retrieval failed; this package uses its documented runtime interface, not a copied implementation. |
| https://developer.chrome.com/docs/extensions/reference/manifest | Retrieved; Chrome requires manifest.json. |
| https://developer.chrome.com/docs/ai/webmcp/imperative-api | Retrieved; document.modelContext, registerTool, annotations, AbortSignal lifecycle. |
| https://developer.chrome.com/docs/ai/webmcp/updates | Search evidence examined; navigator.modelContext deprecated/removed in favor of document.modelContext. |
| https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code | Search evidence examined; all extension code must be packaged for MV3. |

## Evidence-based decisions

### Kick authentication and transports

The official docs distinguish app tokens from user tokens, specify OAuth on id.kick.com, PKCE S256 for authorization, client-secret token exchange, and chat:write/channel:read scopes. The local authorization helper follows those documented parameters. The API connector uses introspection and checks that the supplied channel resolves to the configured broadcaster ID.

Official Events documentation says webhooks need a publicly reachable URL and localhost is insufficient. Thus an official-events-only build would require a public ingress/tunnel or another documented transport; no unsupported localhost subscription trick is claimed.

The SDK README explicitly calls itself an unofficial/selfbot library and distinguishes session credentials from OAuth public API tokens. Its main source uses Node EventEmitter, ws and private website APIs. Official OAuth tokens are therefore NEVER passed to kick-js.login. Only the channel slug enters a separate SDK Worker, initialized with readOnly:true. Official public chat POST is used for output. No Kick cookies, passwords, OTP secrets, or credential-harvesting snippets are requested.

Because npm-page version 0.5.3 and GitHub-main version 0.8.0 conflict, this package does not call either 'latest'. The top-level dependency pin is the visible npm release. Its exact published artifact, transitive tree, compatibility, reconnect behavior, and session-free read-only operation remain live release gates. The implementation normalizes only id/content/sender.id/sender.username and isolates lifecycle using Worker termination, avoiding reliance on SDK destroy-method version differences.

Kick chat/channel docs delegate detailed schemas to Swagger, which could not be fetched. Endpoint/body choices were cross-checked against available public examples but remain unverified against the complete current primary OpenAPI schema. This limitation is consequential and is recorded rather than concealed.

### SoundCloud API contract conflicts

The LLM context and prose guide contain legacy /tracks/TRACK_ID/stream examples, while the retrieved OpenAPI lists /tracks/{track_urn}/streams. The API spec is preferred for endpoint selection. The app does not fetch either streaming route: it uses the official widget to avoid inventing a playable URL format or attempting to bypass restrictions.

Canonical metadata uses /tracks search with access=playable, linked_partitioning=true and /resolve for URLs. /resolve may issue redirects: the connector follows only redirects within https://api.soundcloud.com so OAuth is never forwarded to an arbitrary host. Search lists only five candidates and selects the first for OWNER REVIEW; it does not pretend to implement full-catalog pagination or exact title/artist ranking. There is no need to paginate a first-result selector.

Authentication uses Authorization: OAuth ACCESS_TOKEN, not Bearer. The guide says all clients are currently confidential and require a secret for token exchange; no client secret is embedded in the extension. Access-token-only mode is supported with explicit expiration errors; optional server environment credentials enable guarded refresh. Artist metadata prefers metadata_artist with uploader fallback. Only public, playable tracks under the duration limit are accepted; previews, blocked/private content and playlists are rejected.

The docs describe account recently-played history, not an authoritative live transport state. Polling history is therefore not presented as live now-playing. Documented Widget PLAY is the reliable integration path; the optional soundcloud.com DOM observer is explicitly experimental.

### Chrome, widget isolation, and WebMCP

Chrome requires manifest.json. A YAML reference is included because it was requested, not because Chrome can load it. Popup and background scripts are packaged, contain no eval/new Function/remote imports, and communicate with a fixed loopback endpoint. No content script sends provider credentials to SoundCloud or Kick pages.

The local controller (not an extension document) owns document.modelContext tool registrations. This avoids claiming that WebMCP is generally available to extension service workers, which have no Document. The UI feature-detects registerTool and otherwise degrades to manual controls; no support claim is made for all Chrome versions or other browsers. Registration is opt-in and is revoked via AbortSignal. Mutations use local approval dialogs in addition to consequentialHint annotations.

SoundCloud's official widget API script normally loads from w.soundcloud.com. Loading it into an extension page would conflict with MV3 packaged-code restrictions. Here it runs only in an opaque sandboxed local relay iframe. The token-bearing controller loads self-hosted JS only. The relay has no same-origin access to controller sessionStorage. The controller checks Window source and null origin for relay events; the relay checks its parent Window and fixed localhost origin. The only wildcard target is a controller-to-opaque-relay message carrying a public track URL or pause command, NEVER credentials. This is a designed boundary, not a browser-verified penetration test.

### Upstream refactor scope

The original engine is Python/TwitchIO with a local CGI-style server. It is not browser-executable. The port carries forward parser semantics, requester ownership, pending/accepted/denied lifecycle, queue persistence, and command names. It replaces Twitch auth/transport and legacy HTTP handlers rather than doing cosmetic branding. Changes from upstream include UUIDs instead of millisecond IDs, metadata-based SoundCloud tracks, explicit playback evidence rather than treating queue head as current, default-disabled requests, bounded limits, origin/auth checks, and serialized mutations.

This is a scoped JavaScript port/refactor, not a complete preservation of every upstream feature: themes, configurable response templates, subscriber behavior, legacy queue-file import and the existing Python UI are not ported. Those omissions are visible in the requirement traceability and QA gates.

## Conclusion

The architecture and tested local code establish an implementation preview. They do not establish end-to-end live API compatibility or production readiness. An extension-only release, complete upstream feature parity, a locked/audited dependency graph, actual browser playback/agent acceptance, and live token/OAuth/provider testing remain outstanding. Run the QA checklist before streaming publicly or claiming the requested finished product.
