# FIX-music-video-device-disconnect-notice (1.6.9)
Agent: claude-opus
Result: done

## Journey status (Music Video reference production)
Step 10 (device disconnect, real Focusrite) now **PASS**. The Music Video studio shows "⚠ Audio: unavailable. device removed (simulated)" while the device is disconnected, and the notice is gone after replug. Real-device harness **63/63**; without a device **58/58**. Other steps are unchanged.

## What / why
- `src/shared/music/engineStatus.ts`: new pure `lostDeviceStatus(state, wasOpen)`. It returns `fromDeviceState(...)` when the state is `disconnected`, or `closed` after the device had been open, and null otherwise. The wording is the same as the Music studio's (`statusLabel`), as the manager decided.
- `src/renderer/src/store/lostDeviceStatus.ts`: hook `useLostDeviceStatus()`. It only listens to `audio.onState`. It never opens, closes or starts the engine, so it does not affect steps 10/11 or video-only projects. It is a store because the UI-layer ratchet forbids views calling `window.api` directly.
- `src/renderer/src/components/music/CombinedAudioStatus.tsx`: `<span role="status" aria-live="polite" data-testid="audio-status" class="strip-audio">` with ⚠ and the standard text.
- `src/renderer/src/components/StatusStrip.tsx`: optional `notice` slot after the studio line. `App.tsx` fills it only for the Music Video studio (`studio === 'combined' && FLAGS.musicStudio`), so the Music studio does not show the status twice.
- `styles.css`: `.status-strip .strip-audio` uses the existing `--warn` token, weight 600, with an ellipsis.
- Codex decision (placement): the first placement inside `.combined-timeline` never rendered on the real device. The harness Music Video studio is in **Quick** view, where that timeline (Advanced only) is not mounted (run 1 below). The shared status strip is the bottom row of every studio and every view, so the notice shows in Quick, Advanced and the empty state and does not shift the layout. A `Notice` block was not used because it is a full-height row and would push the editor down. The strip uses the same tokens as its existing warnings (unsaved, low disk).
- Codex decision (Owns): `App.tsx` and `StatusStrip.tsx` are where the Music Video studio's view root and the shared status strip live. Each got a one-line change.
- Harness: in real-device mode, step 10 now also takes `combined-e2e-unplugged-{mirage,light,hc}.png` during the unplug, then sets the skin back to Mirage.
- Help: docs/help/music/devices.md has a new "If the audio device is unplugged" section with a screenshot (docs/help/music/images/music-video-device-unplugged.png).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/architectureScaffolding.test.ts test/musicStarter.test.ts`: `tests 15, pass 15, fail 0` (new test "Music Video lost-device status ...").
- `npm run typecheck`: clean.
- Full suite (same command as `npm test`, dot + spec reporters): `tests 3102, pass 3101, fail 0, cancelled 0, skipped 1`. An earlier full run had 1 fail: `repository UI layer allowlist is current`, because CombinedAudioStatus.tsx called `window.api` in a view. Fixed by moving the call into the store hook above.
- `npm run build`: OK.
- Harness, real device (`hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite`, final build): `63/63 checks passed`. Step 10: `"during":{"state":"disconnected","reason":"device removed (simulated)","status":"⚠ Audio: unavailable. device removed (simulated)"}`, `"afterState":{"state":"open","reason":"device reconnected","status":null}`, notice check `{"inCombined":"⚠ Audio: unavailable. device removed (simulated)"}`. Step 11: 0 overruns/late/missing/xruns over 1204 blocks.
- Harness without a device: `58/58 checks passed`. Step 10 is PARTIAL as before (null clock), with no spurious notice (`status:null`).
- Earlier runs: run 1 (notice inside the combined timeline) gave 62/63, `inCombined:null`. Run 2 (status strip) gave 63/63.

## Not run in QUIET mode
Agents cannot move files (`mv` was refused again this session), so planning/QUIET was not created. It would have idled lanes B/C until the manager removed it (rule 2026-11-10 02:21). The step 10 notice check is a functional UI check, not a timing measurement. The **step 11 timing numbers from these runs are contaminated and are not a measurement**. The valid real-device step 11 result is still the QUIET run in QA-reference-production-real-device.

## UI evidence (images Read)
| element | Mirage | Light | High contrast |
|---|---|---|---|
| status strip notice "⚠ Audio: unavailable. device removed (simulated)" | amber bold, readable | dark amber on light strip, readable | amber on black, readable |
| layout | no shift, after the studio line | same | same |
Shots: planning/app/shots/combined-e2e-unplugged-mirage.png, -light.png, -hc.png. No mockup board covers this status (it is an existing strip element), so there is no fidelity side-by-side. UI review 3462ic11 is queued.

## Commits
- d06c7f51 checkpoint 1 (first placement, helper + test)
- (this commit) checkpoints 2-3: status strip placement, store hook, harness theme shots, help, report

## Follow-ups / notes
- UI review: planning/queue/3462ic11-UIREVIEW-FIX-music-video-device-disconnect-notice.md (already queued).
- docs/MAP.md: `npm run docs:map:check` says stale. Regenerating also counts untracked files from other work in this worktree (native +1, tests +3), and docs/MAP.md was already modified before this session. It is left uncommitted for the manager or next map refresh; this task adds 2 renderer files.
- UI-FEATURE-INVENTORY.md lists commands only. A status indicator is not a command, so no row was added.
- Manager: delete planning/hold-tmp/mvtest-3462ic1.txt and planning/hold-tmp/npmtest-3462ic1.txt (scratch files; move refused).
- Engine `tracks: 0` from the Music Video studio stays the 1.6.12 finding.
