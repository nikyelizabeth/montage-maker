## STATE (updated 2026-11-12T19:30 by claude-opus)
Last commit: (this commit) FIX-DAW-E9-review
Done: 1, 2, 3, 4, 5, 6, 7
Next action: none — task done; 35801b-UIREVIEW-DAW-E9-fix queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-E9-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E9
Owns: src/renderer/src/components/music/ClipStretchControls.tsx, src/renderer/src/components/music/MusicInspector.tsx, src/renderer/src/store/clipStretch.ts, docs/help/music/time-stretch.md, docs/help/music/images/clip-stretch.png, planning/app/checks/daw-e9-stretch.mjs, planning/app/shots/daw-e9-*, planning/reports/FIX-DAW-E9-review.md, planning/queue/35801b-UIREVIEW-DAW-E9-fix.md
Must-not-touch: native/, src/shared/music/stretchDsp.ts (DSP), src/main/ (render path), any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the medium findings of planning/reports/UIREVIEW-DAW-E9.md (read its table first) in the Music Studio â€º Clip tab â€º Stretch & pitch controls. Behaviour (render, undo, cache) stays exactly as is.

## Platform fit
Reuses: shared `Button`, `TextField`, `Select` (src/renderer/src/ui), existing inspector section/heading class used elsewhere in the inspector (grep before adding anything). Registers: nothing new (Ctrl K command is 3580b). Specialised: none. Tests: in-app check. New shared pattern: no.

## Checkpoints
1. **M1 reachability (1366x768).** Stretch, Pitch, Quality and Apply must be visible together in the lower panel without scrolling between the input and Apply. Safest option: put Stretch, Pitch and Quality on ONE row (compact widths; Quality select not full width â€” also fixes L2) with Apply stretch / Reset right next to them, and move the Stretch & pitch group directly after the Clip gain/fade fields' action row OR make the check scroll the group's heading to the top â€” choose the layout that shows the whole group in the ~140 px panel. Done when: the check (1366x768) scrolls the group into view and asserts the ratio input, the Apply button and the summary all have bounding boxes inside the lower panel's visible rect; shot re-taken; you Read the image and every control (no clipped label) is visible.
2. **M2 grouping + labels.** Add a small section heading "Stretch & pitch" (existing inspector heading style, no new one-off style) and rename the button "Reset" â†’ "Remove stretch" (tooltip unchanged in meaning). Update data-testids only if needed (keep `insp-clip-stretch-reset`). Done when: shot shows the heading and "Remove stretch"; help page text updated to the new label.
3. **L3 error tone.** `insp-clip-stretch-problem` uses the shared error/danger text style used by shared fields (grep `error` in ui/Fields) instead of `muted`. Done when: typecheck ok; visible in a forced-error shot is optional.
4. **M3 help image.** Re-copy the new 1366x768 shot with `npm run help:shot -- planning/app/shots/daw-e9-stretch.png docs/help/music/images/clip-stretch.png`; alt text matches what the image shows. Done when: you Read the help image and it shows Stretch, Pitch, Quality, Apply stretch, Remove stretch and the summary line.
5. **M4 all themes + 1440x900.** Extend planning/app/checks/daw-e9-stretch.mjs to loop the 7 themes (mirage, studio, hardware, light, gray, pink, high contrast â€” set them the way other 7-theme checks do, e.g. the harness used by FIX-DAW-G2 `harness:outputs`) and to take a 1440x900 shot in the same run (window resize inside the script, not an env-prefixed command, which is refused in unattended sessions). Shots: planning/app/shots/daw-e9-stretch-<theme>-1366x768.png + daw-e9-stretch-mirage-1440x900.png. Done when: you Read all 8 shots and list per theme: labels readable, disabled "Apply stretch" distinguishable, focus ring visible on the ratio input (one keyboard-focus shot is enough).
6. Checks: `npm run typecheck`; run the check via `planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` (pass:true + new assertions); full `npm test` once before the commit (CSS/token rule, if any CSS changes). Quote real output.
7. Report planning/reports/FIX-DAW-E9-review.md + CODEX-REPORT.md: table finding | fix | shot | status; Agent line; Result. Write `planning/queue/35801b-UIREVIEW-DAW-E9-fix.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Size: small, Depends: FIX-DAW-E9-review, Owns: planning/reports/UIREVIEW-DAW-E9-fix.md, planning/queue-hold (one polish file only)) â€” review-loop cap: that is the LAST review round; any further differences go to queue-hold. Commit (git add -f for planning files), CODEX-LOG line, Status done.

## Manager decisions (from the reviewer)
- Shared `TextField`/`Select` stay (do not revert to the local `NumberField`); migrating the older Clip fields to shared fields (L1) is NOT in this round.
- "Remove stretch" is the chosen label (clearer than "Reset"; keeps the same behaviour: back to original audio, no render).
- Ctrl K command and warp-marker UI stay in 3580b (L4, L5).
- No change to DSP, render path, model, undo or cache.
