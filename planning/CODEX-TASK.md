## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) FIX-R14-beats-overlay-import-review cp1-8
Done: 1, 2, 3, 4, 5, 6, 7, 8
Next action: none - task done; review queued as planning/queue/0200a1b1b-UIREVIEW-FIX-R14-beats-overlay-import.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-R14-beats-overlay-import-review
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-R14-beats-overlay-import
Owns: src/renderer/src/components/music/BeatOverlay.tsx, src/renderer/src/styles.css (beat-* rules only), test/, planning/app/checks/claude-music-analysis-panel.mjs, planning/reports/FIX-R14-beats-overlay-import-review.md
Must-not-touch: src/shared/music/* (edit logic is verified), src/main/, native/, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the differences found in planning/reports/UIREVIEW-R14-beats-overlay-import.md (read its two tables first) for the beat / bar / onset strip in Music Studio > piano roll More > Sampler > Sample library > picked sample. A new UI review follows this fix (review-loop cap: this is the only fix round; anything left goes to queue-hold).

## Platform fit
Reuses: shared Button / Select / Badge, tokens (--muted, --accent, --accent-2, --border, --surface-arrange). Registers: nothing new (library.beatsUndo stays). Specialised: the strip itself. Tests: test/musicAnalysisPanel.test.tsx. New shared pattern: no.

## Checkpoints
1. HIGH â€” mouse selection. A real pointerdown + click on an unselected beat must leave it selected (today pointerdown selects, then onClick toggles it off; same after a drag). Fix in BeatOverlay.tsx (e.g. onClick only toggles when the pointerdown did not just select it, or select only in one handler). Done when: a new unit test in test/musicAnalysisPanel.test.tsx dispatches pointerdown, pointerup, click on `beat-a1-1` and asserts `beat-bar-start-a1` is enabled; a second click deselects; a drag (pointerdown, pointermove, pointerup, click) leaves the moved beat selected. Existing panel tests still pass.
2. Stale selection: clear the selection whenever the beat list changes (Halve/Double/Undo/Reset/edit that changes the list), so Set bar start here / Delete beat never act on a beat the user did not pick. Done when: unit test â€” select a beat, undo, both buttons disabled.
3. Strip fits the popover: no horizontal overflow caused by the strip/waveform (strip width follows its container, min-width 0), and the whole 48 px strip incl. onset ticks is visible in the harness shot. Done when: the check scrolls the overlay so `beat-strip-<id>` bottom is inside the popover's visible area and asserts it (`getBoundingClientRect` of strip vs `piano-more-body`), and the shot shows the full strip.
4. Density: on long files, beats must stay usable. Minimum: a strip zoom (shared control, e.g. Select "Zoom" Fit / 2x / 4x / 8x with horizontal scroll inside the strip only) or hide beat buttons below ~6 px spacing (draw lines, click selects the nearest beat). Pick the safest that keeps every beat reachable; record the decision. Done when: unit test with 360 beats over 1000 px shows the chosen behaviour (no overlapping buttons at the default zoom, every beat reachable).
5. Low items (do if cheap, otherwise list as not done): onset ticks visibly different from beats (e.g. dotted or --border colour, not only height); focus ring not clipped at the strip top (inset outline or padding-top); label "Set bar start here" -> "Make bar start"; Undo beat edit title says it undoes strip edits only.
6. All themes + scales: the check takes the theme as an argument (`process.argv[2]`, falls back to MM_CHECK_THEME / mirage) because unattended sessions cannot set env vars in front of hw.ps1. Run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs <theme>` for mirage, light, hc, gray, studio, hardware, pink; one 150 % shot. Read every music-beat-overlay-<theme>.png yourself and write the difference table (element | expected | app | fixed / not fixed + reason) in planning/reports/FIX-R14-beats-overlay-import-review.md.
7. npm run typecheck, the touched test files, then full `npm test` (CSS change) before the last commit. Update help image docs/help/music/images/detect-tempo-key-chords-beats.png only through `npm run help:shot` if the strip looks different (add docs/help/music/images to Owns in the report as a deviation if needed).
8. Queue the follow-up review file `planning/queue/0200a1b1b-UIREVIEW-FIX-R14-beats-overlay-import.md` (template planning/templates/UIREVIEW-TEMPLATE.md, Model opus, Depends FIX-R14-beats-overlay-import-review), set Status: done, report + CODEX-LOG line. Commit subjects end with (Claude).

## Manager decisions
- (reviewer) The high finding was found by code reading (React re-render between pointerdown and click); the unit test in cp1 is the proof, not only the harness (harness uses `el.click()`).
- (reviewer) Owns includes the existing check file so the theme can be passed as an argument and the strip visibility asserted.
- Beat editing stays Advanced, inside Sample library; do not move the overlay to another screen in this task.
