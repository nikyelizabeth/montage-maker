## STATE (updated 2026-11-08 by claude)
Last commit: aa5478cf 1.6.8 QA: refresh 1920x1080@100 profile/browser-mirage/player-mirage rows
Done: 1, 2, 3, 4 (full pr matrix 0 fail)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: QA-1.6.8e-cursor-hover
Release: 1.6.8
Lane: A
Size: small
Depends: QA-1.6.8d-profile-visual-diffs
Owns: planning/app/checks/qa-ui-harness.mjs, planning/app/checks/lib, test/ui/baselines (only deliberate rows), planning/reports, docs/FLAKY.md
Must-not-touch: scripts/, runner scripts, planning/reports/fidelity/SIGNOFF.md, src/

# Goal
8 medium visual rows at 1920x1080@150 (home-*, player-*, video-light/hc) fail because the real OS cursor rests over the app window, giving a hover + "Open the Library workspace" tooltip that baselines lack (see planning/reports/QA-1.6.8d.md).

## Checkpoints
1. Make the harness deterministic: before every screenshot send a CDP `Input.dispatchMouseEvent` mouseMoved to a corner (e.g. 0,0 outside content) and blur hover/tooltip, or otherwise ensure no hover state. Done when two consecutive `npm run qa:ui -- --matrix=pr --only=1920x1080@150` runs give identical results.
2. If rows still differ after that, check each (status-bar CPU/Disk text, Media Player popup) and mask dynamic text in the harness; never widen limits.
3. Full pr matrix: background `npm run qa:ui` + `node planning/app/wait-qa-ui.mjs <ISO>`. Done when 0 fail.
4. Report planning/reports/QA-1.6.8e.md, commit with `git add -f`.

## Manager decisions
- Thresholds unchanged. Refresh only rows with a stated cause, then run restore-baselines.
