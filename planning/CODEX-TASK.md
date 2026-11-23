## STATE (updated 2026-11-22 by claude)
Last commit: see git log
Done: cp1 shots (Mirage+Light x 3 sizes), cp2 decision recorded, cp3 toast, cp4 tests
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-ui-owner-pass-studios-repro2
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude
Size: small
Overlap-ok: yes
Depends: FIX-ui-owner-pass-studios-repro
Owns: components/documents/DocumentsWorkspace.tsx (status line); preview background / 1-item layout files; harness checks + shots under planning/app/shots/owner-pass-*; planning/design/DESIGN-DECISIONS.md
Must-not-touch: native/; docs/automation/exposed-commands.json; mixer files; stable data; project format

## Goal
Remaining checkpoints of FIX-ui-owner-pass-studios-repro (see planning/reports/FIX-ui-owner-pass-studios-repro.md).

## Checkpoints
1. Harness shots via planning/hw.ps1 (one check file, Mirage + Light; 1366x768, 2560x1440, 5120x1440 for padding): Documents, Video Quick, Video Advanced, Music Video. Done when planning/app/shots/owner-pass-*.png exist and gutters are visible; Read them.
2. 1-item preview: reproduce the 2-panel layout with one item in the harness; single full panel or documented keep in DESIGN-DECISIONS.md. Done when shot + decision recorded.
3. Documents "Created text document." into the status strip/toast (small shared hook). Done when a test or shot shows it outside the workspace.
4. qaUi/shortcut/automation/uiSecurity tests + typecheck.

## Manager decisions
- Banner (item 4 of parent): tested, not reproduced, no code change; do not revisit without an owner project that shows it.
