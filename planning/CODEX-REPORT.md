# UIREVIEW-DAW-E4a-fix: re-review of the plugin slot settings UI fix round

Agent: claude-opus
Result: done
Verdict: PASS (0 high, 0 medium; M1–M3 and L1–L5 fixed; 4 new low items go to queue-hold)

Journey: Music Studio songs with missing, other-version, unreadable or damaged plugin slots open and play. Each state's next action appears inside its own slot and is visible and focused at 1366x768. A missing plugin shows on the mixer insert chips. No journey stage regressed.

Evidence: `npm run build` ok. `hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs`: `uireview-daw-e4a: 40/40 as expected`. I read 66 shots myself: 6 states in 7 themes at 1366x768, 6 states in mirage/light/hc at 1920x1080, the mixer strip at both sizes and the mixer chips in 4 themes.

Left (low, review-loop cap): N1 the dimmed Dry/wet text is hard to read in Light and High contrast. N2 the panel header is a collapsible Section, so it is a second way to close the panel next to Cancel. N3 at 1920 the dialog jumps and scrolls when a panel opens (the shared Dialog, same cause as L6). N4 the bypass tooltip covers the Dry/wet label. These are in planning/queue-hold/3540a1c-POLISH-DAW-E4a-slot-ui.md.

Full report: planning/reports/UIREVIEW-DAW-E4a-fix.md
