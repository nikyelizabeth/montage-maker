Task: T29-5-tsm-build-step-5 (plan task 5 = A5, Stage A verification) · Result: partial (committed; some checks not done)

Changes:
- `docs/HANDOFF.md`: Verification log entry for A5.
- `docs/CHECKLIST.md`: A5 ticked, with what was not covered.
- No source change (one experimental edit to `TimelineView.tsx` was reverted). Local check scripts `planning/app/checks/t29-5-*.js` and screenshots `planning/app/shots/t29-5-*.png` (untracked).

Commits: d61910f TSM: plan task 5: stage A verification (in-app checks, HANDOFF/CHECKLIST)

Checks:
- typecheck clean. Tests/build not re-run: no source changed since the earlier run (typecheck clean, `npm test` 774/774, build ok). `out/` currently holds a build made with the reverted experiment (gitignored); rebuild before the next in-app run.

Deviations / open questions:
- Harness at DPR 2 (CDP emulation, unfocused pop-out) reports "not repainted": the repaint arrived after the settle time. A delayed redraw was tried and reverted. Check by eye at real 200% scaling.
- Vertical row scroll (20 px) became 0 after pop-out/dock back (probably clamped in the pop-out). Zoom and horizontal scroll were kept.
- Not done: 3/40/64-panel measurements, hidden-rows continuity, maximise redraw numbers, Select matching flipping up (unit test only).

In-app checks: detached 900x500 DPR 1 pass; 1400x800 DPR 1.5 pass; DPR 2 inconclusive; dock/undock keeps zoom and horizontal scroll pass; earlier run: double-click jump/highlight and Select matching downward pass. Screenshots: `planning/app/shots/t29-5-*.png`.

Manual checks needed: pop-out timeline at real 150%/200% scaling and after maximise; hidden rows across dock/undock; 3, 40 and 64 panels in the pop-out.
