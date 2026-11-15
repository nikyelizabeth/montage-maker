# CODEX-REPORT: FIX-R12b-input-presets-review

Agent: Claude
Result: done
Commit: 0bbeb6b8b (develop)
Full report: planning/reports/FIX-R12b-input-presets-review.md

## Journey status
Music Studio recording journey unchanged. Labs `labs.inputPresets` (default off) hides Band setup everywhere; with it on the dialog opens and sets up tracks (harness ALL PASS at 1440x900 and 1366x768).

## Done
M1 colour swatch + name; M2 Monitor Off/Software, no clipping; M3 pairing state (Mono / Stereo 1+2) + action (Pair with next / Split) + reason tooltip on the last row; M4 `music.bandSetup` in the command registry (new need `labs:input-presets`; bound by RecordInputs only with an open input) so it is in Ctrl K; M5 friendly heading ("this audio input") + long text behind the i popover; L1 note "Set up 3 tracks (renamed or created)." and help page updated.

## Tests
typecheck clean; related tests pass; full `npm test`: 5299 tests, 5291 pass, 0 fail, 8 skipped; build ok; docs:map regenerated.

## Not done / deferred
Arm column "R ✓" wording and spacing of the "About this setup" row (queue-hold polish, review-loop cap). Recorder strip reads `deviceInputs` only at mount (pre-existing, not part of this task). Gray/pink/studio/hardware themes, 125-200% scales and a real multi-input device were not shot.

## Manager: delete
None.
