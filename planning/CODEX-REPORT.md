# CODEX-REPORT: FEATURE-acoustic-space-designer-ui

Agent: claude-opus
Result: done
Journey status: "make my mix sound like a real room" now complete in the app (measure → shape → Save space → any convolution reverb plays it, one undo step); no passing stage regressed. Real-room hardware: unverified (harness uses the null device with a 10 ms simulated cable).

Full report: planning/reports/FEATURE-acoustic-space-designer-ui.md

- cp1: `setSpaces` music op + `saveSpaceCommand` (source + preset + reverb = one "Save space" step; undo restores exactly; plain spaces/<sha>.wav still converts on protection).
- cp2: Saved space picker in the convolution reverb IR panel; missing IR keeps the existing fallback message.
- cp3: "Measure a room" wizard (Level check / Sweep / Result with live preview / Save) + `music.measureRoom` in Ctrl K (held from the automation API).
- cp4: help page acoustic-space-designer.md (4 shots), COVERAGE + inventory rows, harness space-designer.mjs pass at 1366x768 and 1440x900, 7 themes.
- cp5: typecheck clean; full suite 5307: 5296 pass / 3 fail / 8 skip (untagged foreign check file polish-b6-help.mjs; two load-timing tests that pass alone); test:native 127: 125 pass / 0 fail / 2 skip; build ok; MAP regenerated locally, left to the runner (not committed). UIREVIEW queued: planning/queue/3705c1-UIREVIEW-FEATURE-acoustic-space-designer-ui.md.
- Not done: imported-IR editing, stereo spaces, remove/rename a space in the UI, real-room hardware run.
