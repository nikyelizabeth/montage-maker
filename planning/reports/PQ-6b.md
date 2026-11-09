# PQ-6b — Send feedback: in-app evidence
Agent: Claude
Result: done

## What
Harness check `planning/app/checks/pq6b-send-feedback.mjs` (isolated data under %TEMP%, run via `planning/hw.ps1 check`). Output: `ALL 11 CHECKS PASSED`.

| Checkpoint | Result |
|---|---|
| 1 Ctrl+Alt+F opens dialog; box unticked; review has feedback.txt, no screenshot.png | PASS (1a-1c) |
| 2 Tick box; review lists `screenshot.png (152,780 bytes, screenshot)`; README says included; saved zip entry names equal the preview | PASS (2a-2c) |
| 3 Encrypted profile (PIN + setEncrypted): no checkbox; forced `screenshot:true` gives no screenshot.png. Control: same forced call in an ordinary profile does give one | PASS (3a-3d) |
| 4 No http(s) requests from the window during the flow (resource timing 0 before, 0 after) | PASS |

Screenshots: `planning/app/shots/pq6b-feedback-dialog.png`, `-review-no-screenshot.png`, `-review-screenshot.png`, `-encrypted.png`. Dialog copied to `docs/help/images/send-feedback.png` (`npm run help:shot`) and linked in `docs/help/send-feedback.md` with the evidence line.

Other checks: `npm run typecheck` clean; `npm run build` ok; `test/diagnosticsBundle.test.ts` 2/2 pass.

## Deviation (Codex decision)
There was no test hook for the feedback save dialog, so a script could not save the zip. Added `testBundleSavePath` (`src/shared/testHooks.ts`, `MM_TEST_BUNDLE_PATH`, *.zip, only where `testHooksOn`: unpackaged + MM_TEST_HOOKS=1) and a 2-line use in `diagnostics:bundleSave` (`src/main/index.ts`). Packaged builds always show the real dialog. Redaction and vault code untouched.

## Limits
- Network check uses the page's resource timing (main-process requests are not seen). Network zero for main is covered by the PQ-6 `diagnosticsSafety` test.
- Screenshots were taken at 1440x900 on the Home screen, Mirage theme; I viewed the dialog shot only.

## Not done / follow-ups
None. Manager: delete none.
