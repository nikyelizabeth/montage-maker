## STATE (updated 2026-11-22 by Claude)
Last commit: d7e1558d3 STAB-live-residue: templates hint behind ? popover; browser badge 'Authorized · placeholder'; report (Claude)
Done: checkpoints 1-3 (M1/M2/theme evidence already landed in 13a058018 + cap-schedule-fire shots; report written)
Next action: none, task done.
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: STAB-capture-residue
Release: 1.7.4
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: none
Owns: Capture paths from REVIEW-1.6.23 / UIREVIEW-CAP-* (exact symbols at activation); planning/reports/STAB-capture-residue.md; docs/help/capture/ honesty only if wrong
Must-not-touch: new Capture features; GPL; docs/automation/exposed-commands.json; stable checkout/data; queues; weakening baselines
Tests: npm run typecheck; targeted capture* tests; structural preload bridge test if added; CAP harness via hw.ps1
Patent: none

# Goal
Clear **Capture residue**: REVIEW-1.6.23 M1 schedule fire with no editor/indicator attached; M2 structural test that preload exposes exactly one `capture` bridge; UIREVIEW theme/fire-path evidence gaps. **No new Capture features.**

# Acceptance
- Schedule fire without attached editor/indicator is refused or safely no-ops with honest UI (no silent fire).
- One structural test asserts single capture bridge on preload (or documents why already covered).
- Theme evidence for touched CAP screens beyond Mirage-only.
- Typecheck + targeted tests pass (quote output).

# Done when
Report committed; Status done. (No separate UIREVIEW unless visible chrome changes â€” then manager may add one.)

# Checkpoints
1. Residue checklist from REVIEW-1.6.23 + UIREVIEW-CAP-*. Done when in report.
2. Fix M1/M2 + evidence shots. Done when typecheck + tests pass.
3. Write report.

# Manager rules (1.7.4 Stabilization)
- No new features, no new dependencies, no data-format changes (unless additive fix), no network calls.
- Real hardware checks only when planning/OWNER-PRESENT exists dated today; agents never create OWNER-PRESENT or QUIET.
- Test windows on desktops 2/3/4 only; nothing added to docs/automation/exposed-commands.json; decoy must not reach new channels.
- Do not weaken gates/baselines (health, qa:ui, decoy cap, no-plaintext tests).
- PREP task MUST bump package.json/package-lock.json to 1.7.4.

# Manager decisions
- Prefer refuse/no-op over inventing a detached fire UI.
