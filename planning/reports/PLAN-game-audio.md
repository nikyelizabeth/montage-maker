# PLAN-game-audio
Agent: Claude
Result: done (planning only, no product code, no tests run)

## Outcome
Game Audio toolset planned as four releases after 1.8.11b. No free semver slot, so labels 1.8.11c/d/e/f (precedent 1.8.4b / 1.8.11b); the manager sets the runner semver at each prep. 1.8.12+ not renumbered, no scope dropped; RELEASE-MAP.md updated (the old "(after 1.8.11) PLAN 5260" row replaced by four rows).

Shared binding acceptance + reuse audit + manager decisions: planning/replan/game-audio/SHARED-ACCEPTANCE.md.

Audit (grep/ls, develop 2026-11-21): already present: src/shared/gameMetadata.ts (3591g, GameExportProfile registry), src/main/library/loopFind.ts, src/shared/loudnessPresets.ts, src/shared/stemVariants.ts, src/main/interchange/{otio,edl,sendTo}.ts, jobs, mediaDuplicates. Not present (so tasks carry Depends/`waiting`): 1.8.7 clip launcher, 1.8.4 variations, 1.8.9 ADR, 1.8.3 captions, Whisper/Silero pack, R12b-EP2 modulation, Acoustic Space Designer.

## Task files (planning/queue unless noted) and addendum coverage
| File | Addendum row |
|---|---|
| 5278a1-G-audit-contract | G1 batch exports + asset validation (manifest contract) |
| 5278a2-G-batch-export | G1 batch game-ready exports (engine folder/naming/rate/loop metadata presets) |
| 5278a3-G-asset-validation | G1 asset validation (formats, peaks/LUFS, naming, missing files, durations; textures = rule slot only until Image Studio) |
| 5278a4-G-sfx-variations | G1 SFX variation generator (pitch/volume/layer/transient/random -> variant banks) |
| 5278a5-G-loop-ambience | G1 seamless loop + ambience designer (offline render; native sustain loop stays DEFERRED) |
| 5278a6-G-help-demo | G1 help/tutorial |
| 5278aw/ax/ay, queue-hold 5278az | 1.8.11c REVIEW/QA/prep/R-release |
| 5278b1-G-engine-profiles | G2 Unity/Unreal/Godot export profiles (+ Godot loop/BPM metadata) |
| 5278b2-G-dialogue-database | G2 dialogue: character line database, pronunciation notes |
| 5278b3-G-dialogue-alignment-takes | G2 script alignment via Whisper, take management reusing ADR (lip-sync = later DEFERRED row, written in that task) |
| 5278b4-G-dialogue-bank-export | G2 dialogue bank export, localization + subtitle timing |
| 5278b5-G-help-demo-engines-dialogue | G2 help/tutorial |
| 5278bw/bx/by, queue-hold 5278bz | 1.8.11d gates |
| 5278c1-G-adaptive-model | G3 states, transition rules, open documented JSON format |
| 5278c2-G-adaptive-designer | G3 interactive soundtrack designer UI |
| 5278c3-G-adaptive-simulator | G3 game-state simulator preview (no new RT path) |
| 5278c4-G-adaptive-export | G3 export of stems + transition definitions |
| 5278c5-G-help-demo-adaptive | G3 help/tutorial |
| 5278cw/cx/cy, queue-hold 5278cz | 1.8.11e gates |
| 5278d1-G-engine-licence-check | Later: engine plugin licence gate (DEFERRED rows if unclear) |
| 5278d2-G-engine-bridges | Later: engine bridge plugins (file/importer-script bridges, per engine `go` only) |
| 5278d3-G-cinematic-roundtrip | Later: cinematic/cutscene round-trip (shot IDs, timecode, frame-accurate markers) |
| 5278d4-G-acoustic-3d | Later: 3D acoustic environments (offline bake on 1.8.8) |
| 5278d5-G-help-demo-later | Later help/tutorial |
| 5278dw/dx/dy, queue-hold 5278dz | 1.8.11f gates |

All 12 addendum items (4 G1, 2 G2 groups with dialogue split in 3, 1 G3 group split in 4, 3 later) are covered; "do now" hooks (3591g) already exist in code and are reused.

## Decisions
- Models: haiku for the three help/demo tasks; sonnet elsewhere (rules forbid opus without owner; native/RT changes explicitly excluded and split into a manager-gated native task if ever needed).
- Never planned: in-game runtime/middleware, Wwise/FMOD, console SDKs.
- Release files: R-release files in queue-hold per CURRENT-RULES (manager moves them after prep).

## Not done / follow-ups
None. Note: runner ordering relies on prefix 5278 sorting after 5277zz and before 5280. Files in queue-hold/ and the RELEASE-MAP edit are untracked/new: commit with `git add -f` for planning/reports and roadmap.
