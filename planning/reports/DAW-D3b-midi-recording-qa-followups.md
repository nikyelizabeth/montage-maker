# DAW-D3b-midi-recording-qa-followups
Agent: Claude
Result: done (sign-out simulation not possible in the harness; see Deviations)

## Journey status
MIDI recording journey: record, place, undo, lock, quit, restart recovery now all exercised in the real app harness. No passing stage regressed.

## What / why (touched: src/main midiCaptureHost, midiCaptureIpc, midiTakePlacement, index.ts; renderer TransportBar, App, styles; docs/help/music/recording.md)
1. Project change: `MidiCaptureHost.resetForProjectChange()` closes any take, unregisters the flusher, clears armed/placed, keeps the host usable; called from the `projectChanged` IPC. Test: take in progress on project switch is closed and flusher unregistered.
2. Recovery on open: IPC `unplaced` / `placeRecovered` (strict validator, 32-hex id only), `host.listUnplaced/placeRecovered`, `planMidiTakePlacement({recovered:true})` skips only the per-run generation compare (the project token must still match), `.placed` marker file (no data) stops repeat offers; journals never deleted. Notice in TransportBar ("Place it" / "Not now"), rescanned after each projectChanged.
   Bug found and fixed on the way: the renderer's `projectChanged` after an open replaced main's path-hash project token with a random id, so takes from an earlier session could never match. The path-hash token now survives that one call (`midiTokenFromOpen`).
3. Test: lock epoch change between start() and first packet fails closed.
4. Harness: stalled native process (suspended mm-audio-service) in a PIN profile.

## Tests (real output)
- Focused: midiCaptureHost 11/11, midiCaptureIpc, midiTakePlacement all pass (20/20 across the three at the time of cp2).
- `npm run typecheck`: clean. Full `npm test`: tests 2415, pass 2414, fail 0, skipped 1. `npm run build`: ok. `npm run docs:map` regenerated.
- Harness (built app, hw.ps1): `claude-midi-recovery.mjs` 10/10; `claude-midi-record-stall.mjs` 12/12.
- Screenshots: planning/app/shots/claude-midi-recovery-notice.png, claude-midi-recovery-placed.png, claude-midi-record-stall.png; help copy docs/help/music/images/midi-recovery-notice.png.

## Commits
b4d880c (cp1+cp3), c7d958a (cp2), 2fea9bb (cp2 harness + rescan); final commit with stall check, help, report below.

## Deviations / limits
- Windows sign-out was not simulated: Electron's `session-end` needs a real WM_ENDSESSION, which the harness cannot raise. Graceful close (cp4b) and the lock flusher unit tests cover the same code path. Left as untested in the help page.
- Stalled engine: stop returned "MIDI capture is not running" after ~2.3 s, i.e. the take had already been revoked fail-closed; not reported finished, no plaintext on disk.
- Instrument-lane MIDI clips are not drawn in this version, so the recovery harness asserts the applied edit by Saved->Unsaved with Undo enabled.
- Untitled projects have no stable identity; their takes are kept but not offered.
- Harness runs the BUILT app: `npm run build` first.

## Follow-ups
Optional: a "discard recovered take" action (needs an explicit confirmation design); sign-out check on a real machine.
