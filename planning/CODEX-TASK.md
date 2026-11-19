# Task

Status: done
Model: opus
Agents: claude,cursor,claude-opus
Id: FIX-R14-analysis-NF6-ui-review
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-R14-analysis-NF6-ui
Overlap-ok: yes (manager 18:40: 1.6.16)
Owns: src/renderer/src/components/music/MusicAnalysisPanel.tsx, src/renderer/src/store/musicAnalysis.ts, docs/help/music/detect-tempo-key-chords.md (+ its images), planning/app/checks/claude-music-analysis-panel.mjs, test/musicAnalysisPanel.test.tsx, planning/reports/FIX-R14-analysis-NF6-ui-review.md
Must-not-touch: native/, src/main/, src/shared/commands.ts (no command changes), any baseline, planning/reports/fidelity/SIGNOFF.md, the More â–¾ popover container (its height/position/horizontal scroll are pre-existing and out of scope), stable checkout/data

# Goal
Fix the medium findings of planning/reports/UIREVIEW-R14-analysis-NF6-ui.md in the "Detect tempo" / "Key & chords" panel (MIDI Editor â†’ More â–¾ â†’ Sampler â†’ picked sample), plus the cheap low ones. Shared components and tokens only; no new CSS colours; no explanation paragraphs.

## Findings to fix
1. (medium) Low-confidence chord segments use `kind="ghost"` and look like plain text ("N"). Use the normal Button for every segment; show low confidence with the same muted signal as tempo/key (e.g. neutral Badge "?" / dimmed text inside the button via existing tokens) and keep "uncertain NN %" in the tooltip and in the picked-segment chip.
2. (medium) "N" label: show "No chord" (or "â€“" with aria-label "No chord"); tooltip says "No chord, 6.00 s to 8.00 s, confidence NN %".
3. (medium) Grouping: put the "Key & chords" heading ABOVE the Key picker (key picker + chord row + chord picker in one group); turn "Detect tempo:" into a section heading above the tempo row (value label "Tempo"), same label style as the other field labels (no trailing colon, shared label class). Keep the neutral names from PATENT-CHECKLIST E.
4. (low) Unit spelling: panel and sample row both use "bpm" (or both "BPM") â€” pick the one the rest of Music Studio uses and say which in the report.
5. (low) "Analyse" while a stored result is shown: keep the label (manager decision) but disable it with tooltip "Already analysed â€” Reset to detected undoes your changes" or keep enabled with that tooltip; no visible no-op.
6. (low) Add a "?" InfoTip on the panel heading linking docs/help/music/detect-tempo-key-chords.md (shared InfoTip).
7. (low) Evidence: add one harness step that shows the "uncertain NN %" chip (e.g. a short noisy segment or a quiet extra file) if cheap; otherwise state why in the report.

## Checkpoints
1. Code fixes #1â€“#5 in MusicAnalysisPanel.tsx; update test/musicAnalysisPanel.test.tsx (labels "No chord", heading order, chips). Done when: `npm run typecheck` clean and `node --import ./test/ts-hooks.mjs --test test/musicAnalysisPanel.test.tsx` passes (quote output).
2. #6 InfoTip + help page wording/shots updated to the new labels. Done when: offline help regenerated (`npm run help:offline:gen`) and the page shows the new shots.
3. Re-shoot: `npm run build`, then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs` for mirage, light (taken in the mirage run), hc, and `mirage 1.5`. Done when: all runs pass AND you Read the new shots and compare them against the review's difference table (table in the report: finding | before | after | fixed/not-with-reason).
4. Full `npm test` + `npm run build` before the last commit; report, STATE, log; Status done.

Review-loop cap: no second UIREVIEW follows this fix unless a blocking/major defect remains (then queue it in queue-hold per the cap).

## Manager decisions (already made)
- Neutral names stay: "Detect tempo", "Key & chords" (PATENT-CHECKLIST E).
- Button label stays "Analyse" (R14-analysis-NF6-ui decision); only its enabled state/tooltip may change.
- Chord row needing scroll inside More â–¾ is accepted (existing container limit, reviewer agreed).
- Popover covering the menu row's left part and the sampler zone table's horizontal overflow are pre-existing container issues: out of scope here.
