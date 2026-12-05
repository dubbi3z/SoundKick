# Future WXT cross-browser migration (not implemented)

1. Establish passing live Chrome acceptance first; do not migrate an unvalidated provider contract.
2. Create a WXT project, pin its release after reviewing current official WXT docs, and commit its dependency lockfile. No speculative package version is prescribed here.
3. Move popup.html/popup.js into WXT popup entrypoints; move background.js into defineBackground; move soundcloud.js into a defineContentScript with exactly the current soundcloud.com matches.
4. Copy icon assets into public; generate manifest metadata from WXT config rather than maintaining independent JSON/YAML files. Preserve narrow permissions and explicit pairing.
5. Abstract chrome.storage.session and tab APIs behind an adapter. Test Firefox/Safari session-storage and service-worker differences instead of assuming Chrome behavior.
6. Keep the companion protocol and pure engine/provider modules framework-independent. The localhost controller and its optional WebMCP tools need not change with the extension bundler.
7. Detect WebMCP per browser at runtime; do not replace it with an unauthenticated postMessage bridge or an invented universal standard. Unsupported browsers retain manual controls.
8. Re-run all local tests, live provider tests, widget autoplay/CSP/sandbox tests, selected-tab monitoring tests and per-browser privacy/permissions review.

WXT is not a runtime dependency in this Chrome-first implementation. A migration plan is not a delivered cross-browser release.
