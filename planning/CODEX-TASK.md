## STATE (updated 2026-11-11T21:10 by claude-opus)
Last commit: (this commit) UIREVIEW-FIX-UX-jpeg2000-master-export-review report
Done: 1, 2, 3, 4
Next action: none (task done; polish held in planning/queue-hold/3514mb1c-POLISH-jpeg2000-master-export.md; manager writes SIGNOFF)
Failing: none (review only, no code run)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UX-jpeg2000-master-export-review
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UX-jpeg2000-master-export-review
Owns: planning/reports/UIREVIEW-FIX-UX-jpeg2000-master-export-review.md, planning/reports/fidelity (review images only), planning/queue-hold (one visual-polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, planning/queue (review-loop cap: no new fix task)

# Goal
UI reviewer (owner 2026-11-08 17:30 PT), second and last review of Video studio â€º Export video â€º Advanced â€º "JPEG 2000 master" after the fix round 3514mb1a. You did NOT build this; review strictly and independently.
Reference: no board has this option. Use the existing Advanced view `planning/app/shots/ux-export-video-advanced-mirage-1366x768.png`, boards `planning/designs/concept/ExportV1.png` / `ExportV2.png` (compact labelled-field grid), docs/spec/ux-guidelines.md, and the first review `planning/reports/UIREVIEW-FEATURE-jpeg2000-master-export.md` (its 9 rows).
Evidence (all under planning/app/shots/, both 1366x768 and 1440x900):
- options per theme: `j2k-master-<mirage|studio|hardware|light|gray|pink|hc>-<size>.png`
- cinema colour (locked selects + reason): `j2k-master-xyz-<size>.png`, `j2k-master-xyz-light-<size>.png`, `j2k-master-xyz-hc-<size>.png`
- estimate after "Visually lossless": `j2k-master-estimate-vl-<size>.png`
- keyboard focus: `j2k-focus-quality-<mirage|hc>-<size>.png`, `j2k-focus-select-â€¦`, `j2k-focus-export-â€¦`
- Audio section PCM line: `j2k-audio-pcm-sequence-<size>.png`, `j2k-audio-pcm-mxf-<size>.png`
- Done dialog: `j2k-result-sequence-<size>.png`, `j2k-result-mxf-<size>.png`; notification centre `j2k-result-notifications-<size>.png`
If a shot is missing or stale, re-take it: `npm run build`, then `node planning/app/checks/j2k-master-export.mjs <size>` and `node planning/app/checks/j2k-result.mjs <size>`.

UX check (owner philosophy 2026-11-08): duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/tooltips; next step obvious; 1366x768 usability; keyboard/focus; every theme readable; honest UI (estimate follows the options; result names what was made).

## Checkpoints
1. Read the reference shot and EVERY evidence shot yourself (Read the images). Check the standing rules in planning/CURRENT-RULES.md that apply (menu row, AI button, estimate chip, never "DCP"/"DCI-compliant", all themes).
2. Write planning/reports/UIREVIEW-FIX-UX-jpeg2000-master-export-review.md: verdict PASS or FAIL, a table element | reference | app | difference | severity, one row per first-review item (#1â€“#9) saying fixed / not fixed, plus any new difference.
3. Review-loop cap (manager 2026-11-10 04:20): this is the last review. Do NOT queue another fix task in planning/queue. Any remaining medium/low difference goes into ONE file `planning/queue-hold/3514mb1c-POLISH-jpeg2000-master-export.md` (visual polish v5) with full headers. A HIGH difference: name it in the report and in CODEX-LOG as "needs manager".
4. Set Status: done, CODEX-LOG line, commit the report (git add -f). The manager writes the SIGNOFF line.
Never change product code in this task.

## Manager decisions (already made by the builder of 3514mb1a)
- Labels "Quality" and "Save as" (segmented: Lossless / Visually lossless; Image sequence / MXF file); controls share one grid column (`.j2k-options`, CSS subgrid); label column = longest label.
- Locked selects: design-system disabled state (`--state-disabled-opacity` 0.4, cursor not-allowed, `disabled` + aria-disabled).
- Reason line: one sentence from `j2kProblem` ("Cinema colour (Xâ€²Yâ€²Zâ€²) always uses 12-bit .j2c files (a .jp2 header would label it RGB).").
- Estimate: the 12-bit lossless prior scaled by `j2kSizeRatio` (visually lossless 0.58Ã— measured in cp3; bit depth linear; Xâ€²Yâ€²Zâ€² = 12-bit).
- Done dialog: a line names the `_j2k` folder (and its WAV) or the `.mxf` file because the path is cut short; a sequence folder's Play button becomes "Open folder" and Play in player / Open in Split / Trim are hidden. MXF keeps the normal buttons.
- Notification-centre cards still show the job title ("Montage video") for every format: general behaviour, not J2K-scoped; recorded as a follow-up in the 3514mb1a report, not a finding against this screen.

## Platform fit
- Reuses: SegmentedControl, `.field`, design-system disabled token, RenderDialog result list.
- Registers: nothing new.
- Specialised: J2K option grid in the Advanced view; J2K result line.
- Tests: review only.
- New shared pattern?: no.
