# PQ-6 Local "Send feedback" bundle
Agent: claude
Result: partial (code, tests, help done; in-app harness screenshots moved to 3457b-PQ-6b)

## What
Built on the PQ-1 bundle (src/main/diagnosticsBundle.ts). `buildBundleEntries` takes optional `feedback {note, workspace, screenshotPng}` and adds `feedback.txt` (workspace + note, redacted again with the protected-profile rules) and `screenshot.png` only when supplied. README states whether a screenshot is included.
- Main (`diagnostics:bundlePreview`, src/main/index.ts): accepts `{note, workspace, screenshot}`; a screenshot is captured only when `screenshot === true` AND `crashDumpsAllowed(dataDir, role)` (ordinary unencrypted folder). Protected/encrypted/profile processes never get pixels. Preview = exact entries that are saved. No network.
- UI: `DiagnosticsReportDialog` gets a `feedback` mode (note field, screenshot checkbox off by default and hidden when the profile is encrypted or a protected project is open, Review/Back/Save). Strings through t() (catalogue keys `feedback.*`).
- Command `help.sendFeedback` (Help menu, Ctrl+Alt+F, Ctrl K, tier rare). Help page docs/help/send-feedback.md, linked in help README; command map and UI inventory fixture updated; docs/MAP.md regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/uiReachability.test.ts test/diagnosticsSafety.test.ts test/diagnosticsBundle.test.ts`: 29 pass, 0 fail (new test: feedback note redacted, no screenshot by default, screenshot listed as binary when supplied).
- `npm run typecheck`: clean. `npm run lint:i18n`: OK.
- Full suite (dot reporter): one failure, the pre-existing `test/ui/qaUi.test.ts` RenderMixDialog "6 raw controls, allowed 4". `npm run build`: OK.

## Not done
- In-app harness run and screenshots of the dialog (not run this session): follow-up `planning/queue/3457b-PQ-6b-feedback-app-check.md`.
- Network-zero is covered statically (diagnosticsSafety "zero network") but not by a live in-app request log yet (PQ-6b cp4).
- The note is single-line (shared TextField).

## Codex decisions
Screenshot gated by the same rule as crash dumps (safest); note stays single-line to reuse shared components.

Manager: delete: none.
