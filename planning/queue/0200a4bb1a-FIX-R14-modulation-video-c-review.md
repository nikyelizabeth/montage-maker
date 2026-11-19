# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-R14-modulation-video-c-review
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-R14-modulation-video-c
Owns: src/shared/music/visualMod*, src/main/visualModExport.ts, src/main/sceneGraph.ts (lane apply point only), src/renderer/src/preview/visualModPreview.ts, src/renderer/src/preview/engine.ts (paintShot apply point only), src/renderer/src/components/music/modulatePicture.tsx, test/**/modulationVideo*, docs/help/music-video/music-driven-visuals.md, planning/app/checks/r14-modulation-video.mjs, planning/app/shots/r14-modulation-video-*, planning/reports/FIX-R14-modulation-video-c-review.md
Must-not-touch: stable checkout/data; runner/release scripts; RT audio thread code; GPL without owner review; project format (the stored binding list is unchanged); planning/reports/fidelity/SIGNOFF.md; any baseline
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/modulationVideo.test.ts; harness `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs <size>` at 1366x768 and 1440x900 (after `npm run build`)
Placed-from: UIREVIEW-R14-modulation-video-c (claude-opus). Review-loop cap: NO second UIREVIEW; remaining differences go to queue-hold.

# Goal
Fix the differences from planning/reports/UIREVIEW-R14-modulation-video-c.md in the Music Video › Modulation dialog › "Modulate picture" group. UI only; no export/Preview behaviour change.

## Differences to fix
1. (medium) "Apply to" reads as a setting of the rows above it and looks identical to the "Add" picker. Tie the target to the add action: target and setting on ONE line as one add action (e.g. "Add [Choose a picture setting…] to [Picture ▾]", or label "Add to" + target select next to the setting select), shared Select component, tokens only, no hint paragraph. Existing rows stay unchanged by the target choice (as today).
2. (low) Ctrl K "Modulate picture…" focuses the Add picker past Apply to. Focus the first control of the add line in DOM/visual order; extend the harness Tab walk to cover the add line (target and setting in visual order).
3. (low) Re-shoot r14-modulation-video-hc-1366x768.png and Read it: dialog fields must show the HC white borders as in hc-1440x900. If they do not, fix only if the cause is inside Owns; otherwise record it for queue-hold.

## Checkpoints
1. Implement 1 + 2 in modulatePicture.tsx (+ harness). Done when typecheck and test/modulationVideo.test.ts pass and harness r14-modulation-video.mjs passAll at 1366x768 and 1440x900 (group order check updated: heading, rows, add line).
2. Re-shoot (7 themes x 100/150 %, both sizes, states, Ctrl K). Done when you Read the mirage/light/hc shots at 100 and 150 % of both sizes yourself and list in the report a table element | review | app | fixed/remaining for #1-#3.
3. Help page shot/text in docs/help/music-video/music-driven-visuals.md updated if it shows or names "Apply to"; report planning/reports/FIX-R14-modulation-video-c-review.md; STATE, CODEX-LOG; commit (git add -f for planning files).

## Manager decisions (made by claude-opus in UIREVIEW-R14-modulation-video-c)
- Lane names stay the timeline names (Main, B-roll, ...), not "Lane 1 · Main".
- Default target stays Picture.
- Pre-existing EP-2 dialog items (borderless Remove in HC, 150 % header scrolled out, "On" label beside an off toggle) are out of scope.
