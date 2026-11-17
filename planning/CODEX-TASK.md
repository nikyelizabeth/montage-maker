## STATE (updated 2026-11-16 by claude-opus)
Last commit: (this commit) cp1+cp2 code
Done: shared/mixerViewLoudness.ts (bridge readout vs -14/-16/-23 targets, fixtures 5/5), shared/mixerViewPresets.ts (save/recall/rename/delete, protected = layout only, 6/6), music/mixerViews.tsx (LUFS card beside Master, Views menu), Mixer.tsx wiring, mixer.css; typecheck clean
Next action: harness check + shots (Views menu, LUFS card live via mastering scopes command), help docs/help/music/mixer-views.md, report, full npm test + build, final commit
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-mixer-views-meters
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-meter-scopes-MT2; R12b-G4-VCA-macros
Owns: src/renderer/**/music/**/mixer*, src/shared/**/mixerView*, test/**/mixerView*, docs/help/music/**/mixer*, planning/reports/R12b-mixer-views-meters.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Meter-bridge LUFS block wired to MT1/MT2 + custom saved mixer views.

## Checkpoints
1. Meter bridge LUFS block. Done when readout matches fixtures.
2. Custom mixer views save/recall. Done when tests+shots.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
