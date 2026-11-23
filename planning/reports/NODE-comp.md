# NODE-comp report
Agent: claude
Result: done

## What / why
Node-based compositing as a second VIEW of the layer stack (never a second compositing truth).
- `src/shared/nodecomp/`: node model + validation, layer<->node mapping (canonical chain base -> merge(place(source)) ... -> output), evaluator, per-node content-hash cache, README.
- `src/renderer/src/components/nodecomp/`: `NodeCompPanel` (Layers inspector > Node view), pure edits in `nodeEdit.ts`.
- 4 held Ctrl K commands: `nodecomp.addSolid`, `nodecomp.addMerge`, `nodecomp.toggleSelected`, `nodecomp.backToLayers` (not exposed to automation).
- Edits that still fit the layer chain are written back to layers (one undo step); others become a session-only node-only draft with a badge. Stacks with unsupported layers (shapes, keys, masks, fades, keyframes, 3D ...) stay in the layer view with a stated reason (no fake empty graph).

## Layer-vs-node parity
Evaluator tests compare the node evaluator against an independent reference composite of the same layer stack (test/nodecomp*.test.ts). The GPU path stays gated: only the CPU evaluator ships; no second compositor process.

## Tests (real output)
- Earlier checkpoints: nodecomp 11/11, nodecompEdit 5/5; gate suite (qaUi, shortcutSnapshot, automation, uiSecurity, commands, nodecomp*) 92/92.
- Full `npm test` at the end: `ℹ tests 7256 / pass 7244 / fail 0 / cancelled 0 / skipped 12`.
- `npm run build`: succeeded.

## In-app checks
`planning/app/checks/nodecomp-ui.mjs` (1366x768, via hw.ps1): ALL PASS (graph lists 8 nodes for two overlays; select opens inspector; disabling a node marks it; disabling the base shows the node-only badge; Back to layers clears it; Add solid / Add merge show node-only badge).
Shots: planning/app/shots/nodecomp-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (Mirage and Light read by eye: text, selection and badge visible).
Note: the demo overlays point to a source the project does not contain, so the Layers list shows the existing "file no longer in project" warning; it does not affect the node view.

## Follow-ups / deviations
- UIREVIEW-NODE-comp queued (planning/queue/NODE-comp1-UIREVIEW-NODE-comp.md).
- Undo of a node edit is covered by the unit tests (layer write-back uses editLayers); the harness checks the node-only draft path instead because disabling the base is, by design, not a layer-chain graph.
- Not done: dragging nodes / free canvas wiring (selects only), node cache persistence for protected projects is memory-only (nothing sealed on disk, so nothing to leak).
