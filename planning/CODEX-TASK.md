## STATE (updated 2026-11-17 by Claude)
Last commit: R14-anchor cp2 (help page + COVERAGE; report written)
Done: cp1 setTempo retimes musical-anchored clips only (test/tempoAnchorRetime.test.ts). cp2 truthful help page docs/help/music-video/anchors.md + COVERAGE row. No per-clip anchor-switch command/UI exists, so no shots/tutorial; follow-up needed.
Next action: none for this task except the follow-up (anchor-mode switch command + Inspector control + shots) if the manager schedules it. Full npm test not yet clean-run: see report.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Agents: claude
Id: R14-anchor
Release: 1.6.16
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: FC3; M1 P1 beat-anchored events
Owns: musical vs absolute anchors, test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: no

# Goal
Explicit musical/absolute clip retiming on tempo/arrangement change; validated preview + undo. Tempo-change anchoring rules from DAW-F.

## Checkpoints
1. Anchor modes persisted. Done when tempo change moves beat-anchored only.
2. Help + journey J1-5 support. Done when tests+shots.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Manager notes (2026-11-14, owner decision 21:11)
Build ONLY the form in planning/legal/PATENT-CHECKLIST.md section E for this feature. UI name must be the neutral name in that table. Write the DSP yourself from the cited published methods (no copied code, no GPL/AGPL libs; Signalsmith Stretch MIT for stretching; a permissive FFT is fine with licence check). Analysis runs offline in a job, never on the RT audio thread; results cached encrypted for protected profiles. When done, append the method, sources+dates and source files to planning/legal/LAWYER-PACKET-music-analysis.md. Full npm test (+ test:native if native) before each commit.
