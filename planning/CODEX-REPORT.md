# CODEX-REPORT: UIREVIEW-R12b-G4-VCA-macros

Agent: claude-opus
Result: done (verdict FAIL)

Journey status: Music Studio mixing with VCAs works end to end (builder harness), but two usability defects need fixing before the VCA journey can count as done. The VCA settings panel is unreadable, and at 1366x768 the VCA strip controls are cut off.

Full report: planning/reports/UIREVIEW-R12b-G4-VCA-macros.md

Findings:
- high: VCA ⋯ panel has no background or border and draws over the strips in every theme. Cause: `.mx-vca-tools` doesn't get the `.mx-tools` popover surface rules (styles.css:883-884, :931).
- high: in the docked mixer at 1366x768 the VCA dB, M/S, Spill and ⋯ (and the track strip bottoms) are cut off.
- medium: Fold to faders overlaps the attribute checkboxes; the light 1366 panel shot caught only the tooltip; the keyboard walk wasn't verified.
- low (accepted or queued): VCA as a strip instead of the board's bottom VCA row (recorded Flexible deviation); dB wrap and HC ⋯ border (already in 3712ca).

Follow-ups: planning/queue/3712c1a-FIX-R12b-G4-VCA-macros-review.md, then the last review planning/queue/3712c1b-UIREVIEW-R12b-G4-VCA-macros-fix.md (review cap).

Checks: none run. This was a review of the committed shots; no code changed.
