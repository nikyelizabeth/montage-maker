## STATE (updated 2026-11-15 by claude-opus)
Last commit: 3677ab320 cp1; cp2 = this commit (R12b-multiband cp2 ... [major])
Done: cp1, cp2 (editor drawing + unused-band filter, help strip-multiband.md + shot, harness strip-multiband.mjs passAll 1366/1440, report)
Next action: none - task done; UI review queued as planning/queue/3712e1-UIREVIEW-R12b-multiband.md
Failing: none (full npm test 5450/2 fail/8 skip; both failures were pins fixed in this commit, re-run 18/18)
Files in progress (uncommitted): none (dirty planning/* files were dirty on entry; not mine, not committed)

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-multiband
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-strip-core
Owns: native/audio-service/**/multiband*, src/renderer/**/music/**/multiband*, test/**/multiband*, docs/help/music/**/multiband*, planning/reports/R12b-multiband.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; latency reported to PDC
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
MX-7 multiband compressor (3–5 bands); linear-phase only if measured feasible; latency→PDC.

## Checkpoints
1. DSP bands + fixtures. Done when tolerances table quoted.
2. Latency→PDC + UI + help. Done when tests PASS.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
