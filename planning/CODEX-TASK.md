## STATE (updated 2026-11-14 by claude-opus)
Last commit: (this commit) R12b-dither-src cp1
Done: cp1 (own SRC + mono fold-down + final-stage TPDF in src/main/exportResample.ts; request sampleRate/channels; render job converts engine float; DEPENDENCIES/CODEC-LICENSING rows)
Next action: cp2 — export rate/channels controls in RenderMixDialog + help page, then full npm test + build, report.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R12b-dither-src
Release: 1.6.12
Lane: A
Size: medium
Depends: DAW-GAP-MT1-meter-engine
Owns: native/audio-service/**/src*, native/audio-service/**/dither*, src/main/**/export* (SR/bit-depth path), test/**/dither*, test/**/src*, docs/CODEC-LICENSING.md (rows only), docs/DEPENDENCIES.md (rows only), planning/reports/R12b-dither-src.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; GPL SRC libraries; changing export defaults without owner
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; deterministic fixture vectors
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Licence-clean deterministic sample-rate conversion + final-stage dither; export SR/bit-depth/mono-stereo controls.

## Checkpoints
1. Choose/implement SRC+dither with DEPENDENCIES row. Done when licence ok and offline fixtures match tolerances.
2. Export controls + help. Done when WAV bit-depth/SR matrix tests PASS.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
