## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) R12b-reference-match cp1
Done: cp1 (analysis compare + suggestions: src/renderer/src/components/music/referenceMatch.ts, test/referenceMatch.test.ts 9/9)
Next action: cp2 - referenceMatchPanel.tsx (load reference file via decodeAudioData + PcmAnalyser in slices, live mix capture from master scopes, move list with checkboxes, Preview = matchCommand batch one undo step, Undo via undoScope('music') when scopedUndoLabel is "Reference match"), mount in MasteringPanel, help docs/help/music/reference-match.md + shot, full npm test + build.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-reference-match
Release: 1.6.12
Lane: A
Size: medium
Depends: DAW-GAP-MT1-meter-engine; R12b-strip-core
Owns: native/audio-service/**/reference*, src/renderer/**/music/**/reference*, test/**/reference*, docs/help/music/**/reference*, planning/reports/R12b-reference-match.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Reference-track match assist: analyse compare + suggested moves; preview/undo. No competitor trademark names.

## Checkpoints
1. Analysis compare + suggestions. Done when fixture report shows suggested moves.
2. Preview/undo + help. Done when tests PASS.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
