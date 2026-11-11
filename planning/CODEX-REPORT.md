# CODEX-REPORT: FIX-UX-export-normal-and-advanced-review

Agent: claude-opus
Result: done (last UI review queued: planning/queue/3511c1b-UIREVIEW-FIX-UX-export-normal-and-advanced-review.md)

Journey status: export journeys (Video export, Music mix, Music Video export) unchanged end to end: same entry points, same ExportRequest / RenderRequest, presets and defaults. Layout fix round only.

Fixed (4 medium review findings): export window fixed height so the Normal|Advanced switch never moves (harness measures window coordinates now); estimate is one footer line "≈ size · time · free" with Estimate details opening the breakdown (disk-space warnings stay visible); Normal summary carries ≈ size · time; Advanced starts with nav + pane, Quick choice removed, Before you export below; Music footer Cancel then primary.

Evidence: typecheck clean; export tests 40/40; full npm test 3728 tests / 3725 pass / 0 fail / 3 skip; build ok; harness ux-export-normal-advanced 36/36 at 1366x768 and 36/36 at 1920x1080 (7 themes, 84 shots); 5 side-by-sides recomposed and read.

Full report: planning/reports/FIX-UX-export-normal-and-advanced-review.md.
