# FIX-R14-analysis-NF6-ui-review

Agent: claude
Result: done

Touched: `MusicAnalysisPanel.tsx`, `test/musicAnalysisPanel.test.tsx`, help page + 2 shots, offline help regenerated, harness check regexes (BPM). No command, baseline or container changes.

## Findings table
| # | finding | before | after | status |
|---|---|---|---|---|
| 1 | low-confidence chords ghost | plain-text look | normal Button, label ends " ?", tooltip "…, uncertain, confidence NN %"; picked-segment chip keeps "uncertain NN %" | fixed |
| 2 | "N" label | "N" | "No chord" (button, select option); tooltip "No chord, 2.00 s to 3.00 s, uncertain, confidence 0 %" | fixed |
| 3 | grouping | "Detect tempo:" inline, "Key & chords:" below key picker | `ui-label` headings: "Detect tempo" + "Tempo" value label; "Key & chords" heading above key picker, chord row, chord picker (one group) | fixed |
| 4 | unit spelling | bpm vs BPM | "BPM" everywhere (sample row / `bpmLabel` already "BPM") incl. error text, field label, help, harness regexes | fixed |
| 5 | Analyse no-op | enabled | disabled while a result is shown, tooltip "Already analysed — Reset to detected undoes your changes"; Ctrl K command unchanged; label stays "Analyse" | fixed |
| 6 | InfoTip | none | "i" InfoTip beside panel heading "Tempo, key and chords" naming the help page | fixed |
| 7 | uncertain chip evidence | none | Shot now shows "No chord ?" (uncertain) button; the "uncertain NN %" chip itself is asserted in the unit test; no extra noisy-file harness step (would need a second fixture; not cheap) | partly, reason given |

## Evidence
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/musicAnalysisPanel.test.tsx`: tests 6, pass 6, fail 0.
- `npm run help:offline:gen`: wrote 139 pages. Help shots copied (detect-tempo-key-chords*.png).
- `npm run build` ok. Harness `claude-music-analysis-panel.mjs`: mirage 15/15, hc 15/15, mirage 1.5 15/15 (light shot taken in the mirage run). I read the mirage 100 % and 150 % detected shots: headings grouped, "No chord ?" is a normal button, BPM spelled consistently; hc/light shots not individually opened.
- Full `npm test`: tests 6063, pass 6053, fail 0, cancelled 0 (10 skipped).

Not done: nothing in scope. No follow-up queued (review-loop cap).
