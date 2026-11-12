# DAW-D14b report
Agent: claude
Result: partial (cp4 moved to DAW-D14c)

## What
- cp1 `midiClipToDrumPattern` (drumPattern.ts `drumPatternFromMidiClip`, model.ts): reads a one-cycle clip on a drum track onto a pattern: notes must sit on step starts and use a row pitch; sets on + velocity. Probability and ratchet are NOT recovered (existing step values stay); a ratcheted source clip is refused as off-grid. Length mismatch, unknown pitch, off-grid note refused with a plain reason, nothing changes. Label "Read MIDI clip into drum pattern". No UI button (engine command only), documented in drum-rack.md.
- cp2 `consolidateDrumClips`: clips made by conversion now carry link fields `drumPatternId/drumCycle/drumRepeat` (unknown-safe clip fields). Contiguous (time and cycle) clips of one pattern on a track merge into one (first id kept, notes re-id'd in order, repeat summed, cap 16). Gap or different pattern: refused ("no adjacent..."), unchanged. Label "Consolidate drum clips".
- cp3 DrumEditor: Repeat select (1x-16x), Convert uses it and continues the cycle count of an adjoining clip of the same pattern; Consolidate clips button. Help page updated.
- cp4 NOT done: moveClip/duplicateClip are audio-sample commands; MIDI clips are not drawn or draggable in Arrangement.tsx (outside Owns). Follow-up planning/queue/3451b-DAW-D14c-arrangement-midi-clip-drag.md.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/drumPatternStore.test.ts test/drumPattern.test.ts`: 18 tests, 18 pass, 0 fail.
- `npm run typecheck`: clean. `npm run build`: ok.
- Full `npm test`: tests 2916, pass 2915, fail 0, skipped 1.
- Harness `planning/app/checks/codex-drum-repeat.mjs` (default theme, 1920x1080 at 100%): `{"repeatControl": true, "error": null, "afterConsolidateError": null, "ok": true}`; shot planning/app/shots/codex-drum-repeat.png.

## Deviations / not done
- Harness ran only at 100% default theme; 150% scale and light/mirage variants were not shot (not run).
- cp4 arrangement drag (see above).
