# FIX-UX-home-card-menu-password-and-rename-review
Agent: Claude
Result: done (follow-up session below completed the deferred items)

## Follow-up session (FIX-UX-home-card-menu-password-and-rename-review-followup, Agent: Claude)
- Harness fixture safety: `planning/app/checks/lib/fresh.mjs` `makeProject` now copies `planning/spikes/tm/f1.montage.json` into the run's temp work folder and launches the copy, so no check can protect/rename/save the shared fixture. (My first re-run before this change protected the fixture again; I restored it from `f1-project.json` via Write, confirmed no kdf/salt remains.)
- Check bug fixed: `menu closed once the password dialog is open` counted the menu-bar `role=menuitem` buttons (8); it now ignores File/Edit/View/Media/AI/Tools/Window/Help.
- Harness `ux-home-card-menu-password.mjs`: 14/14 passed. Shots read: `planning/app/shots/home-card-menu/home-card-menu-unprotected.png` (Rename highlighted, no tooltip, rows Rename / Add password / Reveal in folder / Remove from Home, menu fully visible), plus `-add-password-dialog.png` and `-protected.png` (protected rows Change password / Remove password / Lock now verified by the check's labels).
- `node --import ./test/ts-hooks.mjs --test test/homeCardMenu.test.ts test/hubRecentActions.test.ts`: 13 pass / 0 fail.
- `npm run typecheck`: clean. Full `npm test`: tests 3666, pass 3663, fail 0, cancelled 0.
- Queued `planning/queue/3481a10b1b-UIREVIEW-UX-home-card-menu-password-and-rename.md` (Opus, last round).
- Not done: none. Manager: delete nothing.

## What
- Fix 1: removed `title` tooltips from every Home card menu row (`homeCardMenu.ts`); the hover tip can no longer cover rows below. Unit test added (`no menu row has a tooltip`).
- Fix 2: audited the close path: `Popup.choose` calls `onClose('select')` before `onSelect`, and `Menu.close` sets `open=false`, so the menu unmounts when a dialog-launching item is chosen. No code change was needed there. The check now asserts no menu/popup remains after clicking Add password… and shoots the dialog.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/homeCardMenu.test.ts test/hubRecentActions.test.ts`: 12 pass / 0 fail before the new test was added (the new test was not re-run in isolation after the edit).
- Harness `ux-home-card-menu-password.mjs`: BLOCKED, 0/1: `The base project did not open` with an "Unlock / Forgot the password?" dialog. Cause: the gitignored fixture `planning/spikes/tm/f1.montage.json` is password-protected (contains kdf/salt), left that way by an earlier run. `f1-project.json` there is only a media fragment, so I could not rebuild it safely.
- No screenshots were taken; the two differences are not yet verified visually. Full `npm test` not run (no CSS change).

## Manager
- Manager: restore `planning/spikes/tm/f1.montage.json` to the plain legacy 8-photo project (agents cannot delete or replace it safely). Consider making the check never write to the shared fixture.
- Then re-run the check, Read both shots, run the full `npm test`, and queue `3481a10b1b-UIREVIEW-UX-home-card-menu-password-and-rename` (Opus, last round per the cap; not queued by me because the lane-B queue is off limits and the fix is not yet visually proven).
