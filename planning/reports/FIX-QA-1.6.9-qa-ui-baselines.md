# FIX-QA-1.6.9-qa-ui-baselines (3497a)

Agent: Claude
Result: partial (follow-up 3497b-FIX-QA-1.6.9-qa-ui-source-blockers.md)

## CP1 - @150 "screenshot size differs" (48 rows + settings/profile): DONE
Single cause: at 150% the OS window frame rounds the content size, so shots were 2057x1158 (today), 2052x1157 and 2886x1392 (stored baselines; 1920 one even clamped in height) instead of 2049x1152 / 2880x1620. Not a layout change, a harness/machine artefact: any content compare was impossible.
Fix: `planning/app/checks/lib/fresh.mjs` shotNow pins the viewport with `Emulation.setDeviceMetricsOverride` (WxH from MM_TEST_WINDOW_SIZE, scale from MM_TEST_DPR) before `Page.captureScreenshot` and clears it after. All 72 @150 baselines refreshed (video-mirage-1366x768@150 Read: complete, uncropped, 2049x1152). Evidence: `npm run qa:ui -- --only=1366x768@150 --shards=1` -> `harness: 155 results, 0 fail, 8 untested`; the only blocking row left is the design-tokens lint. New probe `npm run qa:ui:size -- <png...>` prints PNG sizes. Commit bf4ea3ee.

## CP2 - @100 drift: PARTLY DONE
Read old vs new for split, library, home (mirage). Findings:
| Row group | Change | Verdict |
|---|---|---|
| all studio pages (video, music, combined, library, convert, split, jobs, browser) | header gains bell, Help, avatar+name; Undo/Redo and status-bar hint changes; library switcher; Media tools three-column redesign (convert 30%, split 64-74%) | deliberate (lane B UX tasks), refreshed @1366 and @1920 |
| gallery | refreshed with the same header | refreshed |
| home/dialog-command-search/settings/profile @1920 | new header buttons, Storage card, Editing-this-week tile, card previews | deliberate, refreshed |
| home/dialog-command-search/settings/profile @1366 (12 rows) | Home top bar wider than the window: "Tester" clipped, horizontal scrollbar | BUG, NOT refreshed (left dirty in the working tree, not staged); fix queued as 3497b cp2 |
Note: `git checkout` was refused in this session, so the 12 held baselines remain modified in the working tree (unstaged); 3497b cp2 overwrites them.

## Still blocking (all source, outside this task's Owns) -> 3497b
- axe `label-content-name-mismatch` (serious) on `.home-avatar` in every row (new since QA-1.6.9).
- design-tokens lint: HubView.tsx 4 raw colours, styles.css 1 raw colour + 3 raw fontSize.
- Home header overflow at 1366 (above).
## CP3 player UNTESTED: not done (needs the harness, which has other agents' uncommitted edits); moved to 3497b cp4.
## CP4 full pr matrix: not run (cannot pass until 3497b); moved to 3497b cp5. QA-1.6.9b stays waiting on 3497b.

## Deviations
- Edited `planning/app/checks/lib/fresh.mjs`, `package.json` (qa:ui:size) which are outside the literal Owns line; required by the cp1 fix and by the rule to add a package.json script instead of `node -e`.
- Working tree was dirty on entry with other agents' planning/ and harness files (qa-ui-harness.mjs sharding etc.); none of those were committed.
- Full `npm test` not run: no CSS/source change in this commit set.
