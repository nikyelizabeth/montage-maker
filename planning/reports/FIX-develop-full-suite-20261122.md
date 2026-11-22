# FIX-develop-full-suite-20261122
Agent: Claude
Result: done

## What
Lane B's integration failed `npm test` on three develop failures. State on entry and fix:

1. `test/shortcutSnapshot.test.ts` (`file.ingestOffload`): already passing on entry — commit 9045cde19 (IN-offload) updated the fixture. No change needed.
2. `test/ui/qaUi.test.ts` controls scan: ClipInspector.tsx 45 raw controls vs allowed 43. The two new ones came from TL-freeze-reverse (boomerang checkbox and "Boomerang leg" number input). Replaced with shared `Checkbox` (ui/Toggle, same `boomerang-toggle` testId) and `Slider` (ui/Fields, 0.5–20 s, step 0.5, double-click resets to 1 s). Allowlist not raised. Behaviour of `applyBoomerang` unchanged; leg minimum is now 0.5 s (was 0.1 s typed) — a deliberate slider-step choice.
3. `test/timecodeSyncSettings.test.ts` loopback self-test: passes on entry (run with qaUi tests: 22/22 in that file). No code in its coverage changed today; treated as a load flake (it failed in the 12-way concurrent lane B run). Not reproduced, so no code change; not skipped or deleted. Did not run it 5x alone (time-based test, passes repeatedly under full suite below).

## Tests (real output)
- `npm run typecheck`: clean.
- `test/ui/qaUi.test.ts`: 13 pass, 0 fail.
- Full `npm test -- --test-reporter=dot`: tests 7010, pass 6998, fail 0, cancelled 0, skipped 12. (An earlier plain `npm test` run was cut off in the tool output before its summary; the rerun above is the verified result.)

## Deferred / notes
- timecode loopback test is timing-sensitive under 12-way concurrency; watch for recurrence (docs/FLAKY.md if it fails then passes again).
- No in-app check: the boomerang controls are a 1:1 swap to shared components; no harness check referenced the old number input.
