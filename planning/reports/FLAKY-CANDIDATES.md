# Flaky candidates (lane B integration / runner)

| When | Id / test | Status | Notes |
|---|---|---|---|
| 2026-11-14 | `planning/app/checks/browser-real-clicks.mjs` (qa:ui "browser real OS clicks") | owner-blocked (environment) | A persistent Bitdefender Total Security toast ("Most protection layers are off") covers x949-1350 / y285-750 at 1366x768, over the All-bookmarks context menu, so the OS click on "Add to bookmarks bar" lands on the toast (2 runs, same toast; shots `planning/app/shots/browser-real-clicks/mirage-1366x768-all-bookmarks-context-menu.png`, `...-menu-help-after-action.png`). Second run also had `Help.ok=false`: after the "What's new" action opened its modal, reopen/close states were swapped (CPU 95% in the status bar); passed in the first run, so it is a timing candidate. Re-run after the owner dismisses the toast. Agent: claude-opus. Task: FIX-QA-1.6.11-ui-gate. |
| 2026-11-10 | `test/audioEncode.test.ts` "stem batch ... cancel leaves none" | fixed | Lane B merge failed twice (`merge-b/FAILED-61f72daa2c.md`): `['a.wav']` left after cancel because `cancelBatch` deleted finished stems with fire-and-forget `rm` while the test only polled 2 s. Fix: `AudioRenderJobs.idle()` now awaits a `cleanup` chain that settles those `rm`s; test awaits `idle()` only (no timeout poll). User behaviour unchanged (async delete still starts without blocking `cancel`). Evidence: focused file 20/20 under concurrent `npm test`; typecheck clean. Agent: cursor. Task: FIX-flaky-stem-batch-cancel-test. |
2026-11-10T03:25:34 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261110-032332.log
2026-11-10T04:08:09 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261110-040617.log
2026-11-12T06:28:20 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261112-062332.log
2026-11-12T06:45:44 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261112-064041.log
2026-11-12T15:01:27 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261112-145646.log
2026-11-12T15:41:14 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261112-153722.log
2026-11-13T02:40:49 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261113-023534.log
2026-11-13T05:15:17 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261113-050954.log
2026-11-13T15:25:05 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261113-151707.log
2026-11-14T04:24:34 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261114-041651.log
2026-11-14T05:08:53 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261114-050227.log
2026-11-14T06:36:37 lane-b integration: npm test failed then passed on retry; see C:\Users\nickh\Projects\montage-maker-dev\planning\logs\laneb-check-20261114-062834.log
