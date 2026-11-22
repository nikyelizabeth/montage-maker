## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-compound-b cp3-4)
Done: cp1, cp2, cp3 harness (tl-compound-ui.mjs, 9 PASS), cp4 (full suite, MAP, report, log). Result partial: nested preview-vs-export parity moved to queue/TL-compound-c-nested-export-parity.md
Next action: none for this task (Status done); TL-compound-c is queued
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: TL-compound-b
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-compound
Owns: src/renderer/src/components/ compound breadcrumb / group-ungroup chrome on timeline+inspector+context menu; src/shared/commands.ts compound commands; test/ compound UI fixtures; planning/reports/TL-compound-b.md; planning/app/checks/ one harness
Must-not-touch: multicam model; docs/help (B); docs/automation/exposed-commands.json; stable data; runner; src/main/render.ts (flatten already wired)
Tests: npm run typecheck; test/compound.test.ts; harness group/open/edit/return/trim/ungroup/undo/save-reopen; full suite before stage end
Patent: none

# Goal
Finish TL-compound: the UI half. Render/preview side is DONE (TL-compound commit: `flattenCompounds` in src/shared/oplayer/compound.ts, wired in render.ts `batchArrangement`, preview `engine.ts` and `monitorPainter.ts`).

# Checkpoints
1. Register commands `compound.group` / `compound.ungroup` (+ open compound) in src/shared/commands.ts (ops `compound.group|ungroup` exist in defs.ts); context menu + Inspector entries; respect track locks. Done when command-registry tests pass.
2. Breadcrumb on the timeline: open a compound host as its sequence (existing active-sequence/tabs), "Parent" crumb returns and selects the host. Done when harness shows open/edit child/return.
3. Harness: group scene range, open breadcrumb, change child, return, trim parent, undo, ungroup, save-close-reopen; preview vs export frame within ARCH-3 tolerance for a nested project. Done when quoted output passes.
4. Typecheck + targeted tests + full suite; MAP regenerate; commit.

# Manager decisions
- Known limits of `flattenCompounds` (record in report): host effects/filter are not applied over the group; partial trims of reverse/boomerang children at the host window edge drop that child; batch>0 arrangements are not flattened.
