Task: BW2-browser-previews-private browsing-history · Result: partial (all four parts built, tested and checked in-app; gaps listed below)

Commit: fcf427d UI 1.6.2: BW2-browser-previews-private browsing-history Media previews, Private Browsing, history log

Full report: planning/REPORT.md at the time of this commit (audit, changes, checks, deviations, in-app results, release note lines).

Key points
- Media previews: fixed budget order, lazy images, cross-origin/poster thumbnails (main-process fetch, PNG/JPEG only), thumbnail cropping.
- Private Browsing: separate in-memory partition, badge, toggle, menu, Command Search, no history, no password offer, wiped on close.
- History: panel by day with search/open/delete/clear-range, retention pref, Ctrl+H.
- Checks: typecheck clean; full npm test 1588/1591 on run 2, the 2 real failures were old tests pinning prior state and were updated and re-run (18/18); in-app bw2-run.mjs ALL PASS (16 checks).
- Open: main-process image decode decision; GIF/WebP cross-origin keep icons; no hover playback preview; job list records page URLs of private extractions; Ctrl+H not handled while focus is inside a web page.
