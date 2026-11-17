## STATE (updated 2026-11-16 by claude-opus)
Last commit: 0ab7daa30 code; final commit = help, harness, report (task done)
Done: TASK DONE. Help music/dme-stems.md + COVERAGE + README + offline help; harness r12b-dme passAll, shots; report planning/reports/R12b-dme.md; build ok. cp1 role tags + DME stem mode (src/shared/music/dmeRoles.ts; audioRender StemMode 'dme'/STEM_MODES/planStems; exportGoals Stems > Dialogue, music, effects + stemModeText; RenderMixDialog option); cp2 Combined auto-map (combined bridge + all clips from project media -> dialogue). test/dmeRoles 6/6, exportMusicRoute 6/6, native dmeStemsNative 1/1 (2 LSB = 3-stem rounding bound), typecheck clean.
Next action: none (follow-up R12b-dme-picker proposed in the report; not queued, planning/queue* is Must-not-touch)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-dme
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-stems-midi
Owns: src/shared/**/dme*, src/main/**/stem*, test/**/dme*, docs/help/music/**/dme*, planning/reports/R12b-dme.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
DME bus roles + stem export labelling; Combined auto-map when R13-combined-model ready (soft).

## Checkpoints
1. Role tags + DME export. Done when stems labelled; tests PASS.
2. Combined auto-map when R13-model ready. Done when Combined fixture maps, or report waiting named.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
