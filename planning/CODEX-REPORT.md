# UIREVIEW-DAW-E4a: plugin slot settings states

Agent: claude-opus
Result: done (verdict FAIL: 3 medium, 7 low, no high; fix task queued)

Journey: Music Studio songs with missing, other-version, unreadable or damaged plugin slots open and play, and each state shows a readable notice in all 7 themes at 1366x768 and 1920x1080. Nothing blocks the journey. The findings are about discoverability: panels open far from their slot, the damaged slot is not styled as a problem, and the mixer chips give no sign of a missing plugin.

Evidence: review harness planning/app/checks/uireview-daw-e4a.mjs (isolated MM_DATA, five-state chain on one track) via hw.ps1 check: `uireview-daw-e4a: 27/28 as expected`. 90 shots planning/app/shots/uireview-daw-e4a-*. Boards: none for the slot dialog; PluginsV1/MixerV1 status language used.

Follow-up: planning/queue/3540a1a-FIX-DAW-E4a-review.md (Opus; M1 panels next to the slot + scroll/focus, M2 damaged slot as warn Notice, M3 missing-plugin marker on mixer chips, cheap lows). After it, one re-review 3540a1b (review-loop cap).

Full report: planning/reports/UIREVIEW-DAW-E4a.md
