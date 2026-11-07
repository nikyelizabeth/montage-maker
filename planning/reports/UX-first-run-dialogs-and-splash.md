# UX-first-run-dialogs-and-splash: Claude report (lane A)
Agent: Claude
Result: done

- cp1-cp5 done in earlier commits (shared Dialog, migrated dialogs, splash window 78c1b155, 12 dialog screenshots Mirage + Light).
- Final session: fixed the hang in `planning/app/checks/ux-splash-shot.mjs` (per-step timeouts on websocket open and screenshot, hard 120 s overall limit that kills electron, Page.enable/bringToFront before capture).
- Evidence (verbatim from hw.ps1 check): splash target (data: URL) seen at 544 ms and 501 ms after process start in two real (non-test-hooks) runs; first editor target at 8573 ms (run 1). Run 2 reported editorTargetMs 501 (a file: target appeared at once, likely the hidden editor window created at start); not treated as a paint time.
- Not obtained: `splash.png`. `Page.captureScreenshot` on the splash target times out (8 s) in both attempts (the script-free frameless window does not answer CDP capture). Splash visual is therefore unproven by screenshot; the start-up timing is the evidence. Follow-up if wanted: capture via OS-level window capture.
- Note: src/renderer/src/styles.css has CRLF churn from d0e4a924; left as is.
