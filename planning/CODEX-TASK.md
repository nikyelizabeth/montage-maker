## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) cp3a Modulation dialog + music.modulation command; cp1 93fcfc136, cp2 fdc27efca
Done: cp1, cp2, cp3a (music/modulationPanel.tsx + modulation.css, Mixer Add row 'Modulation…' + registry command (advanced tier, automation HELD), fixtures + command map)
Next action: cp3b: harness planning/app/checks/mixer-modulation.mjs (desktop mode, null clock): open dialog, add LFO square on a tone track volume, export mix, measure level swing; shots 7 themes x 2 sizes; help docs/help/music/modulation.md + README + COVERAGE; full npm test + build; report; UIREVIEW queue file.
Failing: none
Files in progress (uncommitted): none
Design decision (Claude): modulators are pure functions of project time + project data, so they are folded into ordinary automation lanes on the control plane (same pattern as applyVcas); no new RT code; audio follower is stored but not played (needs engine signal access: follow-up).

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-EP2-modulation
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-G4-VCA-macros
Owns: native/audio-service/**/modulat*, src/shared/**/modulat*, src/renderer/**/music/**/modulat*, test/**/modulat*, docs/help/music/**/modulation*, planning/reports/R12b-EP2-modulation.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; RT-safe modulation; project save/restore
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
EP-2 universal modulation: LFO/envelope/step/follower/MIDI-MPE on built-in or plugin params; depth/range/curve; combine with automation predictably; saved; undoable.

## Checkpoints
1. Modulator types + assignment model. Done when unit tests cover combine rules.
2. Plugin param + built-in targets. Done when integration tests PASS.
3. Help + Music Channel hooks. Done when shots+COVERAGE.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
