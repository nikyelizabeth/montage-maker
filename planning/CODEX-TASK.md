## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (NODE-comp UI + held commands)
Done: CP1; core model/validate/evaluate/cache/layers mapping (nodecomp 11/11); node view UI (NodeCompPanel in Layers inspector, nodeEdit.ts pure edits, 4 held nodecomp.* commands, CSS, command-map doc, shortcut + inventory fixtures); nodecompEdit 5/5; gate suite (qaUi, shortcutSnapshot, automation, uiSecurity, commands, nodecomp*) 92/92
Next action: none (NODE-comp done; UIREVIEW-NODE-comp queued in planning/queue). Harness nodecomp-ui.mjs ALL PASS, 7 theme shots, full npm test 7244 pass / 0 fail, build ok, report planning/reports/NODE-comp.md.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: NODE-comp
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: 3D-scene-render
Owns: src/shared/nodecomp/ (new: model, layerâ†”node mapping, evaluator, per-node content-hash cache, README); src/renderer/src/components/nodecomp/ (node view UI); src/shared/commands.ts + menuModel.ts (node-view commands only); test/nodecomp*.test.ts; planning/app/shots/nodecomp-* via harness; docs/MAP.md if regenerated; planning/reports/NODE-comp.md
Must-not-touch: 3D viewport/inspector files owned by 3D-UI; expression package (EXPR); docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; second compositor process
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/nodecomp*.test.ts; fixtures: lossless layerâ†”node round-trip for supported set, node-only badge when unmappable, cache invalidation, CPU/GPU parity tolerances vs layer view; harness for UI; full suite before final if CSS/tokens
Patent: none known

# Goal
Ship **node-based compositing** as an alternative **view** of the same compositing data: model, engine with per-node caching + GPU path/CPU fallback, and UI. Fold old 4998r/s/t. One evaluator; never a second compositing truth.

# Acceptance
- Supported layer stacks map losslessly to nodes and back; graphs that cannot show as layers open node-only with a clear badge.
- Evaluator matches layer-view output within documented tolerances; cache keyed by content hash.
- UI: create/connect/select/disable nodes; undoable; themes + taskbar-safe; Ctrl K commands.
- Protected: node caches sealed; lock clears; decoy denied.
- Feature flag respects `compositing3d` / compositing availability â€” no fake empty graph that claims AE parity.

# Done when
Tests + harness evidence; ready for UIREVIEW-NODE-comp.

# Checkpoints
1. Confirm Owns disjoint from 3D-UI / EXPR. Done when plan written.
2. Implement model + engine + UI. Done when acceptance fixtures pass.
3. Typecheck + tests + harness; commit.

# Manager rules (1.8.4b 3D + node + expressions)
- Additive only; protected plaintext forbidden; no GPL/AGPL; no OBS/libobs.
- RT audio never waits; nothing in exposed-commands.json; decoy unchanged.
- PREP asks manager for runner version; R Depends PREP + R-release-1.8.4.

# Manager decisions
- Merge 4998r/s/t; if overrun, split NODE+EXPR to 1.8.4d per 90-DEFERRED â€” never ship stub evaluator.

## Manager notes
- 3D-scene-render-b left CP4 (GPU) gated; build on the CPU/software path and keep GPU-only parts behind the same gate. Shared ui components; run test/ui/qaUi.test.ts before finishing.
