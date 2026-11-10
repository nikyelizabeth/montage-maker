# FIX-UIREVIEW-music-video-device-disconnect-notice

Agent: claude-opus
Result: done
Journey status: Music Video journey (3462i) harness real device 63/63 (step 10 PASS, step 11 PASS); without device see Tests.

## What / why
Closes the medium evidence gaps of planning/reports/UIREVIEW-FIX-music-video-device-disconnect-notice.md (FAIL, evidence only). No product code changed.
- planning/app/checks/combined-e2e-journey.mjs step 10 (real-device mode only):
  - also shoots `combined-e2e-unplugged-{studio,hardware,gray,pink}.png` (same skin switch as mirage/light/hc), then restores Mirage;
  - after replug, shoots `combined-e2e-replugged-mirage.png`;
  - before the unplug shots, closes the "Recovered unsaved changes" bar with its "Keep changes" button (only hides the bar; the project is unchanged; step 10 hash check still PASS). Closes low row 7.
- Low row 8 (long reason at 1366x768): checked in CSS, no fake device state injected. `.status-strip` has `white-space: nowrap; overflow: hidden; min-width: 0` and `.status-strip .strip-audio` has `min-width: 0; overflow: hidden; text-overflow: ellipsis` (src/renderer/src/styles.css:404-431), so a long reason stays on one line and ends in an ellipsis.

Touched modules: planning/app/checks (harness only). Owned docs/help unchanged (the notice and its wording are unchanged, help devices.md already describes it).

## Theme table (all shots Read, 1366x768, notice "⚠ Audio: unavailable. device removed (simulated)")
| theme | shot | --warn on strip (--panel) | readable | notes |
|---|---|---|---|---|
| Mirage | combined-e2e-unplugged-mirage.png | base dark --warn on dark panel | yes | amber bold, clear |
| Light | combined-e2e-unplugged-light.png | #9a5b00 on #ffffff | yes | dark amber, clear |
| High contrast | combined-e2e-unplugged-hc.png | HC --warn on black | yes | clear |
| Studio | combined-e2e-unplugged-studio.png | base --warn on #16181d | yes | clear |
| Hardware | combined-e2e-unplugged-hardware.png | base --warn on #14161a | yes | clear |
| Gray | combined-e2e-unplugged-gray.png | #f0b94a on #36393f | yes | clear, slightly lower contrast than dark skins but well readable |
| Pink | combined-e2e-unplugged-pink.png | #f0b94a on #281723 | yes | clear (feared contrast issue did not occur) |
| Mirage, after replug | combined-e2e-replugged-mirage.png | n/a | n/a | notice gone; strip shows save state, studio, CPU, disk only; harness afterState `{"state":"open","reason":"device reconnected","status":null}` |
All shots: recovery bar gone, project title "E2E music video" visible. No CSS change needed, so no full npm test was required by the CSS rule.

## Tests (real output)
- Real device: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite`:
  - `STEP 10: PASS - real device Speakers (Focusrite Usb Audio) (wasapi-shared)`
  - `STEP 11: PASS - ... deadline misses {"callbackOverruns":0,"lateCommands":0,"missingFrames":0,"xruns":0,"blocks":1206}` (not QUIET: timing contaminated, UI evidence only, per manager decision)
  - `63/63 checks passed`
- Without device: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/combined-e2e-journey.mjs` -> `58/58 checks passed` (steps 10/11 PARTIAL as before: null clock, no device to disconnect).

## Commits
See CODEX-LOG line / Output.

## Follow-ups
- planning/queue/3462ic11b-UIREVIEW-FIX-UIREVIEW-music-video-device-disconnect-notice.md (independent review, Opus).
- Still open (low, from earlier review): notice colour `--warn` here vs `--muted` in the Music studio; later consistency pass.

## Deviations
None.
