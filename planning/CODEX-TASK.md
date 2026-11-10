## STATE (updated 2026-11-10T19:55Z by claude-opus)
Last commit: (cp2) ARCH-B2 evidence + report (after 00b686e3 cp1)
Done: cp1 (registry, descriptor, adapters, unit parity), cp2 (harness arch-b2-slice 11/11, qa:ui pr 0 new diffs, perf A/B + perf:arch PASS, full npm test 3248/3249 pass 1 skipped, build ok); report planning/reports/ARCH-B2-vertical-slice-music-video-bar-docking.md
Next action: none in this task; next is 3511zz3a UIREVIEW, then the manager's G2 review.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: 00b686e3, (cp2 commit)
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
