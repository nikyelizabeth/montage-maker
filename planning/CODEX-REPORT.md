# UIREVIEW-FIX-REVIEW-1.6.16-ml
Journey status: no stage regressed; review only (no product code changed).
Agent: claude-opus
Result: done
Verdict: FAIL (0 high, 1 medium, 7 low)

Full report: planning/reports/UIREVIEW-FIX-REVIEW-1.6.16-ml.md

- Watermark picker (Choose…/Clear, no typed path) and watermark in the Preview match the help page.
- Medium: watermark Size / Opacity are raw 0–1 number inputs with no units (not the shared Slider); clearing Opacity stores 0 (invisible watermark).
- Tempo lock: `hw.ps1 check planning/app/checks/uireview1616-tempo-lock.mjs <theme> 1366x768` 4/4 passed in Mirage, Light, High contrast; `test/fitToLengthBound.test.ts` 6/6 (M2 outdated Analyse, M3 lock).
- Follow-up: planning/queue/0200z1m1a-FIX-REVIEW-1.6.16-ml-uireview.md (medium + lows; no further review, cap).
- Entry tree had pre-existing dirty planning paths (shots, checks, CODEX-TASK, ALERT deletion); not committed by this task except the files below.
