# CODEX-REPORT: FIX-ux-audit-fix-batch (3490a-3490g)-review

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-ux-audit-fix-batch (3490a-3490g)-review.md

Journey: no regression. Studio bars (Video Quick/Advanced, Music, Music Video) and the Library first run work at 1366; Export, AI and Undo/Redo stay visible.

- U1: one shared studio-bar action order (Quick|Advanced, estimate, Export, More, AI); the switch no longer jumps sides.
- U2: `file.export` reads "Export video…", so the Music File menu shows "Export video…" / "Import ▸" / "Export ▸".
- L1/L2/L3: bar-fit harness loads a song and asserts visible transport + order; ux-audit Split stop reaches "Split / Trim"; Library switcher centred above the create card.

Tests: typecheck clean; headerLayout+uiReachability+commands 45/45; full npm test 3605 tests, 3600 pass, 0 fail, 5 skip; build OK. Harness: ux-combined-bar-fit ALL PASS, arch-b2-slice ALL PASS, ux-audit-shots 1366x768 all stops ok.
Open: a harness-only Browser-page pill issue (see full report) for the 3490z2 reviewer. Not re-shot: the Studio, Hardware, Gray and Pink themes (DOM order + label only).
