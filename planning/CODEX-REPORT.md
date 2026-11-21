# 0900b21a-FIX-LAY-pip-review

Journey status: no journey stage changed; no product code changed.

Agent: claude-opus
Result: partial

- LAY-pip code is only on lane-b (b5aea4847); `PipTemplatesFields.tsx` is absent on develop, so the Inspector/Place/all-theme shots (cp1-3) cannot be taken in lane A.
- cp4: registry gap: Inspector Add corner calls `addPipPanel` directly; `src/shared/commands.ts` has no PiP entry (Ctrl K finds nothing). Layers Place is a different operation (moves an overlay layer, undo `Layer: <label>`).
- cp5: preview-toolbar clipping at 1366x768 is pre-existing (b5aea4847 touches no toolbar code).
- Follow-ups: planning/queue/0900b21aa-FIX-LAY-pip-review-b.md (waits for LAY-pip on develop), planning/queue/0900b21b-UIREVIEW-LAY-pip.md.
- Full report: planning/reports/FIX-LAY-pip-review.md.
