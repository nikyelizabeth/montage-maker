# AUDIO-recording-preset-wiring (1.6.8)

Agent: claude
Result: done (pending the final commit sha below; see QA section for accepted/deferred findings)

## What / why
The pure rules `planRecordingBuffer`, `normalizeRecordingPreset`, `recordingPresetBuffers`, `xrunsSince` are now wired into the app as "Use low-latency buffer while recording" (off by default, 128 frames, never above 2048).

## Commits (develop)
- 1c5d9707 cp1 persistence + IPC (`src/main/audioRecordingPreset.ts`, own app file `audiorecpreset` so it is encrypted in protected profiles, `audio:recPreset:get/set`, preload `recPresetGet/recPresetSet`)
- 5b361449 cp2 settings UI in AudioDeviceSetup (+ help screenshot)
- 103879b9 cp3 switching (`src/main/audioRecordingBuffer.ts` RecordingBufferSwitcher, wired in `audioIpc.ts`)
- final commit: cp4 xruns (`TakeXruns`: count since take start, reset on reopen; `xruns` on `audio:rec:stop`/`audio:rec:status` replies), cp5 help page, shared Checkbox/Select (qaUi raw-control allowlist), stale cutoff test fix

## Design decisions (Codex decision)
- Preset stored in its own app file, not in the `audiodevices` file (that validator rejects unknown fields).
- Only a switch made by the switcher is ever undone ("restoreTo"); a size the person picked is never overwritten; the saved device choice is never rewritten.
- A reopen runs one at a time; `takeActive` is evaluated when the job runs; `audio:rec:start` waits for a reopen in progress (`whenIdle`).
- A failed open (which closes the device) immediately reopens the old size and reports an error notice.
- Shared mode where the driver picks another size: one notice, no reopen loop.
- `audio:open`/`audio:close` from the dialog reset the switcher so nothing is restored over the person's choice.
- Limitation: reopening interrupts playback briefly; it happens on arm/stop only, documented in devices.md.

## Tests (real output)
- `test/audioRecordingPreset.test.ts` 3/3, `test/audioRecordingBuffer.test.ts` 10/10 (switch on arm, restore, no switch mid-take both directions, takeActive read late, notice on unsupported size, failed open recovery, shared-mode no loop, person-chosen size untouched, whenIdle, xrun reopen case), `windows.test.ts` 16/16 (new channels editor-only), audioDevices/audioRecording green. `npm run typecheck` clean.
- Full suite (`node --test ... --test-reporter=dot`, before fixes): 2 failures, both fixed: `instrumentVoice.test.ts` (stale: cutoff 50000 became valid when sample rates went to 192 kHz in 3191ade4; now tests 90000) and `test/ui/qaUi.test.ts` (my 2 raw controls; replaced by shared `Checkbox`/`Select`). Both files re-run: 10/10 pass. `npm run build` OK.
- Harness: `planning/app/checks/claude-rec-preset-ui.mjs` ALL PASS (5 checks); screenshot `docs/help/music/images/rec-preset-setting.png`.

## QA review (qa-engineer, sonnet, once)
Accepted and fixed: (1) take-start TOCTOU: `beginStart()/endStart()` gate set before the first await in `audio:rec:start`, switcher re-checks gate and takeActive right before each reopen (new test); (2) `audio:open`/`audio:close` now wait for a switch in progress and are refused while a take is open; (3) restore after stop retries for up to 5 s while the take finalizes.
Deferred risks (not fixed): switcher is rebuilt if the controller object changes, and is not reset on an audio-service restart (the device then comes back at the saved normal size via the saved choice, so no wrong size is kept; unverified on hardware); notices from the fire-and-forget syncs (stop, preset set) are only visible via the dialog's setup reply; `TakeXruns.reopened()` is not called from the switcher (a reopen never happens mid-take). Missing tests: failed restore + failed rollback, controller replacement while holding.
Manual checks still owed (hardware): arm during playback keeps transport; arm + Record rapidly; kill service while armed at preset size; open Setup during a take (now refused).

## Not covered
- No real-hardware reopen test (null/test device only); real driver behaviour on WASAPI/ASIO untested.
- No in-app harness check of the arm -> reopen -> stop -> restore path (covered by fake-controller tests only).
