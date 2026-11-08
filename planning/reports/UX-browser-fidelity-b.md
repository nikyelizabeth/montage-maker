# UX-browser-fidelity-b
Agent: Claude
Result: partial (visual match done; three items MISSING because the features do not exist)

## What changed (BrowserView.tsx, styles.css only)
- Tab strip: favicon dot + title + close per tab, "+" new tab, 28 px chips in a 32 px row, private window tabs tinted purple (accent). "+ window" moved into the ⋯ menu.
- Address row: back / forward / reload, lock + URL pill with Private Browsing badge and star inside, primary "Save to Library" (opens the page-media list: Download selected / Extract & Convert), Private toggle, ⋯ menu. The old text row is gone from the bar; Home, Open externally, Bookmarks, Media, Settings, New tab, windows items (new/private/History/merge), Pop out and Lock Browser are all in the ⋯ menu (still reachable).
- Side panel: 300 px, one tab strip Bookmarks / Media / History / Settings with a collapse button; Private Browsing info card at the bottom in private windows only.
- Shared `Button`/`IconButton`/`Tabs` used (raw-control allowlist kept).

## MISSING (no feature exists; not faked)
- Downloads counter + Downloads tab, Captures tab: there is no downloads list or capture feature in the Browser. Needs its own task.
- Status line under the page (isolated window, trackers blocked N, zoom): no tracker counter or zoom state exists, so nothing is shown.

## Evidence
- `npm run typecheck`: clean.
- `npm test` (full): tests 2873, pass 2872, fail 0, skipped 1 (CLIP vocab, env). An earlier run failed `controls: the scan counts raw controls` (71 > 69); fixed by using shared Button/IconButton, then passed.
- `npm run build`: ok.
- Harness: `planning/app/checks/ux-browser-fidelity-shot.mjs` serves a local http page (the Browser refuses file:), opens it, clicks Save to Library; result tabH 28, side panel present, ⋯ present. Shot: planning/app/shots/browser-fidelity.png; side-by-side (app left, BrowserV3 right): planning/reports/fidelity/browser.png.
- Harness limit: the page area is blank in the shot because the harness screenshot does not capture the native page view, so the page content is not comparable.

## Follow-ups
- Downloads/Captures/status line need real features first (not queued: "Manager stop" rule and no spec yet).
- SIGNOFF.md left for the manager.
