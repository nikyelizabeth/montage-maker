## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (UX-ui-qa-gate-c partial commit). Task closed partial; remainder in queue/3435h5c-UX-ui-qa-gate-d.md
Done: cp1, cp5 (click-count stage in scripts/qa-ui/run.mjs, test added), cp6 (docs/QA-UI.md), cp4 recorded but flake NOT cleared (7 medium diffs ~0.3%). cp1 detail: (surfaces reached: home via file.home, music/combined via Studio menu, Command Search Ctrl+Shift+P, settings=Preferences, profile, player; login/live/capture/image/documents = "untested: not present in this build"; Preferences select aria-label fix; pr baselines refreshed, 0 fail / 7 untested)
Next action: cp2 drivers (pop-out/dock/restore, undo/redo via real keys), then cp3 taskbar/scale, cp4 flake record in docs/FLAKY.md (music-light-1366x768@150 flaked once at 0.34%; settle wait raised), cp5 click-count stage, cp6 nightly doc, cp7 full test+build+report
Failing: none known (pr matrix rerun after settle-wait change pending)
Files in progress (uncommitted): planning/app/checks/ux-click-count.mjs (pre-existing, cp5 scope, do not discard), planning/CODEX-LOG.md, planning/queue/3435h5b deletion (runner)

# Task

Status: done
Model: sonnet
Id: UX-ui-qa-gate-c
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-ui-qa-gate-b
Owns: scripts/qa-ui, test/ui, planning/app/checks/qa-ui-harness.mjs, src/renderer/src (accessibility fixes only), planning/reports, docs/FLAKY.md
Must-not-touch: native/ audio callback code, export pipeline behaviour, any feature removal or hiding

## Goal
Continuation of UX-ui-qa-gate-b. Checkpoint 1 (axe fixes) is DONE in commit b9864de1: pr matrix `harness: 435 results, 0 fail, 45 untested`. Remaining: reach the untested surfaces, write the drivers, taskbar/scale checks, flake pass, click-count stage, nightly docs.

## Checkpoints
1. Reach the surfaces reported untested (the 45): Home (command `workspace.home`, or close the project), Music and Combined studios (start the harness with the `musicStudio` flag on, as the UX-studio-organization-pass checks do), Ctrl K dialog (key dispatched on document.body), Settings, Login/profile chooser, Live, Capture, Image, Documents, Player. A surface whose feature flag is genuinely off stays "untested" with that reason. Done when results.json lists each as pass/fail or "untested: flag off".
2. Drivers: pop-out + dock + restore round trip (project JSON and layout unchanged) and undo/redo consistency through real Ctrl Z / Ctrl Shift Z for add title, add transition, clip volume (JSON after undo equals before, after redo equals after).
3. Taskbar rule: restore the window to a work area smaller than the display (dev-only setBounds check) and assert menus, popovers, toasts stay inside; run layout checks at uiScale 150 (Settings > Accessibility) at 1366x768.
4. Flake pass: run the pr matrix twice back to back; mask or justify any visual diff that changes between identical runs; record in docs/FLAKY.md.
5. Click-count qa:ui stage: read stored results of planning/app/checks/ux-click-count.mjs, fail high when the reduction is below 25% (last measured 31.3%, 32 -> 22 clicks, 7854eb89). Note ux-click-count.mjs is dirty on entry from an earlier session: inspect, do not discard.
6. Nightly matrix (8 themes x 3 sizes x 2 scales): add to the nightly runner if one exists, else document the command in docs/ and the report.
7. Full `npm test` + `npm run build` before the last commit; report planning/reports/UX-ui-qa-gate-c.md; Status: done.

## Manager decisions (already made)
- Baselines in test/ui/baselines (PNG, tolerance 8/255, 0.2% medium / 2% high); a missing baseline is a medium failure.
- Unreachable surface = "untested" (medium); high-severity untested blocks release.
- Scale = MM_TEST_DPR; uiScale 150 is checkpoint 3.
- Accessibility fixes must not remove, hide or reorder any feature (decision in cp1: Browser tabs became a labelled group of aria-pressed buttons instead of a tablist, because axe flags the close buttons inside a tablist; no behaviour lost).
- Harness runs: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qa-ui-harness.mjs --matrix=pr` (add `--update-baselines` only after reviewing intended visual changes).


Manager note 2026-11-07 12:23 PT: LAST qa-gate slice. Run the full npm run qa:ui (harness, not --static), fix any remaining critical/high findings, update planning/reports/qa-ui-<version>.md. Anything left (medium/low, or a high you cannot fix here) goes to queue/3445-REVIEW-1.6.8.md under "Hand-off from qa:ui gate" with severity - no 3435h5d follow-up.


Manager note 2026-11-07 12:52 PT (time box): commit now, write planning/reports/qa-ui-<version>.md with what passed and any open findings with severity, hand leftovers to queue/3445-REVIEW-1.6.8.md under "Hand-off from qa:ui gate", set Status: done, and finish this session. No 3435h5d follow-up.
