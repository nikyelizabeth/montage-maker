# FIX-R14-modulation-video-c-review

Agent: claude-opus
Result: done

## Journey status
Music Video › song mix › Modulation › Modulate picture: adding a picture/lane setting still works end to end (harness: add Saturation to Picture, add Position left/right to the Main lane, lane row plays). No journey stage regressed.

## What / why
UIREVIEW-R14-modulation-video-c found "Apply to" read as a setting of the rows above and looked identical to the "Add" picker (medium). The setting and the target are now ONE add action on one line: **Add** [Choose a picture setting…] **to** [Picture ▾].
- `src/renderer/src/components/music/modulatePicture.tsx`: the two shared `Select`s sit in the dialog's existing add-line class `.mod-add` (flex row, aligned to the control bottoms, wraps when narrow; tokens only, no new CSS), as a `role="group"` "Add a modulated picture setting" (`data-testid="mod-picture-addline"`). The setting select comes first (DOM and screen), the target is labelled "to". When every setting is already on the chosen target, the Add select stays (disabled, "All settings added") so the line still reads as one action and the target can be switched. Existing rows are unchanged by the target choice (as before). No paragraph/hint text.
- #2: Ctrl K "Modulate picture…" focuses `mod-picture-add` (modulationPanel.tsx, not in Owns, unchanged); since the setting is now the first control of the add line, focus lands on the first control in DOM/visual order.
- Help `docs/help/music-video/music-driven-visuals.md` step 3 and Evidence text updated ("Add [setting] to [target]"; the "to" choice only decides where the next setting goes); help shots mirage/light 1366x768 refreshed; offline help regenerated; MAP digest refreshed.
- Harness `planning/app/checks/r14-modulation-video.mjs`: group order now head, rows, add line (and no stray add/target children); add line labels "Add" then "to", setting first in DOM, same top, setting left of target; real-key Tab walk Add -> to; Ctrl K focus is the first control of the add line.

Touched modules: renderer music components (modulatePicture.tsx), help docs, harness. No export/Preview, project format or command change.

## Checks (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/modulationVideo.test.ts`: tests 11, pass 11, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/offlineHelp.test.ts`: tests 3, pass 3, fail 0.
- `npm run build`: built.
- Harness `hw.ps1 check planning/app/checks/r14-modulation-video.mjs 1366x768`: passAll; `1440x900`: passAll. New lines include `PASS picture group: ... ONE add line "Add [setting] to [target]"` (labels ["Add","to"], domOrder ["mod-picture-add","mod-picture-target"], oneLine true, settingLeft true), `PASS Tab walk in the add line: Add (setting) -> to (target) ["Add","to"]`, `PASS Ctrl K focus is the first control of the add line true`.
- `npm run docs:map:check` was stale (content digest); `npm run docs:map` regenerated (1 line, digest).
- Full `npm test` not run: small fix task, Tests: line lists typecheck + modulationVideo + harness only.

## Self-check (shots Read by me)
Read: mirage-1366x768, hc-1366x768, light-1366x768, mirage-150-1366x768, light-150-1440x900, hc-150-1440x900 (all under planning/app/shots/r14-modulation-video-*).

| # | Element | Review | App now | Status |
|---|---|---|---|---|
| 1 | Target vs Add | "Apply to" above "Add", same look, reads as a setting of the rows above | One line under the rows: "Add [Add a picture setting… ▾]  to [Picture ▾]", same baseline, setting left | fixed |
| 2 | Ctrl K focus | landed on Add, past Apply to | lands on "Add" = first control of the add line; Tab Add -> to | fixed |
| 3 | HC 1366 field borders | hc-1366x768 fields without white borders | re-shot hc-1366x768: Response/Add/to/Modulate selects show white borders, same as hc-1440x900 | fixed (re-shoot; no code cause found) |

## Commits
See CODEX-TASK.md Output line / git log (single commit, subject ends "(claude-opus)").

## Follow-ups / deviations
- None queued (review-loop cap: no second UIREVIEW). Out-of-scope EP-2 items from the review stay as the manager decided.
- Codex decision: kept the Add select (disabled, "All settings added") when the chosen target has every setting, instead of hiding it, so the line never reads as a lone "to [target]".
