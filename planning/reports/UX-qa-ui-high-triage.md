# UX-qa-ui-high-triage
Agent: claude
Result: partial

## Done
- Commit c5c40c80.
- CP1 design-token lint: 22 raw font sizes in styles.css. 11/12/15/18 px now use `--font-xs/-sm/-lg/-xl` (same pixel values). Sizes with no token (9/10/20/22/30 px counter captions and readouts, 16 px icon button) carry `design-check-allow` comments like the existing ones. One `color: #fff` on `.arr-arm` is allow-listed because no white-on-danger token exists. BrandMark gradient stops are allow-listed as brand colours. No new tokens added.
- CP2 axe: all 36 `label-content-name-mismatch` hits in results.json were `.home-search` (1) and `.studio-bar-title` (35). `.home-search` aria-label is now "Search projects, media, commands… Ctrl K" (HomeTopBar.tsx). The page menu aria-label is now "Page: <view> (<n>) ▾" (Header.tsx), so it contains the visible text.

## Checks (real output)
- `npm run qa:ui -- --static`: "pass 4, fail 0, untested 1" (the one untested is the harness, expected with --static). Before: lint fail with 2+1+22 raw literals.
- `npm run typecheck`: clean.
- `test/uiReachability.test.ts`: 4 pass, 0 fail.
- Full `npm run qa:ui` harness NOT re-run, so the axe fix is not confirmed in-app. It is confirmed only by selector in the old results.json.

## Not done
- CP3 (harness "not reachable", ~7 min / 90 min stall) and CP4 (visual diffs verdicts). Reading only: 84 `not reachable` rows exist in results.json; cause not yet found. A full harness run takes 90+ min, which did not fit this session.
- Follow-up: planning/queue/3444f9fc-UX-qa-ui-high-triage-b.md.
- The static run rewrote planning/reports/qa-ui-1.6.7.md (uncommitted).
