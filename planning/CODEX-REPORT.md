# UIREVIEW-R14-analysis-NF6-ui: "Detect tempo" / "Key & chords" panel

Agent: claude-opus
Result: done (verdict FAIL: 0 high, 3 medium, 4 low)
Journey status: no journey stage changed (review only, no product code).

Independent review of the panel in MIDI Editor → More ▾ → Sampler. I read the 3 builder shots, ran the harness 7 more times (`npm run build` OK; hc, gray, pink, studio, hardware, mirage 150 %, mirage 1366x768; each run 15/15 passed) and read the corrected shots for every theme plus the focus shots for HC and Gray.
Medium findings:
- Low-confidence chord segments are ghost buttons that read as plain text ("N").
- "N" is a cryptic label for "no chord".
- The Key picker sits above its "Key & chords" heading, and the label style is inconsistent.
Low findings: BPM/bpm spelling, "Analyse" is a no-op on a stored result, the uncertain chip never appears in a shot, no "?" InfoTip.
I agree with the builder on the chord-row scroll (it comes from the existing container). All themes, 150 % and 1366x768 are readable with nothing clipped.
Fix task: planning/queue/4001h1b1a-FIX-R14-analysis-NF6-ui-review.md. No second review is queued (review-loop cap).
Check script: added an optional window-size argument, the Light shot is now taken only on the Mirage run, and there is one keyboard-focus shot. Review shots: planning/app/shots/music-analysis-*-{hc,gray,pink,studio,hardware,mirage-150,mirage-100-1366x768}.png.
Full report: planning/reports/UIREVIEW-R14-analysis-NF6-ui.md.
Dirty paths on entry (not mine, not committed): planning/app/checks/ux-export-versions.mjs, many planning/app/shots/*.png (fx-editors-*), and other runner/lane files present before this session.
