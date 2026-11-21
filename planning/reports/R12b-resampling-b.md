# R12b-resampling-b — record a track, bus/aux return or the master onto an audio track

Agent: claude-opus
Result: done
Release: 1.6.12 · Lane A

## What / why
Finishes R12b-resampling: the recorder can now record an internal source (another track's post-fader output, a bus or aux
return, or the master mix) onto an audio track, in addition to device inputs.

- **cp1 (commit 45728fe65)** engine record tap: RtEngine per-slot post-fader taps (preallocated, current graph only),
  master print silences its own track during the take, protocol 39 `recConfigure` sources, takes of internal sources placed by
  their tap latency. Senior-engineer design review done before implementing (go-with-changes, all adopted; see commit).
- **cp2 (this commit)** picker UI:
  - `RecordSourcePicker` (new) per recorder strip, shared `Select` (gained an optional per-option `title` for the disabled
    reason tooltip). Rows: inputs, tracks, buses, Master; sources that would feed back stay listed, disabled, with the reason.
  - A strip whose audio track does not exist yet records onto a new, empty track: every source is allowed and a master print
    carries no `silence` (`stripSourceSpec` / `stripSourceOptions` / `sourceFromSpec` in shared/music/recordRouting.ts).
  - "Print the mix" adds a strip whose source is Master (no device input needed). Internal-source strips are labelled
    "Rec N", can be armed without an open device, and have software monitoring off (already in the mix).
  - Main returns the configured layout with configure/status replies so the strips show their source.
  - Ctrl K **Record source…** (`music.recordSource`, Tools, secondary) focuses the first strip's picker; unbound reason
    "Set up a recording strip in the Mixer first".
  - Fix of the runner's lint:boundaries failure (RecordInputs.tsx window.api 13 -> 15): configure + re-arm moved into
    `configureRecorder` in store/musicRecord.ts; RecordInputs now has 12 direct IPC calls and the ratchet was shrunk to 12.
  - Help: docs/help/music/recording.md section "Recording a track, bus or the master" (replaces "not available yet"), image
    `images/record-sources.png`; COVERAGE manual add; offline help regenerated.

Files outside the task's `Owns:` (small, needed for the feature): src/preload/index.ts (configure type), src/renderer/src/ui/Fields.tsx
(option title), src/renderer/src/store/commands.ts, src/shared/commands.ts, src/shared/commandOrganisation.ts,
src/renderer/src/store/musicRecord.ts, scripts/ui-layers-allowlist.json (shrink only), test fixtures shortcut-snapshot /
ui-feature-inventory, src/shared/offlineHelpPages.generated.ts.
Automation allow-list: no id added to docs/automation/exposed-commands.json.

## Tests (real output)
- `npm run typecheck`: clean.
- `npm run lint:boundaries`: "UI layers: 404 allowlisted-or-new hits in 84 file/rule entries; ratchet ok."
- `test/resamplingRecord.test.ts test/musicRecordedTakes.test.ts test/loopRecordTakes.test.ts`: tests 23, pass 23, fail 0
  (incl. "real service: record a track tap and a master print with the target silenced" and "native record tap fixtures pass").
- New test "picker strips without a track yet record onto a new empty track; layout specs map back to sources": pass.
- `npm run build`: ok.
- Harness `planning/hw.ps1 check planning/app/checks/r12b-record-sources.mjs`: `"pass": true` — no-input null clock, two
  Print-the-mix strips (source/picker = master), own track row disabled with "A track cannot record its own output.",
  Ctrl K found + enabled + focused `rec-source`, recorded 96000 frames at peak 0.5 on the print strip, note "Added 1 recorded
  clip.", clips after [288000, 96000].
- Full `npm test`, first run: tests 5715, pass 5702, fail 3:
  - `polySynthNative.test.ts` "native test binary is stale: run npm run build:native" (native sources changed in cp1) -> ran
    `npm run build:native` (ok).
  - `studioNav.test.ts` "no DAW command is registered before it works" -> added `music.recordSource` to the test's list of
    working DAW commands.
  - `resamplingRecord.test.ts` real service "master meter after the take 0" (passes alone): the service's periodic status
    event consumes the peak (RecEngine readPeak) between `advanceNull` and `recStatus` under load -> the test now advances and
    reads again (up to 5 times) until it sees the block's peak. Test-timing race, not a tap defect.
  - Re-run of the three files: tests 25, pass 25, fail 0.
- Full `npm test`, final run: tests 5715, pass 5705, fail 0, cancelled 0, skipped 10.
- Native unchanged in cp2 (cp1: rec_test tap fixtures, test:rt ALL PASSED).
- **Not run:** the RT soak in QUIET mode for the tap (needs QUIET with lanes B/C idle). Listed as follow-up below.

## Screenshots
planning/app/shots/r12b-record-sources-{mirage,light,hc}-1366x768.png

## UI self-review
| Item | Expected | Seen | OK |
|---|---|---|---|
| Source picker per strip | shared Select, label "Source" above, fits strip width | Yes, "Master" fits in all 3 themes | ✓ |
| Disabled rows with reason | own track greyed, tooltip reason | harness: disabled + title "A track cannot record its own output." | ✓ |
| Internal strip header | "Rec N" (not "Input N") | "Rec 1", "Rec 2" | ✓ |
| Arm without device | R enabled for master source | R armed (red) on Rec 2 | ✓ |
| Monitor off for internal | M disabled with tooltip | M greyed | ✓ |
| Print the mix button | next to Record, shared Button | Yes | ✓ |
| Contrast Light/HC | legible | legible, HC borders visible | ✓ |
Minor (pre-existing, not changed): the recorder column's two explanatory paragraphs and the latency line cut at the bottom
of the 1366x768 window; owner rule "no explanation paragraphs" suggests moving them into a "?" popover — polish for queue-hold.

## Follow-ups
- RT soak of the record tap in QUIET mode (owner/manager schedules QUIET). Not written as a queue task here because it needs
  QUIET; recommend a small soak task when the next QUIET window is planned.
- Polish (queue-hold candidate): recorder notes into a "?" popover.

## Re-promotion 2026-11-20 21:57 (Agent: claude-opus)
The runner promoted 3715bb-R12b-resampling-b.md again; cp1 (45728fe65) and cp2 (817c2029c) are already on develop
(`git log --grep=resampling-b`). No code change. Closed STATE/Status. The tap soak is written as
planning/queue-hold/R12b-resampling-tap-soak-waiting.md (placed in queue-hold like the other soaks: planning/QUIET says
"RELEASED by manager ... real-device RT soak needs the owner present; deferred", and there is no LANE-B-IDLE).
Result: done.

## Manager: delete
- Untracked strays in the worktree not created by this task: native/audio-service/src/PluginHost.cpp.tail.txt,
  test/j2kProbe.scratch.test.ts, test/tmpMeasureFrameDrift.test.ts (the two test files are picked up by `npm test`).
