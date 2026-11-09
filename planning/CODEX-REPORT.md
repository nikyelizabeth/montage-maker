# PQ-7: licence-clean release demo (1.6.9), checkpoints 1-2
Agent: claude
Result: partial (demo built and reachable; in-app harness check, native playback/render and screenshots moved to 3485b-PQ-7b-demo-harness-and-playback.md)

Journey status: no creator journey stage changed. Help > What's new… > Open demo project opens an unsaved demo copy in Music Studio (Keys and Bass MIDI tracks, generated, no media files).

Commit: b2e85398 (checkpoint 1-2). Full report: planning/reports/PQ-7.md.

Tests: demoProject 3/3, commands 19/19, uiReachability 6/6, help/menuItems/menuNav pass; typecheck clean; lint:i18n OK; build OK. Full suite: one pre-existing failure, qaUi "RenderMixDialog.tsx: 6 raw controls, allowed 4" (not touched here).

Not verified: in-app harness, native playback and render of the demo (agent sessions cannot run hw.ps1 / powershell -File). Moved to 3485b.
