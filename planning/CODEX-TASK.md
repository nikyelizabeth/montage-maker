## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) FIX-UX-home-card-menu-password-and-rename-review-followup
Done: harness fixed + 14/14, shots read, full npm test green, UIREVIEW queued
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: FIX-UX-home-card-menu-password-and-rename-review-followup
Release: next
Lane: A
Size: medium
Depends: none
Owns: src/renderer/src/components/homeCardMenu.ts, src/renderer/src/components/HubRecentCard.tsx, src/renderer/src/components/HubView.tsx, src/renderer/src/App.tsx, src/renderer/src/styles.css, test/homeCardMenu.test.ts, test/hubRecentActions.test.ts, planning/app/checks/ux-home-card-menu-password.mjs, docs/MAP.md, planning/reports/FIX-UX-home-card-menu-password-and-rename-review.md

## Goal
Finish everything the report planning/reports/FIX-UX-home-card-menu-password-and-rename-review.md lists as deferred, not started, follow-up, needs owner or untested (report Result: partial). Created automatically by the runner after the original task stopped making progress.

## Standing decision rule (owner 2026-11-07, final)
Do NOT stop with needs owner for design choices: pick the safest in-scope option (CURRENT-RULES Decisions), record it as a Codex decision and continue. Replace manual/hardware checks with automated checks where possible; label the rest hardware unverified (not a blocker). Only a purchase, licence, legal or credential item may be skipped: add a planning/roadmap/DEFERRED-FEATURES.md row for it. If more remains when you finish, write the next follow-up queue file yourself (see CURRENT-RULES) and set Status: done.

## Source report
# FIX-UX-home-card-menu-password-and-rename-review
Agent: claude
Result: partial

## What
- Fix 1: removed `title` tooltips from every Home card menu row (`homeCardMenu.ts`); the hover tip can no longer cover rows below. Unit test added (`no menu row has a tooltip`).
- Fix 2: audited the close path: `Popup.choose` calls `onClose('select')` before `onSelect`, and `Menu.close` sets `open=false`, so the menu unmounts when a dialog-launching item is chosen. No code change was needed there. The check now asserts no menu/popup remains after clicking Add passwordâ€¦ and shoots the dialog.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/homeCardMenu.test.ts test/hubRecentActions.test.ts`: 12 pass / 0 fail before the new test was added (the new test was not re-run in isolation after the edit).
- Harness `ux-home-card-menu-password.mjs`: BLOCKED, 0/1: `The base project did not open` with an "Unlock / Forgot the password?" dialog. Cause: the gitignored fixture `planning/spikes/tm/f1.montage.json` is password-protected (contains kdf/salt), left that way by an earlier run. `f1-project.json` there is only a media fragment, so I could not rebuild it safely.
- No screenshots were taken; the two differences are not yet verified visually. Full `npm test` not run (no CSS change).

## Manager
- Manager: restore `planning/spikes/tm/f1.montage.json` to the plain legacy 8-photo project (agents cannot delete or replace it safely). Consider making the check never write to the shared fixture.
- Then re-run the check, Read both shots, run the full `npm test`, and queue `3481a10b1b-UIREVIEW-UX-home-card-menu-password-and-rename` (Opus, last round per the cap; not queued by me because the lane-B queue is off limits and the fix is not yet visually proven).


## Manager 2026-11-10 22:40
Fixture restored: planning/spikes/tm/f1.montage.json is the plain 8-photo project again (copied from f1-project.json; the protected copy was moved to planning/_to_delete). Re-run planning/app/checks/ux-home-card-menu-password.mjs, Read both shots, run the full npm test, then queue 3481a10b1b UIREVIEW in queue/ (lane A, Opus). Change the check to copy the fixture into a temp folder before opening it, so a password test can never protect the shared fixture again.
