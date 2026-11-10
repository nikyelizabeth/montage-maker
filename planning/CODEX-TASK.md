## STATE (updated 2026-11-10T12:40 by claude-opus)
Last commit: (cp1) studioRegistry + Music Video descriptor; bar/AdvancedView/CombinedPlayhead adapters
Done: cp1 (shared studio registry, descriptor-driven studioBarLayout + HeaderMontageStudioBar, AdvancedView grid from template when combined, combinedAxis TimeAxis/AxisStore adapter; unit parity 87/87, typecheck, lint:boundaries ok, MAP regenerated)
Next action: cp2 evidence: npm run build, harness interaction check for Music Video bar/docking/pop-out/preset/switch, perf:arch vs arch-perf-b1.json, qa:ui pr, full npm test; report + log.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: ARCH-B2-vertical-slice-music-video-bar-docking
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: large
Depends: 3502
Owns: Music Video studio bar + panel docking code paths, adapters in src/shared/studioFramework/, tests, planning/app/checks shot script
Must-not-touch: Video and Music studios (G2), saved formats (adapters only), shortcuts, native/

# Goal
B2 per ADR-001 Â§6 and audit Â§7 (D2(a)): move the Music Video bar and its panel docking onto the framework contracts through adapters. Must be identical for the user: visual (qa:ui 0 diffs), interaction (docking, detach/pop-out, multi-monitor re-fit, saved layout restore from 1.6.8 fixtures), and performance within D6 budgets. Report parity evidence per item; the manager then holds gate G2.

## Platform fit
- Reuses: B1 contracts, existing Music Video components via adapters
- Registers: Music Video StudioDescriptor + its panels
- Specialised: Music Video combined axis stays specific until B4
- Tests: qa:ui 0 diffs, docking/pop-out interaction tests, layout-restore fixtures, perf budgets
- New shared pattern?: no (uses B1)
- Workflow: Music Video editing + docking
- Priority tier: unchanged
- Map: Music Video bar rows unchanged
- Deviations from the board: none (parity)
