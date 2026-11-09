## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-CARRY-5 report FAIL + fix task 34541a
Done: CP1 images read, CP2 report, CP3 fix task queued
Next action: none (task done; 34541a fix task queued)
Failing: none (review only, no commands needed)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-CARRY-5
Release: 1.6.9
Lane: A
Size: small
Depends: DAW-CARRY-5
Owns: planning/reports/UIREVIEW-DAW-CARRY-5.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screens: the Music mixer in its own window, the Piano roll in its own window, and the docked places that say "shown in a separate window" with Dock back (Music Studio, 1366x768).
Targets: there is no board for pop-out windows; judge against planning/designs/concept/MixerV2.png (mixer strips) and the docked piano roll / MainV3.png lower panel, plus docs/spec/ux-guidelines.md.
Evidence: planning/app/shots/carry5-music-mixer-popout.png, carry5-editor-mixer-detached-1366.png, carry5-piano-popout.png, carry5-editor-piano-detached-1366.png and planning/reports/DAW-CARRY-5.md. If a needed shot is missing (Light / High contrast themes, 125-150 % scale), take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/carry5-music-popout.mjs` / `carry5-piano-popout.mjs` (adapt a copy for the theme).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels/icons/tooltips (e.g. the pop-out header "Untitled" + "Dock back"); actions not in the command registry or missing shortcut/menu/Ctrl K access (Window â€º Music mixer / Piano roll in its own window); next step not obvious; clutter vs wasted space (pop-out mixer leaves space right of the strips); small-window usability; keyboard/focus. Hidden editor-only controls (record arm, recorder/metronome/tuner, freeze/bounce, sampler) are a recorded builder decision (they need editor-only audio IPC), not a failure, unless the window gives no hint where they are.
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row; honest UI: no control that does nothing; tokens/typography; taskbar-safe windows).
2. Write planning/reports/UIREVIEW-DAW-CARRY-5.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high/medium/low). List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/34541a-FIX-UX-DAW-CARRY-5-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: the DAW-CARRY-5 UI files: src/renderer/src/ViewApp.tsx, src/renderer/src/components/music/{Mixer,PianoRoll,LowerPanel,MusicWorkspace}.tsx, src/renderer/src/components/PopOut.tsx, src/renderer/src/styles.css, docs/help/music/*, planning/app/checks/carry5*.mjs; Depends: UIREVIEW-DAW-CARRY-5) listing every difference with the region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `34541b-UIREVIEW-DAW-CARRY-5-review2` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).
