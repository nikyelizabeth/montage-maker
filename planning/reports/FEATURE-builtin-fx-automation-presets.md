# FEATURE-builtin-fx-automation-presets (3589g / queue 3499ug)
Agent: claude-opus
Result: done

Journey status: no journey stage changed. There is no UI yet: lane picker entries and the preset menu are built by 3499uh. The engine, project model and preset store are ready for them.

## What and why
Built-in effect parameters (and their dry/wet) can now be automated, and users can keep their own presets per effect type.

Touched modules: shared automation model (`src/shared/music/automation*.ts`), shared insert tables (`src/shared/audioInserts.ts`), main (`src/main/insertPresets.ts`), native engine (`RtEngine.h`, `Main.cpp` lane parsing, `Dsp.h` Chain hook), tests.

### cp1: lane addressing (commit 6495490a)
- New lane props `insertParam` (`param.slot` = insert id, `param.key` = INSERT_PARAMS key) and `insertMix` (`param.slot` only). Lanes are addressed by stable id + key, so reordering the chain or appending parameters never moves a lane onto another effect.
- Lane values are 0..1. `paramToNorm` / `normToParam` map them through the shared range: logarithmic for Hz/ms/s ranges that span at least a decade and start above 0, linear otherwise. Choices snap to their steps and play as holds.
- `paramAutomatable`: continuous parameters plus choices marked `automatable`. Mode switches and latency-changing choices (look-ahead, oversampling, sync, note, key source, peak mode) are excluded.
- `automationInsert.ts`: `insertLaneState` gives the engine address or a notice. A lane whose insert is deleted, whose insert comes from a newer version, or whose key is unknown is KEPT and not played. `orphanInsertLanes` lists such lanes, and `removeLaneCommands` deletes one lane as one undo step.
- Snapshot and wire: kinds `insertMix` (0..1) and `insertParam` (value in the parameter's own unit, wire bound ±1e6). `pos` is the chain position 0..5 and `param` is the table index 0..31. Log and choice lanes are re-sampled every 64 samples so the engine's linear interpolation follows the curve.
- Plugin lanes are unchanged: same validation, same snapshot, same wire form (test (c)).

### cp2: engine (commit 3458df91)
- `AutoKind::InsertMix/InsertParam`, validation (position, parameter index, range) and resolution per node: up to 16 parameter lanes per position; any more are counted as `ignored`.
- `runChainAutomated`: when a node has built-in lanes, its chain runs in pieces cut on a 64-sample content grid. Each piece plays the lanes' values at the start of its grid cell, so the output does not depend on callback size (live == offline). There is no allocation and no lock. Touch/latch/write/off use the existing generic path (`modeOf` / `overridden` in the snapshot), unchanged.
- `Dsp.h`: `Chain::process` takes an optional `ChainAuto` (per-position parameter mask + values, dry/wet). Without it the behaviour is identical.

### cp3: user presets (this commit)
- Shared (`audioInserts.ts`): user preset store `montage-insert-presets` v1 (≤1000 presets, names 1..80 chars, `factory.*` ids refused) with `addUserPreset` / `renameUserPreset` / `deleteUserPreset`. Factory presets are read-only.
- Single-file `montage-insert-preset`: `presetFileText` writes version 1 when a 1.6.10 build can read the preset and version 2 otherwise. `parsePresetFile` refuses, with a message: files over 64 KB, non-JSON, wrong format, a newer version / type / parameter count ("made with a newer version"), and out-of-range or non-number values. Nothing is clamped or partially applied.
- Main (`insertPresets.ts`): the per-profile store `insertpresets.json`, or a sealed `insertpresets.enc` on protected profiles. A damaged file is renamed aside, and a plaintext leftover is sealed aside. A locked profile is refused. Import checks the size before reading. Export is refused on a protected profile, so preset data never leaves the encrypted store as plaintext.

## Tests (real output)
- `test/automationInsert.test.ts`: 7/7 pass. Covers (a) a lane survives reordering, (b) a deleted insert leaves a removable orphan, (c) plugin lanes unchanged, the mapping, validation, snapshot/wire, and modes.
- Automation/insert/protocol suites: 83/83 pass (13 files).
- `test/insertPresets.test.ts`: 4/4 pass. Covers save → reload → apply identical, a bad file refused with a message, the protected profile sealed with no plaintext, export refused, and locked refused.
- `npm run build:native`: ok. `hw.ps1 test-rt` (mm-rt-test): **ALL PASSED**. New fixture: `3589g: built-in parameter + dry/wet lanes (EQ gain 0 -> +12 dB over 1 s), live == offline at 64/333/512, no allocation`, level after ramp 3.923 (+12 dB = 3.981), at 0, 1 and 3 workers. Existing parity tests (`graph chains ... max |diff| 0`) are unchanged.
- `hw.ps1 test-native`: tests 120, pass 118, fail 0.
- `npm run typecheck`: clean. Full `npm test`: tests 4567, pass 4562, fail 0, skipped 5. `npm run build`: ok. `npm run docs:map`: regenerated.

## Decisions (Codex decision)
- **Lane values 0..1 rather than real units.** The task text asks for normalised lanes. The format note (d) says "real unit". I chose 0..1 because the generic lane machinery (one range per prop, lane drawing, recording, validation without knowing the chain) works unchanged, and an orphan lane is still valid data. Range checking against the table happens when the lane is compiled to engine values (`normToParam`), so it is never out of range.
- `Dsp.h` was edited although it is not in Owns. The change is a small, additive, optional `ChainAuto` parameter. Without it the parameters cannot reach the chain without the audio thread writing the control atomics, which would race with the user's static value. The default behaviour is unchanged (all parity tests are bit-exact).
- Small edits outside the listed Owns: `automationOps.ts` (one rule: effect lanes name a slot), `automationWire.ts` (wire kinds), and the new file `automationInsert.ts`.
- No audio protocol version bump. The app and the service ship together; an older service refuses a snapshot containing the new kinds ("lane kind is invalid") and keeps the previous automation.
- Export from a protected profile is refused (safest reading of "never write preset data unencrypted outside the profile store").

## Follow-ups
- `planning/queue/3499ugb-FEATURE-builtin-fx-presets-ipc.md`: IPC + preload bridge for list/save/rename/delete/import/export. 3499uh does not own src/main or preload, and it runs before 3499uh.
- 3499uh: lane picker entries ("Show automation lane"), the orphan lane notice and remove action (`INSERT_LANE_NOTICE`, `removeLaneCommands`), and the preset menu.

## Deviations
- No in-app checks: there is no UI in this task.

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was finished. Commits cp1 6495490a2, cp2 3458df913 and cp3/cp4 54507bd46 are on HEAD. Re-ran `node --import ./test/ts-hooks.mjs --test test/automationInsert.test.ts test/insertPresets.test.ts`: tests 11, pass 11, fail 0. No code changed. Result: done.
