# Requirement traceability

| Requested goal | Delivered | Gap / release gate |
|---|---|---|
| Streamer-owned, self-hosted | Local Node engine, loopback controller, own provider apps/tokens | Depends on external SoundCloud/Kick services and provider policies |
| Chrome first, WXT later | Unpacked MV3 extension with packaged JS; WXT migration plan | Cross-browser build/release not implemented |
| Extension-only on streaming computer | Extension controls local companion on the same machine | Not extension-only: local Node companion is mandatory |
| Require both tokens | Popup accepts both, companion validates before enabling configured state | Live credentials/identity flow not exercised |
| Refactor Twitch Song Bot core for Kick | JS port of parser, requester commands, moderated queue lifecycle; GPL notices | Not the original Python runtime; not full upstream parity, no legacy queue import |
| Kick official docs review | Official repository fallback covers OAuth, scopes, channels/chat, webhook intro/security | Provided docs endpoints/Swagger inaccessible; full schema not verified |
| Integrate @retconned/kick-js | Pinned dependency and isolated read-only ChatMessage worker | Dependency not installed/executed in this environment; version discrepancy documented |
| SoundCloud docs/API connector | OAuth headers, search/resolve, playable/public/URN validation, metadata, optional refresh, revoke | Live API, token exchange and widget not tested |
| Songs requested by viewers | !sr URL/title, edits/removal/position, quotas, owner review | Search first result is approximate; no subscriber-gating |
| Announce owner songs | Widget PLAY metadata announcement; opt-in selected-tab observer | DOM observer is unsupported/best-effort; cannot observe arbitrary apps/system audio |
| Optional AI agent exposed methods | Three opt-in document.modelContext tools, approval dialogs, abort lifecycle | Actual WebMCP browser/agent discovery and invocation untested |
| manifest.yaml, popup.js, official Chrome structure | Required manifest.json plus reference manifest.yaml, popup.js, worker, icons | No browser installation or store review performed |
| Complete QA testing | Automated local suite, static checks, test output and manual plan | Live integration/browser/security/dependency acceptance outstanding |
| Finalized tarball | Tarball of source + loadable unpacked extension + docs/tests | Implementation preview, not production-final; no dependency lock/node_modules |
