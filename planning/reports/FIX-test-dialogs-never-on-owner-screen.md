# FIX-test-dialogs-never-on-owner-screen
Agent: Claude
Result: done

## What / why
Test runs showed the native "Browser safety" message box on the owner's screen: `maybeSafeBrowsingNotice()` called `dialog.showMessageBox` with no parent, once per (fresh) test profile, and unparented dialogs are not moved to the test desktop.

## Changes
- New `src/main/testDialogs.ts` (`stubDialogsForTests`): replaces `dialog.showMessageBox / showMessageBoxSync / showErrorBox / showOpenDialog / showSaveDialog` with auto-answers (cancel button, else default, else first; pickers answer canceled) and logs `testDialog:<title>` through the test focus log (`MM_TEST_FOCUS_LOG`).
- `installTestWindowBehaviour` in `src/main/index.ts` installs it once, only when `testWindowMode()` is non-null. Production unchanged.
- Production parenting: `browser.ts` safety notice and blocked-download warning (parent = Browser main host window), `background.ts` quit-with-ask box (editor window), `pickerRole.ts` launch-failure box (first visible window of the process; the "open automatically" start can have none, then it stays unparented).
- Test: `test/testDialogs.test.ts` (2 tests): native dialogs are never called, message boxes resolve at once with cancel/default, pickers answer canceled, `testDialog:` lines logged.
- docs/MAP.md regenerated.

## Tests
- `npm run typecheck`: ok.
- `test/testDialogs.test.ts`: 2 pass / 0 fail.
- Full `npm test`: tests 4467, pass 4464, fail 0 (3 skipped/other, none failed).
- No in-app harness check run (unit-level change; the harness would need a desktop window).

## Deviations / notes
- Did not add a separate harness check that the safety notice is "recorded but not shown"; the unit test covers the recording mechanism, the log line is `testDialog:Browser safety`.
- Real-click/foreground checks that rely on a native picker will now get "canceled" instead of a native picker (they must use the existing test pick hooks).
