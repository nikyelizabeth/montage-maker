# QA-1.6.9-browser-real-click-recheck
Agent: Claude
Result: done (real-click check passed; qa:ui rows have visual failures, see below)

## Content check (develop)
- `BrowserView.tsx` (~805-840) forces chrome rows to `-webkit-app-region: no-drag` while mounted: present (check step `nav.dragFix: true`).
- Deviation: `src/main/browserChromeOverlay.ts` has no `showInactive` (Grep 0 matches); it uses `showSharedMenu` with a blur-arming guard. The task's premise was inaccurate; the real-click check below decides.

## Real-click check (`hw.ps1 check planning/app/checks/browser-real-clicks.mjs`, lane B idle, QUIET held)
Top-level `"ok": true`; for 1366x768 and 1920x1080: `ok`, `sizingOk`, `menusOk`, `videoOk`, `comparesOk` all true.
OS-level screenshots Read (1366x768): File menu open under real click; page selector open (Video/Music/Music Video Studio, Home, Library, Player, Browser, Split/Trim, Convert, Jobs); account menu open (Preferences, Security, Save and exit, Switch profile); All bookmarks open ("Real click page"). All 8 top menus clicked with `expanded: true`.
Note: the harness's CDP `probe` fields show `overlays: 0, ok: false` for every menu; that probe counts CDP targets and does not see the overlay window. The screenshots show the menus open, so the probe is not the pass signal.
A Bitdefender "Most protection layers are off" popup is on screen in every shot (unrelated to the app; owner's AV, not caused by Mirage).
Shots: `planning/app/shots/browser-real-clicks/mirage-{1366x768,1920x1080}-*.png`; compares: `planning/reports/fidelity/browser-overlay-mirage-*`.

## qa:ui rows (`npm run qa:ui -- --only=1366x768@150`, once)
Verbatim summary: `qa:ui: FAIL (pass 127, fail 36, untested 5, blocking 3) -> planning/reports/qa-ui-1.6.8.md`
- `music-mirage-1366x768@150`: FAIL medium, 0.23% of pixels differ (limit 0.2%) (region x355-949 y11-31)
- `music-light-1366x768@150`: FAIL medium, 0.23% (limit 0.2%) (same region)
- The same ~0.23-0.24% diff in the top menu row region (x355-949 y11-31) hits every page in all three themes; home/command-search 0.32-0.33% (region x434-2043 y10-963).
- BLOCKING (high): `profile-mirage` 50.29%, `profile-light` 56.76%, `profile-hc` 31.39% (limit 2%).
- 5 untested (login, live, capture, image, documents: not present in this build).
No baselines were updated. `planning/reports/qa-ui-1.6.8.md` was rewritten by the run.
Judgement: the menu-row diff is consistent with the lane B menu-row/Browser changes merged in 756faafb (baselines not refreshed); profile 30-57% looks like a real layout change (Settings now embeds Security+Profile) or a stale baseline. Not triaged here (report-only task).

## Follow-up
Nightly triage 3511y is queued; add to it: menu-row region diff at 150% and the `profile-*` rows (high). Per CURRENT-RULES 2026-11-11 14:16 the nightly matrix is tracked, but the PR matrix is a 1.6.9 gate: the manager should decide whether the PR-matrix profile/menu-row failures need a fix task or a manager-signed baseline refresh before PREP.

## Manager
- Move `planning/QUIET` (contains FINISHED) to `planning/_to_delete/`.
- PREP and the 1.6.9 release in queue-hold: the real-click check passes; the qa:ui PR-matrix failures above need your call first.
