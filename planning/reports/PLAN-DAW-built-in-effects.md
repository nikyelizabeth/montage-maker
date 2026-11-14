# PLAN-DAW-built-in-effects report

Agent: claude-opus
Result: done
Release: 1.6.11
Lane: A

## Journey status
No journey change (planning only). Target journey this plan unblocks: "mix a song with no plugins installed and export it" (DAW-FEATURE-MATRIX section 7 row "Multitrack song with … EQ/compression", today blocked).

## What I found (code read, not assumed)
- Native DSP for 8 built-in insert types already exists: `native/audio-service/src/Dsp.h` `FxType` Eq(4-band), HighPass, LowPass, Compressor, Limiter (look-ahead, latency via `latencyFor`), Gate, Delay, Reverb; `Chain` with atomic `InsertParams`; `kParams = 16`, `kTypeCount = 9`.
- The project model stores `track.inserts` / `master.inserts` (`src/shared/audioInserts.ts`, strict validation: unknown type or wrong params length refuses the chain).
- `AudioEngine.setInsert` exists (`src/main/audioEngine.ts:90`) but NOTHING calls it: saved inserts are not sent to live playback, and `musicRenderRefusal` (`src/shared/music/availability.ts:9`) refuses mix export with "Saved insert effects". This is why the chips "do nothing".
- `TruePeak` (BS.1770, 4x) already exists in `Loudness.h` — reused for the true-peak limiter.
- Plugin automation lanes (`pluginParam`/`pluginMix`) exist; built-in params need their own addressing (format change).
- `InsertStrip.tsx` exists but is not mounted; mounting is MX5c (queued).

## Task files written (planning/queue)
| File | Id | Model | Size | Depends |
|---|---|---|---|---|
| 3589a-NATIVE-builtin-fx-live-and-export-wiring.md | NATIVE-builtin-fx-live-and-export-wiring | opus | medium | this plan |
| 3589b-ARCH-builtin-fx-format-v2-g4.md | ARCH-builtin-fx-format-v2-g4 | opus | small | this plan |
| 3589c-NATIVE-builtin-fx-parametric-eq.md | NATIVE-builtin-fx-parametric-eq | opus | medium | 3589a, 3589b + G4 approved |
| 3589d-NATIVE-builtin-fx-dynamics-truepeak-sidechain.md | NATIVE-builtin-fx-dynamics-truepeak-sidechain | opus | medium | 3589a, 3589b + G4 |
| 3589e-NATIVE-builtin-fx-delay-reverb-chorus.md | NATIVE-builtin-fx-delay-reverb-chorus | opus | medium | 3589a, 3589b + G4 |
| 3589f-NATIVE-builtin-fx-saturation-utility.md | NATIVE-builtin-fx-saturation-utility | opus | medium | 3589a, 3589b + G4 |
| 3589g-FEATURE-builtin-fx-automation-presets.md | FEATURE-builtin-fx-automation-presets | opus | medium | 3589a, 3589b + G4 |
| 3589h-UI-builtin-fx-editors.md | UI-builtin-fx-editors | opus | medium | MX5c, 3589c, 3589g |
| 3589h1-UIREVIEW-UI-builtin-fx-editors.md | UIREVIEW-UI-builtin-fx-editors | opus | small | 3589h |
| 3589i-UI-builtin-fx-editors-dynamics-time.md | UI-builtin-fx-editors-dynamics-time | opus | medium | 3589h, 3589d, 3589e, 3589f |
| 3589i1-UIREVIEW-UI-builtin-fx-editors-dynamics-time.md | UIREVIEW-UI-builtin-fx-editors-dynamics-time | opus | small | 3589i |
| 3589j-QA-builtin-fx-song-journey-cpu-licences.md | QA-builtin-fx-song-journey-cpu-licences | sonnet | medium | all of the above |

Every DSP task carries: RT safety (no allocation/lock/IPC in the callback), automatable parameters, factory presets, offline vs real-time null test, CPU budget per instance at 64/128/512 frames, PDC for latency, licence row in docs/THIRD-PARTY-AUDIO.md (own code / public-domain formulas only). Each UI task is followed by a UIREVIEW. All sort before 3590/3597-QA-1.6.11.

## Codex decisions (claude-opus)
- **Wire before extend**: 3589a makes the 8 existing types audible and exportable with no format change, so 1.6.11 gets a usable mix even if the G4 gate waits.
- **G4 gate**: new types, appended params, `kParams` 16 -> 32 and built-in automation lanes are a project-format change. 3589b writes `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` (`Approved: pending`) and lands only a forward-compatible reader (unknown insert kept verbatim, bypassed, never refuses the project). 3589c–g stop with `Result: waiting` until it says `Approved: yes`.
- **Append-only**: new params on existing types go at the end with defaults that reproduce today's sound bit-identically; the old 4-band `eq` stays, the new `parametricEq` is a separate type.
- **Sidechain**: 3589d builds the DSP key input with a "no key = self" safe default; routing a key from another track stays DAW-GAP-SC1/SC2 (proposed).
- **Editors**: React editors docked in InsertStrip; the DAW-E5 `EditorWindows` registry is reused for keys/placement only. A detached built-in editor window would be a new window type (architecture) and is out of scope.
- **Editors split** into 3589h (generic + EQ) and 3589i (dynamics/time/mod/sat/utility) to keep each within 1–3 hours.
- Convolution reverb remains 3591 (1.6.12), which already depends on this plan.

## Docs
- docs/DAW-FEATURE-MATRIX.md row E "Built-in effects": release column now "1.6.11 planned", plan scope listed. (Goal asked for it; `docs/DAW-FEATURE-MATRIX.md` was not in the Owns line — recorded as a deviation. `git diff --stat develop...lane-b -- docs/DAW-FEATURE-MATRIX.md` printed nothing, so no lane B overlap.)

## For the manager
- **MX5c ordering**: `planning/queue/MX5c-strip-insert-send-slots-ui.md` (and MX5a, MX5c1) sort AFTER `3599-R-release-1.6.11` because their names start with letters, yet 3589h depends on MX5c. Renaming them (e.g. to 3588m…) is outside my Owns; please rename, or 3589h will report `waiting`.
- G4 approval for `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` is needed after 3589b runs.

## Tests
None run: planning-only task (no product code changed). `git diff --stat` check quoted above.

## Commits
See the commit with subject `1.6.11 plan: PLAN-DAW-built-in-effects …`.

## Not done / follow-ups
None beyond the queued files.

## Manager: delete
None.
