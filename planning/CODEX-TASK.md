## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) UIREVIEW-R14-exchange-ui report + fix task
Done: cp1 (read all 40 shots), cp2 (report: FAIL, 2 medium), cp3 (queued planning/queue/0200a3b1a-FIX-R14-exchange-ui-review.md)
Next action: none (task done; fix task queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R14-exchange-ui
Release: 1.6.16
Lane: A
Size: small
Depends: R14-exchange-ui
Owns: planning/reports/UIREVIEW-R14-exchange-ui.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screens: Music Studio File â€º Export â€º "Save exchange packageâ€¦" dialog (choices, progress with Cancel), the result dialog after save, and the result after File â€º Import â€º "Open exchange packageâ€¦".
Targets: there is no dedicated board. Judge against docs/spec/ux-guidelines.md and consistency with the neighbouring Music export dialogs (Mix as audio file, Export MIDI result dialog) and the shared Dialog/SegmentedControl/Checkbox/ProgressBar components.
Evidence: planning/app/shots/exchange-{save,progress,saved,opened,after-undo}-<theme>-1366x768.png for mirage, studio, hardware, light, gray, pink, hc, plus mirage-150. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/exchange-ui.mjs <theme> [dpr]` (after `npm run build`) if a shot is missing. Builder report: planning/reports/R14-exchange-ui.md.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; priority tier (the commands are "advanced": File menu + Ctrl K only); unclear labels ("Stem format", "Bit depth", "MIDI files for MIDI tracks", "Save packageâ€¦"); the protected-project hint line (owner rule: no explanation paragraphs in working UI); whether the progress dialog says enough ("Writing 2 of 4: Bass"); small-window usability; keyboard/focus (first focus on WAV, Tab order, Esc while saving = cancel); every theme readable (all-themes gate).

## Checkpoints
1. Read EVERY app shot listed above yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, honest UI: no control that does nothing, tokens/typography, help text out of the way).
2. Write planning/reports/UIREVIEW-R14-exchange-ui.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high / medium / low), and the UX table.
3. If any high or medium finding: write ONE fix task `planning/queue/4001gb1a-FIX-R14-exchange-ui-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from R14-exchange-ui, Depends: UIREVIEW-R14-exchange-ui) listing every finding with its done-when (re-shoot + Read the images + compare). Review-loop cap: no second review after that fix (CURRENT-RULES). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (made by the builder in R14-exchange-ui)
- Commands are available in Music and Music Video (`studio:music+combined`, the only Music scope the registry has); tier "advanced" (File menu + Ctrl K).
- Protected projects: stems are always WAV (FLAC segment disabled with a tooltip); the package is sealed to the project's key; the suggested folder name never contains the song title.
- Result messages reuse the shared MIDI file result dialog (same OK button, same warnings list).
