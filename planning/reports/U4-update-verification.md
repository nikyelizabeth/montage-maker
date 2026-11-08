Task: U4-update-verification · Result: blocked (only the install-on-close fix is done; the installed-build QA gate is not run)

See `planning/REPORT.md` at the time of writing; summary:

- Done and committed (49fe631 "Updates: QA fixes"): install-on-close now rechecks every blocker (jobs, Library, unsaved work, other profiles) at close and disarms the install if any is active, in both close paths (`window-all-closed` and `before-quit`). This closed a real hole: `window-all-closed` ran `shutDown()` (which aborts jobs) and `before-quit` then returned early, so an armed install could proceed over an aborted export. A `closeSkipped` note appears in the "Update ready" notice. New unit test in `test/updateInstall.test.ts`.
- Checks: typecheck pass; `updateInstall.test.ts` 13/13; one full `npm test` run: 1307 tests, 1306 pass, 0 fail. No second full run, no `npm run build`.
- Not done (blocked by the unattended command rules): the installed-version update test (two packaged builds 1.5.98 and 1.5.99, a local feed, a silent install and cleanup, and the 1.5.99-beta.1 not-offered case), the test-only Save As hook and its test, the in-app checks (Save As, blocked-by-job dialog, two profiles), the qa-engineer and senior-engineer reviews, HANDOFF/CHECKLIST and the release-notes line.
- Spec map: §1–§11 implemented in U1–U3 and not re-verified here; §6 close-time recheck verified by unit test; §12 installed-build verification still needs testing.
