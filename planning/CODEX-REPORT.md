# UIREVIEW-DAW-E5a: plugin editor UI review

Agent: claude-opus
Result: done
Verdict: FAIL (0 high, 3 medium, 6 low)

Journey: Music Studio, hosted plugin editor: open, dock, show and close all work at 1366x768, 1440x900 and 1366x768 @150 % in all 7 themes. No crash, no data loss, no stage regressed. The findings are usability only.

Evidence: `npm run build` ok. New review harness `hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs`: `uireview-daw-e5a: 42/45 as expected`. The 3 NOTEs mean the slot was already running when the song reopened, so there was nothing to refuse.

Medium findings:
- M1: a new editor opens at the first display's work area +80,80, far from the app window or on another monitor, with no cascade.
- M2: the Editor button is drawn pressed while the editor is shown, but clicking it does not dock it.
- M3: in Mix view, the Plugin editors list becomes a full-height, mostly empty side column.

Next: planning/queue/3550a1a-FIX-DAW-E5a-review.md, then the re-review planning/queue/3550a1b-UIREVIEW-DAW-E5a-fix.md.

Full report: planning/reports/UIREVIEW-DAW-E5a.md
