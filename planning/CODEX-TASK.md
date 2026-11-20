## STATE (updated 2026-11-20 by claude-opus)
Last commit: 3410525ea UIREVIEW ME4 oversample dynamics: verdict FAIL, fix task 3713b11a queued (claude-opus)
Done: 1, 2, 3 (FAIL, fix 3713b11a queued and since done), re-promotion note
Next action: none; task done (manager writes SIGNOFF)
Failing: none
Files in progress (uncommitted): none of this task's (entry tree had unrelated dirty planning/app shots/checks, docs/HEALTH.md, docs/journeys results; not committed)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-ME4-oversample-dynamics
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-ME4-oversample-dynamics
Owns: planning/reports/UIREVIEW-R12b-ME4-oversample-dynamics.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline
Patent: none known

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music > Mixer > "Effects on <track>" dialog: the Compressor and Limiter editors, which gained an **Oversampling** 1x / 2x / 4x / 8x segmented choice (same control as the Saturation's) after Stereo mode / Peak mode.
Targets: there is no dedicated board. Judge consistency with the existing insert editors (Saturation's Oversampling, the de-esser / multiband editors, planning/designs/concept boards for the mixer FX dialog if present) and docs/spec/ux-guidelines.md.
Evidence: planning/app/shots/me4-os-compressor-{mirage,light}-1366x768.png and me4-os-limiter-{mirage,light}-1366x768.png. Check script: planning/app/checks/me4-oversample-dynamics.mjs. To shoot more themes or 1440x900, run it via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/me4-oversample-dynamics.mjs <size>` and extend THEMES in a copy if needed (all-themes rule).
Builder notes (planning/reports/R12b-ME4-oversample-dynamics.md):
- There is no separate Advanced tier in the insert editor; the choice sits in the generic parameter grid.
- On the compressor (11 controls) it sits below the fold at 1366x768 and is reached by scrolling inside the dialog.

UX check (owner philosophy 2026-11-08): duplicate controls; look-alike controls with different behaviour; priority tier (is a 1x default latency/CPU choice placed sensibly next to Stereo mode / Peak mode?); unclear labels or missing tooltip (does the user learn that 2xâ€“8x adds latency and CPU without reading the help?); 1366x768 usability (scroll); keyboard/focus on the segmented control; all 7 themes readable.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (help text stays out of the way: no explanation paragraphs in the editor; tooltips/"?" instead).
2. Write planning/reports/UIREVIEW-R12b-ME4-oversample-dynamics.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high / medium / low), plus the UX table.
3. If any high or medium finding: write ONE fix task `planning/queue/3713b11a-FIX-R12b-ME4-oversample-dynamics-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns: src/shared/audioInserts.ts (labels/tooltips only), src/renderer/src/components/music/fx/*, docs/help/music/effects.md, Depends: UIREVIEW-R12b-ME4-oversample-dynamics). List every finding with its done-when (re-shoot + Read the image). Review-loop cap: no second UIREVIEW; minor polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).
