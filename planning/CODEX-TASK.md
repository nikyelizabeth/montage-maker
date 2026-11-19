## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) UIREVIEW-R14-analysis-NF6-ui report + fix task
Done: cp1, cp2, cp3
Next action: none; fix task planning/queue/4001h1b1a-FIX-R14-analysis-NF6-ui-review.md queued
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R14-analysis-NF6-ui
Release: 1.6.16
Lane: A
Size: small
Depends: R14-analysis-NF6-ui
Owns: planning/reports/UIREVIEW-R14-analysis-NF6-ui.md, planning/reports/fidelity (review images only), planning/app/checks/claude-music-analysis-panel.mjs (extra review shots only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, stable checkout/data

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: MIDI Editor -> More â–¾ -> Sampler, picked sample in the Sample library: the new "Detect tempo" / "Key & chords" panel (`MusicAnalysisPanel.tsx`): Analyse button, bpm + key + first 16 chords with confidence chips, muted "uncertain NN %" chip, "corrected" chip, Halve / Double / typed bpm + Set tempo, key picker incl. "No key", chord edit over a picked segment, Reset to detected; and the sample row "120 BPM Key: C major".
Target: no board for this panel. Judge against docs/spec/ux-guidelines.md, the neighbouring "Find loop" section in the same popover, and the "help text stays out of the way" rule.
Evidence: planning/app/shots/music-analysis-detected-mirage.png, music-analysis-corrected-mirage.png, music-analysis-corrected-light.png; report planning/reports/R14-analysis-NF6-ui.md. The builder did NOT shoot HC, Gray, Pink, Studio, Hardware or 150 % scale: extend `planning/app/checks/claude-music-analysis-panel.mjs` for those (all-themes gate) and run it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs` after `npm run build`.

UX check (owner philosophy 2026-11-08): in a second table judge discoverability (panel inside More â–¾ > Sampler; Ctrl K "Detect tempo and Key & chords"), label clarity (neutral names per PATENT-CHECKLIST section E), priority tier, the chord row needing scroll inside the More â–¾ popover (builder accepted it as an existing-container limit: agree or not), look-alike chord buttons (ghost = low confidence) vs real buttons, small-window (1366x768) fit, keyboard/focus order, every theme readable (chips, picked chord, disabled states, focus rings).

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, honest UI: no control that does nothing, tokens/typography, all-themes gate, no explanation paragraphs).
2. Write planning/reports/UIREVIEW-R14-analysis-NF6-ui.md: verdict PASS or FAIL, a difference table (element | expected | app | difference | severity high/medium/low) and the UX table.
3. If any high or medium finding: write ONE fix task `planning/queue/4001h1b1a-FIX-R14-analysis-NF6-ui-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/MusicAnalysisPanel.tsx (and its store src/renderer/src/store/musicAnalysis.ts), docs/help/music/detect-tempo-key-chords.md + its images, planning/app/checks/claude-music-analysis-panel.mjs, test/musicAnalysisPanel.test.tsx, planning/reports/FIX-R14-analysis-NF6-ui-review.md; Depends: UIREVIEW-R14-analysis-NF6-ui) listing every finding, the done-when (re-shoot + Read the images + compare), and note that per the review-loop cap no second UIREVIEW follows unless a blocking/major defect remains. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the builder, R14-analysis-NF6-ui)
- Command id `library.analyseMusic` (library prefix; `music.*` has a strict allow-list), not exposed to automation.
- Button always "Analyse": a stored result returns without re-detection.
- Low confidence = below 0.5, shown as a muted "uncertain" Badge; no paragraph.
- Panel lives in the existing More â–¾ > Sampler popover beside "Find loop" (no new container).
- Analysis on request only, in the music worker.
