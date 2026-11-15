## STATE (updated 2026-11-15 by claude-opus)
Last commit: (cp1 commit pending) R12b-stems-midi cp1 audit
Done: cp1 (gap list in planning/reports/R12b-stems-midi.md: only multi-format batch variants missing)
Next action: commit cp2 code (request variants + stemVariants.ts + main batch + dialog "Also save as"), then help/COVERAGE/harness shot, full test + build.
Failing: none (stemVariants 5/5, native stems 3/3, related 77/77, typecheck clean)
Files in progress (uncommitted): src/shared/audioRender.ts, src/shared/stemVariants.ts, src/shared/exportGoals.ts, src/main/audioPlaybackIpc.ts, src/renderer/src/components/music/RenderMixDialog.tsx, src/renderer/src/styles.css, test/stemVariants.test.ts, test/native/stemVariantsNative.test.ts

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-stems-midi
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-formats
Owns: src/main/**/stem*, src/shared/**/stem*, src/shared/**/midiExport*, test/**/stem*, docs/help/**/stems*, planning/reports/R12b-stems-midi.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Track stems + MIDI + multi-format batch via existing export queue (extend D17; do not rewrite).

## Checkpoints
1. Audit D17 gaps vs DAW-F stems/MIDI acceptance. Done when gap list in report.
2. Implement missing batch variants. Done when null/hash tests PASS; help updated.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
