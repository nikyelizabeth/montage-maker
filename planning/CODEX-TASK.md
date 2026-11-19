## STATE (updated 2026-11-19 by claude-opus)
Last commit: (this commit) FIX-R14-cut-beat-K7-ui-review
Done: 1, 2, 3, 4, 5
Next action: none (task done; no second UIREVIEW per review-loop cap)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Output: see CODEX-LOG (commit "1.6.16 cut-beat: FIX-R14-cut-beat-K7-ui-review")
Model: opus
Agents: claude-opus
Id: FIX-R14-cut-beat-K7-ui-review
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-R14-cut-beat-K7-ui
Overlap-ok: yes (manager 12:36)
Owns: src/renderer/src/components/musicVideo/MusicVideoAssists.tsx, src/renderer/src/components/musicVideo/musicVideoAssists.css, src/renderer/src/store/musicVideo/cutToBeatRun.ts, src/shared/commands.ts (combined.cutToBeat label/description only), src/shared/menuModel.ts (only if the label change needs it), test/shortcutSnapshot.test.ts + command-map/inventory fixtures (only if the label change needs them), test/cutToBeat*.test.ts, docs/help/music-video/cut-to-beat.md + its images, planning/app/checks/r14-cut-beat-k7-ui.mjs, planning/reports/FIX-R14-cut-beat-K7-ui-review.md
Must-not-touch: the trim.cutToBeat operation semantics (src/shared/montage/cutToBeat*), other assists (Hits/Takes/Cuts behaviour), any baseline, planning/reports/fidelity/SIGNOFF.md, stable checkout/data

# Goal
Fix the two medium findings of planning/reports/UIREVIEW-R14-cut-beat-K7-ui.md (Read it first) and the cheap low ones. Review-loop cap: NO second UIREVIEW follows this task; anything left goes to the report under "Not done".

## Platform fit
Reuses: shared Button/Dialog/Select, tokens, the assists bar note (`mv-assist-note`), command registry. Registers: nothing new. Specialised: none. New shared pattern: no.

## Checkpoints
1. **Result note readable at 1366x768 (medium #1).** After Apply the note is one line in the assists bar: short wording, zero counts omitted, no jargon (e.g. "Moved 3 cuts onto the beat", "Moved 2 Â· 1 too far (At most)", "Nothing to move: every cut is already on the beat"); `white-space: nowrap` + ellipsis with the full text in `title`; it must not make the mixer summary strip overflow. Done when: harness after Apply reports the note element `scrollHeight <= clientHeight + 1` (one line) and the bar slot `scrollWidth <= clientWidth`, and the re-shot r14-cut-beat-k7-ui-review-note-mirage-1366x768.png (Read it) shows the note readable and Slip/Shuffle not wrapped by this change. Update cutToBeatRun messages + a small unit test of the wording if cheap.
2. **Button label fits (medium #2).** Assists-bar buttons keep their natural width (`flex-shrink: 0` on `.mv-assist-bar .ui-btn` or equivalent) and the flexible summary text (`.mv-assist-summary`) is the element that shrinks/truncates (ellipsis, full text in title). Done when: harness bar geometry shows every bar button `scrollWidth <= clientWidth` before and after Apply at 1366x768 Mirage 100 % AND at 150 % (MM_TEST_DPR=1.5 run), with a visible gap between the summary text, "Cut to beat" and "Hits" in both shots (Read them).
3. **Low items.** (a) Label "Cut to beatâ€¦" in menu/Ctrl K (opens a dialog, like Crossfadeâ€¦/Fit to lengthâ€¦); the bar button and dialog title may stay "Cut to beat"; update snapshot/command-map/inventory as needed. (b) Fix the stale description in commands.ts ("chosen in the dialog"). (c) Rename the "Move" field to make strength clear (e.g. label "How far" with "All the way / Halfway / A quarter of the way"); keep values. (d) Disabled button tooltip states the reason ("No beats: the song has no tempo map yet"). Done when: typecheck + the covering tests pass (commands, shortcutSnapshot, uiReachability, uxLabelsShortlabel, automation, cutToBeat).
4. **Evidence + docs.** Re-run the check (`npm run build`, then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-cut-beat-k7-ui.mjs`): all builder checks still PASS; re-shoot the dialog in Mirage, Light, HC (Read them); update docs/help/music-video/cut-to-beat.md text/labels and the help image (`npm run help:shot -- ...`). CSS changed => full `npm test` before the last commit (manager rule 2026-11-10 00:50).
5. Report planning/reports/FIX-R14-cut-beat-K7-ui-review.md with a before/after table for findings #1-#7, real test output, shots; one commit per validated checkpoint; Status: done.

## Manager decisions (already made by the reviewer)
- The bar keeps "Cut to beat" as a secondary bar button (no move to an overflow menu); fix the layout, not the placement.
- The note stays in the existing assists-bar note slot (no new toast system).
- Finding #7 (field rhythm) is accepted as-is (shared Select spacing); finding #6's unreachable disabled state needs only the tooltip reason.
- Context-menu entry stays with the cp2-5 follow-up of R14-cut-beat-K7-ui, not this task.
