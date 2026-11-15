# CODEX-REPORT: FIX-R12b-G4-VCA-macros-review

Agent: claude-opus
Result: done

Journey status: Music → mixer → VCA (add, members, fader, Spill, Fold, export) passes in the real app at 1366x768 and 1440x900 (harness mixer-vca passAll at both sizes). No passing journey stage regressed: full suite 5412 tests, 5404 pass, 0 fail, 8 skipped.

Full report: planning/reports/FIX-R12b-G4-VCA-macros-review.md

- #1/#3: the VCA settings panel (portaled to body) now has the strip ⋯ popover surface in mixer.css: opaque, bordered, 220px, inside the window. Fold to faders is on its own row with "Nothing to fold" beside it when disabled.
- #2: in the docked mixer the VCA and macro strips take the visible board height, and their fader shrinks. At 1366x768 with Activity open, dB, M, S, Spill and ⋯ are in view (board 147px).
- #4/#5: the harness waits for the open panel in each of the 7 themes, probes the panel surface and the strip fit, and walks the strip with real keys (Tab order, focus rings, arrows, Enter/Esc on ⋯, Esc ends Spill). All pass at both sizes.
- Help mixer-vca.md updated; offline help regenerated.
- Manager: move planning/queue-hold/3712c1bb-UIREVIEW-R12b-G4-VCA-macros-fix.md back to queue (the last review round).
- Manager: docs/MAP.md and many planning/ files were dirty on entry (not mine) and were left uncommitted.
