# UX-fidelity-music-o: health:check regressions and Music Studio control cleanup
Agent: claude
Result: done

## Journey status
No journey changed. Music Studio Arrange/Mix/Edit and the recorder column still work; only layout of the recorder text column changed.

## What / why
- cp1 (ee968a71): the `View` type moved to `components/viewTypes.ts` (re-exported from Header.tsx), so HomeTopBar no longer imports Header. health:check: 7 cycles = baseline 7 (the new cycle is gone).
- cp2 (ee968a71): `parseSfz` split into `sfzZone`, `sfzKeysAndVelocity`, `sfzTuneGainEnvelope`; `commandLabel` uses a typed `COMMAND_LABELS` table plus a small switch for payload-dependent labels. Both no longer in the NEW high-complexity list; high-complexity count 59 = baseline 59. `test/samplerPatch.test.ts` + `test/musicModel.test.ts`: 22 pass, 0 fail.
- cp3 (42abcb44): PianoRoll text buttons (7) and the Arrangement overview toggle now use the shared `Button`; allowlist Arrangement 13, PianoRoll 11. `test/ui/qaUi.test.ts`: 6 pass.
- cp4: `.mixer-inputs` (RecordInputs, last child of the flex `.mixer`) had no width, so it was squeezed to 12-62 px and wrapped letter per line. It now has a 220 px basis (180 px when the mixer is narrow), wrapped toggles row and word wrapping. `planning/app/checks/ux-music-views-scales.mjs` gained a 1366x768 @150% variant and a letter-wrap measurement; all 18 results PASS (was 15 FAIL on arrange/mix before the fix). PNGs: `planning/reports/fidelity/music-view-{arrange,mix,edit}-{scale150,light,contrast,1366x768,1366x768-150,2560x1440}.png` (copies in planning/app/shots/).
- cp5: `npm run typecheck` ok; `npm run build` ok; `npm test`: tests 2864, pass 2863, fail 0, skipped 1; `npm run health:check` still FAILS on pre-existing complexity growth (below).

## health:check, remaining (not hidden with --update)
17 "complexity grew in an already-high function" findings, all in code this task did not touch or that belongs to other tasks: shared/music/model.ts run (166->192), validateSection (71->77); App.tsx App; TimelineView.tsx (current, onPointerDown, hover, TimelineView, onPointerMove); audioProtocol.ts validateEngineRequest, validateOfflineSpec; audioGraph.ts validateGraphDescription; SetupWizard; RenderDialog; Header (53->66); midiRecording.ts buildMidiTake; audioRender.ts run; MediaLibrary. Reason not split: each is a large, security- or timeline-critical function (engine validation, pointer interaction, command reducer) where a cheap safe split is not possible in this task; they need their own tasks with tests (the MX/DAW owners). Duplication 0.38% vs baseline 0.33% also remains.

## Deviations / follow-ups
No queue file written (manager stop 00:23 PT: last Music follow-up). Suggested for the owner of those files: a dedicated complexity-reduction task for the 17 functions above.
