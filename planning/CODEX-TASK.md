## STATE (updated 2026-11-19 by claude-opus)
Last commit: (this commit) FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml: watermark Size/Opacity percent sliders, burn-in layout, Choose aria-label, tempo lock reason
Done: 1, 2, 3, 4, 5, 6, 7
Next action: none — task done (review-loop cap, no further UIREVIEW).
Failing: none (fix1616-watermark-preview preview step flaky under 100 % CPU, passed on rerun; see report)
Files in progress (uncommitted): none of this task's (pre-existing dirty planning paths left alone)

# Task

Status: done
Output: see `git log -1` (FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml commit)
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-FIX-REVIEW-1.6.16-ml
Overlap-ok: yes (manager 15:10)
Owns: src/renderer/src/components/ExportSetup.tsx (burn-in section only), src/renderer/src/components/music/MusicAnalysisPanel.tsx, docs/help, planning/reports/
Must-not-touch: src/main, src/shared (except reading), native/, export pipeline/filtergraph, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; the test files covering ExportSetup burn-in and MusicAnalysisPanel (Grep test/ for "export-burn-in" and "music-halve"); full npm test before the last commit (CSS/token rule)

# Goal
Fix the differences found by planning/reports/UIREVIEW-FIX-REVIEW-1.6.16-ml.md. Review cap: NO further UIREVIEW after this task; remaining differences go to queue-hold.

## Platform fit
Reuses: shared `Slider` (src/renderer/src/ui/Fields.tsx, with `format`) or `TextField`, `Button`. Registers: nothing new. Specialised: none. New shared pattern: no.

## Checkpoints
1. **(medium) Watermark Size / Opacity** (ExportSetup.tsx burn-in, ~lines 1035-1056): replace the raw `<input type="number">` with the shared Slider (or shared field) showing percent: Size "12 %" (5â€“100 %), Opacity "35 %" (0â€“100 %, step 5). The stored values stay 0â€“1 fractions (no project/export format change). Clearing or invalid input never stores 0 opacity silently: keep the last valid value; values clamp to range. Done when: a unit/component test shows Opacity cannot be set to 0 by an empty/invalid entry and values clamp; re-shoot `planning/app/checks/fix1616-watermark-preview.mjs` (adjust selectors if needed) and Read the shot: Size/Opacity read as percent with the shared control look.
2. **(low) Clip / file name + Scene name** checkboxes: normal gap between the two (shared spacing tokens). Done when the re-shot picker shot shows a visible gap.
3. **(low) Review copy label column**: "Free text" / "Info position" do not wrap at 1366x768 and field left edges line up (same label width for the section's rows). Done when the re-shot picker shot shows one-line labels and aligned fields.
4. **(low) Chooseâ€¦ accessible name**: `aria-label="Choose watermark image"` (visible text stays "Chooseâ€¦"). Done when a test or harness query finds the button by that name.
5. **(low) Tempo lock reason reachable without hover** (MusicAnalysisPanel.tsx ~lines 151-163): while `tempoLock` is set, show one short muted line or a "?"/InfoTip next to the disabled Halve/Double/Set tempo (no long hint lines in the working UI: owner rule 2026-11-08 02:29 â€” prefer the small info tip) and link the disabled buttons to it with `aria-describedby`; the tempo confidence chip reads "from beats" (or the existing "corrected" chip) instead of the detection %. The Tempo (BPM) field is disabled with the same reason while locked. Done when: a component test shows the field disabled and aria-describedby pointing at the reason while beats are hand-edited, and enabled after Reset; re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview1616-tempo-lock.mjs <mirage|light|hc> 1366x768` (update its Enter-in-field step, since the field is now disabled) and Read all three shots.
6. Help: update docs/help/video/review-copy-burn-in.md (Size / Opacity in percent) and docs/help/music/detect-tempo-key-chords.md (tempo controls and field locked after hand-edited beats, where the reason is shown). Done when both pages match the UI.
7. Report planning/reports/FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml.md with a difference table (element | before | after | fixed) and the shot paths; commit (`git add -f` planning files). Status: done.

Commit rule: one commit per validated checkpoint group, subject ends with `(<Agent>)`; typecheck + relevant tests before each; full npm test before the last.

## Manager decisions (already made by UIREVIEW-FIX-REVIEW-1.6.16-ml)
- Watermark Size/Opacity stay 0â€“1 fractions in the project/export request; only the display/edit control changes to percent.
- An empty or invalid Opacity entry keeps the previous value (never silently invisible).
- The tempo lock reason is shown via the small info tip / aria-describedby, not a permanent long hint line.
- Pre-existing 1366x768 Sampler More popover clipping and the "Detect tempo"/"Tempo" double label are out of scope (held 1366x768 polish).
- No further UI review after this task (review-loop cap).
