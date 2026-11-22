# TL-compound-b report
Agent: Claude
Result: partial (UI half done and harness-verified; nested preview-vs-export parity check queued as TL-compound-c)

## What
Editor side of compound clips (render/preview side was already done in TL-compound).
- Commands in `src/shared/commands.ts`: `timeline.groupCompound`, `timeline.ungroupCompound`, `timeline.openCompound`, `timeline.parentSequence` (tier `secondary` in `commandOrganisation.ts`; listed in `docs/spec/2026-11-03-ui-command-map.md`).
- `src/renderer/src/store/compoundNav.ts`: group/ungroup run the `compound.group|ungroup` ops (one undo step; lane locks and owner locks are refused inside the ops' `check`); open switches the active sequence; `returnToParent` switches to the sequence that plays it and selects the host clip; `crumbs`/`findHost`/`hasParent` are pure.
- `SequenceTabs.tsx`: a "Parent" crumb row (shared `Button`, ghost) above the tabs while a compound is open, plus the commands registered with the tab strip. `styles.css`: `.tl-seq-crumbs`.
- `TimelineView.tsx`: clip context menu gets Group (disabled with fewer than two clips selected), and Ungroup / Open compound when exactly one compound clip is selected.
- Automation: the four new ids are HELD in `src/shared/automation/commandMeta.ts` (same as the existing sequence commands), so `docs/automation/exposed-commands.json` (Must-not-touch) is unchanged.
- Fixtures: `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json` (via `npm run ui:inventory`), `docs/MAP.md` (via `npm run docs:map`).

## Commits
- 178c218cf TL-compound-b cp1-2 (commands, context menu, crumb, fixtures)
- final commit: harness, shared Button fix, MAP, report (see git log)

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/automation.test.ts test/shortcutSnapshot.test.ts test/uiReachability.test.ts`: 62 pass, 0 fail.
- Full suite (`--test-reporter=dot`, all test files): one failure, `controls: ... raw controls outside ui/` (my crumb was a raw `<button>`: SequenceTabs.tsx 3 vs 2 allowed). Fixed by using the shared `Button`. Re-run `test/ui/qaUi.test.ts test/transportBarClass.test.ts test/compound.test.ts`: 23 pass, 0 fail. I did not re-run the whole suite a second time after that one-file fix.
- `npm run build`: ok. `npm run docs:map:check` was stale, `npm run docs:map` regenerated it.

## In-app check
`planning/app/checks/tl-compound-ui.mjs` (via hw.ps1, 1280x800): all PASS: fixture lane, group makes host + tab, open shows Parent crumb, return selects host in parent, trim host, undo trim, saved file has compound sequence, reopen keeps compound, ungroup restores the 2 clips. Final line `tl-compound-ui ok`.
Shots: `planning/app/shots/tl-compound-open-1280x800.png`, `tl-compound-returned-1280x800.png`, `tl-compound-reopen-1280x800.png` (only the Mirage theme shot; no other themes/scales).
The harness drives group/ungroup/trim through the same ops the commands run, and open/return through the real tab and Parent crumb; it does not click the context-menu entries. It reads results from the saved file because `__mmPreview.project` lags edits.

## Not done
- Preview vs export frame agreement for a nested project (checkpoint 3 last clause): follow-up `planning/queue/TL-compound-c-nested-export-parity.md`. `flattenCompounds` feeds both paths and is unit-tested (`test/compound.test.ts`), but no real-FFmpeg frame comparison was run.
- Inspector entry for group/ungroup (checkpoint 1 mentions Inspector): not added; commands are in Ctrl K and the clip context menu.
- Other themes/scales for the crumb row; help page / tutorial for compound clips (docs/help is Must-not-touch here, lane B).
- Context-menu entries were not clicked in the harness.

## Known limits of `flattenCompounds` (from the task)
Host effects/filter are not applied over the group; partial trims of reverse/boomerang children at the host window edge drop that child; batch>0 arrangements are not flattened.

## Codex decisions
- Held the new commands from automation rather than editing the Must-not-touch exposed-commands snapshot (safest; matches the sequence commands).
- Commands are not in `menuModel.ts` (Ctrl K + context menu only), keeping the shortcut/menu snapshot minimal.
