# CODEX-REPORT: MX5c-strip-insert-send-slots-ui
Agent: claude-opus
Result: done (full report: planning/reports/MX5c-strip-insert-send-slots-ui.md)

Journey status: Music mix journey gains built-in effects and send levels from the mixer strip (InsertStrip is now mounted). No stage regressed.

- Chips are buttons: a built-in chip opens "Effects on <track>" (InsertStrip with the clicked insert open), and the empty row and "+n" add. A plugin chip shows its editor through the DAW-E5 broker; one that cannot run opens Plugins with the reason.
- Sends: a send bar, the "Sends" caption or ⋯ › Sends… open the same dialog. Level is one undo step per gesture; Pre/Post, Remove and Add send are there too. Ctrl K: "Effects and sends…" (`music.editEffects`).
- Checks: typecheck ok; stripSlots 3/3; registry/mixer tests 52/52; full suite exit 0 with no failures; build ok; harness mx5c-strip-slots all pass at 1280x800 and 1366x768 (strip width and fader row unchanged); MAP regenerated.
- Follow-up: planning/queue/MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui.md.
