# 3715c1b-FIX-insert-editor-device-backend-rate

Journey status: Music Studio › mixer › hardware insert: shared-mode warning and the "measured at another rate" warning show as soon as the editor opens; no journey stage regressed.

Agent: claude-opus
Result: done

Full report: planning/reports/3715c1b-FIX-insert-editor-device-backend-rate.md

- New read-only `useOpenDevice` (listens to `audio:state` only); `InsertStrip` passes `deviceRate` + `deviceBackend` to `InsertEditor`.
- hardwareInsertEditor 5/5, typecheck clean, npm test 6425 tests / 6414 pass / 0 fail / 11 skipped, build ok.
- Harness `hw-insert-shared-warning.mjs` 9/9 PASS; shots Mirage / Light / HC at 1366x768 in planning/app/shots/hw-insert-shared-warning-*.png; help page updated with the Light shot.
- Follow-up: 3715c1b1-UIREVIEW-3715c1b (already queued).
