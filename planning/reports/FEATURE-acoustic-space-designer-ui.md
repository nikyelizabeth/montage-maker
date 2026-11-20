# FEATURE-acoustic-space-designer-ui — report

Agent: claude-opus
Result: done
Release: 1.6.12

## Journey status
Music Studio / Music Video creator journey "make my mix sound like a real room": now complete end to end in the app — add a convolution reverb → **Measure a room…** → level check → sweep → shape → **Save space** → the reverb plays it, any convolution reverb in the project can pick it, undo removes it in one step. No previously passing journey stage regressed (full test suite, native suite, harness below). Real-room hardware run: **hardware unverified** (the harness uses the null device with a 10 ms simulated cable, which runs the real native sweep + capture + main-side deconvolution).

## What / why
Touched modules: `src/shared/music` (model.ts op `setSpaces`, musicModelComplexityHelpers.ts family, spacePresets.ts helpers), `src/renderer/src/components/music/fx` (ConvIrPanel picker + bridge, new SpaceDesigner wizard + css), `src/renderer/src/store/spaceSave.ts` (save flow + the wizard's IPC calls), `src/shared/commands.ts` + `commandOrganisation.ts` (one command), plus small wiring outside the Owns line listed under Deviations.

1. **cp1 project op** — `setSpaces` music op (preset list + IR sources in one step; empty list removes the key; ≤ 512 entries; unknown/malformed entries carried unchanged). `saveSpaceCommand()` builds the "Save space" batch: `setSpaces(putSpace(...), sources)` + optional `setInserts` with `insertWithSpace` → ONE undo step. `spaceSourceFromSave()` reuses an existing source with the same (content-addressed) ref. `insertWithSpace` now pads short param arrays to 8.
2. **cp2 picker** — ConvIrPanel shows **Saved space** (shared `Select`) when the section has usable spaces (`sectionSpaces`); choosing one sends `setInserts` "Choose space"; the current one is selected (`insertSpace`). A space whose source is missing is not offered and the reverb keeps the existing fallback message.
3. **cp3 wizard** — "Measure a room" (shared Dialog L, tokens only): Level check (test level -24/-18/-12/-6 dBFS, input 1–8, 1 s sweep, verdict ok/low/clipping/none with what to fix; Next only after ok/low) → Sweep (3/6/10 s SegmentedControl, progress bar with time left, **Cancel measuring** ignores the late reply and drops it in main) → Result (240-bucket overview, trim/length/fade in/fade out sliders, low/high cut selects, normalise/reverse checkboxes, 120 ms-debounced live `audio:space:preview`, name, **Save space**, Measure again). Closing without saving calls `audio:space:clear`. Command `music.measureRoom` ("Measure a room…", Ctrl K, needs unlocked + Music/Music Video + writable) uses the same bridge pattern as Import IR (opens the reverb editor first when needed).
4. **cp4** help page `docs/help/music/acoustic-space-designer.md` (4 real shots), link section in effects.md, COVERAGE row, feature inventory row (`npm run ui:inventory` → `music.measureRoom` listed), command map doc, harness `planning/app/checks/space-designer.mjs`.
5. **cp5** full checks below; UIREVIEW queued: `planning/queue/3705c1-UIREVIEW-FEATURE-acoustic-space-designer-ui.md`.

## Commits
- 4fba4e18b cp1: setSpaces op + saveSpaceCommand
- f0094097b cp2+cp3: picker + wizard + music.measureRoom
- (final commit, this report) cp4+cp5: help, harness, shots, IPC moved to the store, test-hook state hold, layout polish

## Tests (real output)
- `npm run typecheck`: clean.
- Targeted: `spaceSave.test.ts` 3/3, `spaceDesigner.test.tsx` 5/5, `spacePresets`, `musicModel`, `musicModelComplexityHelpers` 32/32 together; `convIrPanel`, `convIrCommand`, `studioNav`, `commands`, `shortcutSnapshot`, `automation` (24/24), `architectureScaffolding` all pass.
- Full suite (`node --import ./test/ts-hooks.mjs --test ... test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, spec file): `ℹ tests 5307 / pass 5296 / fail 3 / skipped 8`. The 3 failures, verbatim:
  - `✖ every planning/app/checks/*.mjs has a // check: registry tag` — `untagged check files: polish-b6-help.mjs` (an ignored, untracked file from another lane's planning sync; not part of this task; space-designer.mjs carries its tag).
  - `✖ native real-time core: all headless tests pass` — `null !== 0` (the native child was killed under load while lane B ran its qa:ui pr matrix) — **re-run alone: pass** (34.8 s).
  - `✖ 30-track fixture: planning one frame stays under 16 ms at every zoom` — `pps 40: worst frame 22.43 ms` (timing budget under load) — **re-run alone: pass**.
  An earlier full run failed only `repository UI layer allowlist is current` (the wizard called window.api directly) — fixed by moving the calls into `store/spaceSave.ts`; and once my own wizard test (live preview timing under load) — fixed (stub preview length matches).
- `npm run build`: ok. `npm run test:native`: `ℹ tests 127 / pass 125 / fail 0 / skipped 2` (49.4 s). `npm run docs:map` regenerated docs/MAP.md in the working tree (+2 renderer, +2 test files; `docs:map:check` then "docs/MAP.md is current."), not committed: the worktree holds untracked files of other lanes that the inventory counts, so the runner's MAP regeneration owns it.

## In-app harness (desktop window mode)
`planning/hw.ps1 check planning/app/checks/space-designer.mjs` — **pass: true** at 1366x768 and 1440x900: level verdict "Good level (peak -12.0 dBFS)", Next enabled; Sweep 3 s; result 240 bars, info "1.99 s · 48 kHz · peak -12.0 dBFS", first bar 100% (the cable tap), Reverse → live preview first bar 1%; dialog inside the window at every step; axe on the dialog: no serious/critical violations; after Save the dialog closes, picker shows "Test room", readout "Test room · 1.99 s · mono".
Shots (7 themes each, both sizes): `planning/app/shots/space-designer-{level,verdict,sweep,result,saved}-<theme>-<size>.png`, panel mirage/light. Help images: `docs/help/music/images/space-designer-{level,sweep,result,saved}.png`.

## Self-check table (no concept board exists for this dialog; checked against ux-guidelines + sibling dialogs, images Read)
| element | expected | app | status |
|---|---|---|---|
| Dialog frame, title, close ×, actions right | shared Dialog | shared Dialog L, primary right-most | ok |
| Step indicator | quiet, current step bold | "1. Level check 2. Sweep 3. Result", current bold | ok |
| Level verdict | readable in every theme, coloured state | bordered box, ok/warn/danger border tokens; read in mirage/light/pink/hc | ok |
| Result sliders | label + value, no collision | first shot had "0 Length" collision → column gap widened to --space-7, re-shot | fixed |
| IR panel buttons | not cramped | Import / Measure wrap to two lines in the 1366 effects dialog; Saved space picker on its own line | ok (reviewer to judge) |
| Picker placeholder | not duplicating current | first version repeated the current name → placeholder always "Choose a saved space…" | fixed |
| Tooltip after close | must not hide content | focus returns to Measure a room… and the shared Button shows its title tooltip (shared behaviour); harness blurs before panel shots | noted |
| Measuring progress frame | progress bar shown | null clock runs faster than real time → no frame caught; progress covered by the jsdom Cancel test only | noted |

## Deviations (outside the Owns line, each minimal)
- `src/renderer/src/components/music/InsertStrip.tsx`: passes `target` + `spaces` + `onSpace` to ConvIrPanel; Import IR and Measure share `convReverbAction()`.
- `src/renderer/src/components/music/musicUxLevels.ts`, `test/studioNav.test.ts`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json`, `docs/spec/2026-11-03-ui-command-map.md`: required registrations of the new command.
- `src/shared/automation/commandMeta.ts` (sensitive path): `measureRoom` added to HELD_ID — a tightening only (plays sound + records the microphone, like record/deviceSetup); the reviewed exposed snapshot is unchanged.
- `src/main/audioIpc.ts`: `refreshUnlessHeld()` for `audio:measuredRoundTrip` and `audio:setup` — test hooks only (`debugNullHold` is only set by `audio:debugNull`); the music Record panel's poll wiped the null device's synthetic open state, so the harness could never measure. No behaviour change without test hooks.

## Not done (follow-up ideas, not queued)
- **Edit… for an imported IR file** with these controls (needs a decode-to-memory path in main) — out of scope by the task text.
- Stereo spaces (two measurements combined) — manager decision: later.
- Video Studio dialogue room matching (needs an insert chain in Video Studio) — idea only.
- A real-room run on the Scarlett Solo 3rd gen (hw.ps1) — optional; **hardware unverified**.
- Removing / renaming a saved space in the UI (the model supports `removeSpace`; no control yet).

## Manager: delete
- planning/app/shots/space-designer-measuring-{mirage,light}-1366x768.png (untracked; from an early harness run, they show the Result step, not a measuring frame; not committed).

## Codex decisions
- "Save space" without a reverb to point at (Ctrl K path always has one) still adds source + preset; with a missing insert id only the preset is added (safest: keep data).
- Cancel cannot stop the native sweep (no cancel request in protocol 29): the reply is ignored and dropped in main; stated in the help page.

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was finished. Nothing was redone and no code changed.
- On HEAD: cp1 4fba4e18b, cp2+cp3 f0094097b, cp4+cp5 2211b337e, review 221aec299, review fix f4dd56303 (`git merge-base --is-ancestor f4dd56303 HEAD` exit 0). The UIREVIEW ran and its one fix round is done, so the review-loop cap applies: no new review is queued.
- Re-run: `node --import ./test/ts-hooks.mjs --test test/spaceDesigner.test.tsx test/spaceSave.test.ts test/spacePresets.test.ts` gave tests 19, pass 19, fail 0.
- **Manager:** in the working tree, `planning/CODEX-LOG.md` had been cut down to 2 lines. HEAD has about 990, and the diff was +2/-990. I did not commit it because doing so would delete the log history, and `git checkout HEAD -- planning/CODEX-LOG.md` was refused. Please restore the HEAD version and add the 2 new lines (REVIEW-1.6.20 2nd re-check and UX-cross-app-handoff-b) plus this task's line: `2026-11-20 | FEATURE-acoustic-space-designer-ui | Agent: claude-opus | f4dd56303 | done | stale re-promotion; cp1-cp5 + UIREVIEW + fix on HEAD, space* 19/19 re-run, no code change`.
- Result: done
