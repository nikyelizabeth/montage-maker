# 3715c1a FIX: hardware insert ping is unreliable in WASAPI shared mode

Agent: claude-opus
Result: partial (cp1-cp3 done; cp4 owner-attended re-measure held in planning/queue-hold/3715c1c-HW-insert-ping-remeasure-shared-exclusive.md, because owner presence was not re-confirmed in the task file or chat)
Journey status: no journey stage changed. Music Studio hardware insert is now guarded in shared mode (refuses unstable round trips instead of storing a wrong one).

## What / why
3715c1 Scarlett evidence: WASAPI exclusive pings are sample-exact; WASAPI shared pings get lost and jump by 88/353/441 samples. One ping can therefore store a wrong compensation.

- cp1 (`src/shared/audioRoundTrip.ts` `pingConsensus`, `PING_ATTEMPTS`=5, `PING_AGREE`=3, `PING_TOLERANCE`=1; `src/main/audioDevices.ts` `pingHardwareInsert` + new private `pingOnce`). The ping repeats up to 5 times and stops early once 3 agree within 1 sample. The result is the median of the agreeing group. Otherwise it fails with "The round trip changed between measurements (min..max samples). [N of 5 pings came back silent.] Use an exclusive-mode or ASIO device for hardware inserts." If every ping is silent, it gives the old "No signal came back..." message. If only one value came back, it says "Only 1 of 5 pings came back...". The loop stops if recording starts or the device rate changes. The device round-trip store is untouched. The reply now also carries `attempts`, `silent` and `backend`.
- cp2 (`insertHardware.ts` `sharedModeWarning`/`SHARED_MODE_PING_WARNING`, `parsePingReply` passes `backend`; `InsertEditor.tsx` new optional prop `deviceBackend`, ping row only). In wasapi-shared, a warning icon appears next to Ping. It uses the shared Tooltip and Icon: the `help` glyph in `ui-hint ui-tone-warn`, focusable, with aria-label = tooltip text. Tooltip: "Shared mode can shift the round trip; exclusive or ASIO recommended". Exclusive and ASIO show no icon. The ping error text shows in the existing status output.
- cp3 (`docs/help/music/hardware-insert.md`). Added the consensus rule, the shared-mode note with the icon, the "measurements disagree" / "Only 1 of 5" messages, and Limits updated with the real Scarlett result. Offline help and COVERAGE regenerated.

## Codex decisions
- No warning glyph exists in the shared icon set (components/icons.tsx, outside Owns), so the `help` glyph is used in warn tone. Adding a "warning" icon to the library is a candidate for the UI review.
- InsertStrip (outside Owns) passes neither `deviceRate` nor `deviceBackend`. Until then, the editor uses the backend reported by the last successful ping, so the icon appears after the first ping in shared mode. The help Limits line says this. The wiring is in follow-up 3715c1b.
- Controller test uses an ASIO fake device: the consensus logic does not depend on the backend.

## Commits
- 216e53373 cp1
- 4b1427b6d cp2
- cp3 commit (help, offline help, COVERAGE, report, follow-ups, STATE)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/hardwareInsert.test.ts`: tests 8, pass 8, fail 0 (incl. native rt fixture + native service ping).
- `node --import ./test/ts-hooks.mjs --test test/hardwareInsertEditor.test.tsx`: tests 4, pass 4, fail 0.
- `test/offlineHelp.test.ts`: 3/3.
- `npm run typecheck`: clean.
- `npm run docs:map:check` was stale; regenerated with `npm run docs:map` in cp1/cp2.
- Full `npm test` (exit 0): tests 6037, pass 6027, fail 0, cancelled 0, skipped 10.
- `npm run build`: OK (electron-vite, main/preload/renderer built).

## In-app checks
None this session. The icon needs a wasapi-shared device state, and InsertStrip does not pass it yet. A harness shot is part of 3715c1b.

## Follow-ups
- planning/queue/3715c1b-FIX-insert-editor-device-backend-rate.md: pass device backend/rate from InsertStrip, harness shots, help Limits line.
- planning/queue/3715c1b1-UIREVIEW-3715c1b.md: UI review of the ping row.
- planning/queue-hold/3715c1c-HW-insert-ping-remeasure-shared-exclusive.md: cp4 owner-attended Scarlett re-measure (manager moves it to queue when the owner is present).

## Dirty paths on entry (not mine, not committed)
planning/app/checks/ux-export-versions.mjs, many planning/app/shots/*.png + qa-ui/results.json, planning/design/UX-ORGANISATION-MAP.md, planning/reports/FLAKY-CANDIDATES.md, UI-FEATURE-INVENTORY.md, planning/roadmap/DEFERRED-FEATURES.md, deleted queue/queue-b/queue-hold files (runner promotions).
