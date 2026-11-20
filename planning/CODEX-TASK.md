## STATE (updated 2026-11-20 by claude-opus)
Last commit: 92f56b66e FIX-renderPictureStream-overlay-range re-promoted after completion (Claude)
Done: re-promotion check (review 7e12745c1 + fix a0292c56f/8b38b3d86 on HEAD; H1/M2 confirmed in source)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none (entry tree had unrelated dirty planning/app/shots, docs/HEALTH.md, journeys results; not committed)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-stems-midi
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-stems-midi
Owns: planning/reports/UIREVIEW-R12b-stems-midi.md, planning/reports/fidelity (review images only), planning/app/checks/r12b-stems-midi.mjs (extra review shots only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, stable checkout/data

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music "Mix as audio file" window, Advanced view, Audio group: the new **Also save as (up to 3)** checkbox row under Format (extra formats of the same mix or stems), the shared MP3 quality / dither controls it can reveal, the stems file count (counts every format), and the footer summary ("WAV 24-bit + FLAC 16-bit + MP3 192 kb/s Â· whole song").
Target: there is no board for this dialog's Advanced groups. Judge against docs/spec/ux-guidelines.md, the other groups of the same dialog, and the export-window family (Normal/Advanced switch, header "?", pinned footer).
Evidence: planning/app/shots/r12b-stems-midi-also-<theme>-1366x768.png (mirage, studio, hardware, light, gray, pink, hc) and r12b-stems-midi-stems-mirage-1366x768.png; report planning/reports/R12b-stems-midi.md. If a needed shot is missing (e.g. 1440x900, 150% scale, MP3 disabled at 96 kHz, keyboard focus on a checkbox), extend `planning/app/checks/r12b-stems-midi.mjs` and run it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-stems-midi.mjs` after `npm run build`.

UX check (owner philosophy 2026-11-08): beyond looks, judge in a second table: discoverability of "Also save as"; label clarity; priority tier (it sits in Advanced only: Normal goals never produce several formats, so extra formats read as Custom in Normal â€” is that clear?); clutter of 7 inline checkboxes vs a compact control; greyed boxes at the cap of 3 (is the reason understandable?); small-window (1366x768) wrapping; keyboard/focus order; all 7 themes readable (checked/disabled states, focus rings).

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, estimate chip, honest UI: no control that does nothing, tokens/typography, all-themes gate).
2. Write planning/reports/UIREVIEW-R12b-stems-midi.md: verdict PASS or FAIL, a difference table (element | expected | app | difference | severity high/medium/low) and the UX table.
3. If any high or medium finding: write ONE fix task `planning/queue/3711e1a-FIX-R12b-stems-midi-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/RenderMixDialog.tsx, src/renderer/src/styles.css (render-mix-* rules only), src/shared/exportGoals.ts (mix choice helpers only), docs/help/music/export-wav.md, docs/help/music/images/export-*.png, planning/app/checks/r12b-stems-midi.mjs, planning/reports/FIX-R12b-stems-midi-review.md; Depends: UIREVIEW-R12b-stems-midi) listing every finding, the done-when (re-shoot + Read the images + compare), and note that per the review-loop cap no second UIREVIEW follows unless a blocking/major defect remains. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the builder, R12b-stems-midi)
- Extra formats are a checkbox row in Advanced > Audio, max 3 (`MAX_RENDER_VARIANTS`), listed in the Format list's order without the main format.
- Dither box and MP3 quality are shared by every format (no per-format controls).
- MP3 is greyed (label "(48 kHz or lower)") above 48 kHz; choosing such a rate drops an already-ticked MP3.
- Extra mix files sit next to the save-dialog file, never overwrite silently (refused with a message); stems overwrite like before (unchanged D17b behaviour).
