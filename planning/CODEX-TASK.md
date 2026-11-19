## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) 3715c1a cp3 help + report; cp1 216e53373, cp2 4b1427b6d
Done: cp1, cp2, cp3 (cp4 held in queue-hold/3715c1c, owner presence not re-confirmed)
Next action: none in this task; follow-ups 3715c1b (+ 3715c1b1 UIREVIEW) queued, 3715c1c held.
Failing: none
Files in progress (uncommitted): none

# 3715c1a FIX: hardware insert ping is unreliable in WASAPI shared mode (Scarlett evidence)

Status: done
Model: opus
Agents: claude-opus
Id: 3715c1a-FIX-hw-insert-ping-shared-mode
Release: 1.6.12 follow-up (not a release blocker)
Lane: A
Size: medium
Depends: 3715c1 (done: planning/reports/R12b-hardware-inserts-ping.md)
Owns: src/main/audioDevices.ts (pingHardwareInsert only), src/shared/audioRoundTrip.ts, src/renderer/src/components/music/fx/insertHardware.ts, src/renderer/src/components/music/fx/InsertEditor.tsx (hardware insert ping row only), test/hardwareInsert*.test.ts, test/hardwareInsertEditor.test.tsx, docs/help/music/hardware-insert.md, planning/reports/3715c1a-*.md, planning/hw-results/
Must-not-touch: native/audio-service/** (no engine change from this evidence alone), device/driver settings, the stored device round trip (DAW-ASIO2d)
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/hardwareInsert.test.ts test/hardwareInsertEditor.test.tsx

## Evidence (3715c1, 2026-11-18, Solo 3rd gen, Output R -> Input 2)
- WASAPI exclusive 1152: 10/10 pings 10127 samples, spread 0; real-time bounce null test PASS 3/3 (every click lag 0, -55.9 dB).
- WASAPI shared 441 (app default): pings lost (4/10 silent) and unstable (9641/9994/9997/10085); within one playback the return jumps by 88/353/441 samples between clicks; null -2.4 dB; engine xruns 0.
- Result JSONs: planning/hw-results/HW-INSERT-PING-3715c1-*.json. Check tool: planning/app/checks/hw-insert-ping-scarlett.mjs.

## Checkpoints
1. Ping robustness (main, pure helper in audioRoundTrip): the hardware insert ping measures N=5 times (stop early after 3 identical), returns the value only when at least 3 agree within 1 sample, else an error "The round trip changed between measurements (x..y samples). Use an exclusive-mode or ASIO device for hardware inserts." Silent pings are counted and reported. Done when: unit test with a fake service returning [812,812,812] -> 812; [812,900,812,1253,812] -> 812 (3 agree); [812,900,1253,0-silent,0-silent] -> error naming the spread; the device round trip store is still untouched.
2. UI: the insert editor's ping row shows the error text and, when the open backend is wasapi-shared, a short warning icon with tooltip ("Shared mode can shift the round trip; exclusive or ASIO recommended") via the shared Tooltip/Icon components (no new controls, ux-guidelines). Done when: hardwareInsertEditor test asserts the warning for wasapi-shared and none for wasapi-exclusive/asio.
3. Help: docs/help/music/hardware-insert.md gains the shared-mode note and the "measurements disagree" message. Done when: help text present; COVERAGE unchanged or updated.
4. Owner-attended re-measure (only when the manager says the Scarlett and cable are present; QUIET a few minutes): run the 3715c1 check on wasapi-shared 441 and wasapi-exclusive 1152; the new ping refuses the shared result (or returns a stable one) and exclusive still passes. Done when: report with result JSONs. If the owner is not available, finish 1-3, set Result partial and leave cp4 in a queue-hold file.

## Manager decisions (already made in 3715c1)
- No engine change: the shared-mode jumps are a backend/driver effect (exclusive is sample-exact through the same insert code). If a later task wants to investigate the input/output stream offset in shared mode, that is a native task with its own design.
- Shared mode stays the default backend; hardware inserts are not hidden there, only warned and guarded.
- The 2f xrun filter does not count these jumps; do not change it here.

## Manager 2026-11-18 16:45
Owner was present with Scarlett + Output R -> Input 2 loopback at 16:45 PT. Step 4 re-measure: only if the manager has confirmed presence again in this file or the owner said so in chat; otherwise finish steps 1-3 and leave step 4 as a follow-up note (Result partial).
