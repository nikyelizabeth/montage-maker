# Task

Status: queued
Model: sonnet
Id: IMM-object-ui
Release: 1.8.8
Slice: A (objects and speakers)
Lane: A
Size: medium
Owns: src/renderer/src/components/music/ObjectPanner*.tsx (new), src/renderer/src/components/music/SurroundPanner.tsx, src/shared/commands.ts, docs/help/, docs/help/COVERAGE.md, test/, planning/app/checks/
Must-not-touch: stable checkout/data, runner scripts, global styles outside tokens, engine code
Tests: npm run typecheck; command-registry + inspector tests; harness check via planning/hw.ps1 check planning/app/checks/<imm-object>.mjs; npm test; npm run build
Depends: IMM-object-dsp
Output: validated SHA(s), screenshots, planning/reports/IMM-object-ui.md

## Goal
3D object panner (top/side views, numeric X/Y/Z fields, keyboard nudging, automation record/write via existing modes) for objects/beds, reusing the SurroundPanner component, shared tokens/components and registry commands (Ctrl K searchable). Visual direction: reuse existing panner look; no new visual language. Priority tiers: Primary = position on selected object; Secondary = size/spread in inspector; Advanced = coordinate units, layout view.

## Checkpoints
1. Platform fit (Reuses/Registers/Specialised/Tests) written in the report. Done when each command id is listed.
2. Implement UI + commands + help page + tutorial (J1/J4 subflow). Done when keyboard-only and numeric alternatives work, undo names are shared-style, all themes render.
3. In-app harness (1-2 checks): create object, move, automate, save/reopen. Read the screenshots in every theme and tabulate differences per CURRENT-RULES. Queue `51271-UIREVIEW-IMM-object-ui.md` (template planning/templates/UIREVIEW-TEMPLATE.md, Opus) placed before REVIEW-1.8.8; one fix round max per the review-loop cap.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-object-ui ... (Claude)`.
