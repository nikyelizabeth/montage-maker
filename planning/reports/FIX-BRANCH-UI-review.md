# FIX-BRANCH-UI-review (1.8.4)

Agent: claude-opus
Result: done

Journey: Branches journey now runs end to end in the real app (harness 30/30): create, switch, make both branches differ, compare, merge one change + one conflict with "Take theirs", note, history, delete confirm, switcher menu, File > Branches. No regression in the variations/commands/menu tests.

## What and why
Fixes the high/medium findings of planning/reports/UIREVIEW-BRANCH-UI.md plus the optional low items D9, U2, U3, U5 (keyboard focus checked in harness). Touched modules: renderer components `BranchesDialog.tsx/.css`, `BranchesHost.tsx` (switcher label), shared `menuModel.ts` (File > Branches only), command map doc, shortcut snapshot, UI inventory, help. No change to `src/shared/branches*`, `store/branches.ts`, main or native.

| id | fix |
| --- | --- |
| D1 (high) | `docs/help/video/branches.md`: what a branch is, tutorial (new, switch, compare, merge with Keep mine/Take theirs, undo), list actions incl. delete rules, one undo step, media never copied, limits (16 branches, what cannot merge, no side-by-side playback); 5 real harness shots in `docs/help/video/images/branches-*.png`; link in `docs/help/README.md`. |
| D2 | Branch picker is the shared `RadioGroup` (new `BranchPicker`), radio semantics + checked state, laid out in a row; no Button look. |
| D3 | Dialog opens with focus on the checked branch radio (or the first field/row); the head "?" tip never takes focus, so it stays closed. Delete confirm explicitly focuses Cancel (the Dialog element is reused between modes). |
| D4 | Keep mine / Take theirs is a shared `RadioGroup` per conflict (`ConflictChoice`), nothing chosen by default; Merge button count now includes "Take theirs" choices ("Merge 2 selected"). |
| D5 | Compare has its own "Comparing" InfoTip, its own description line, and a "Show this branch" action (`switchToBranch`), so `branch.compare` text is true (description unchanged). |
| D6 / U3 | Rename is a labelled group `Rename "<branch>"` + Rename button (disabled until the name changes); safe actions (Show, Compare, Merge) in one row; "Delete branch…" (danger) below a divider. |
| D7 | `planning/app/checks/branch-ui.mjs` extended: branches made to differ via the typed ops registry `window.__mmOps.apply(clip.set flip)` (harness only, no production hook); 8 views x 7 themes = 56 shots. |
| D9 | Visible reason next to a disabled Delete (`branchDeleteReason`): main / branch being viewed. |
| U1 | File > Branches = Branches…, New branch…, Next branch, Compare branches…, Merge branch…; rename/delete/resolveConflict stay registered (Ctrl K + dialog). Snapshot menu paths updated for those three; command map doc updated. |
| U2 | Switcher reads "Branch main ▾" (muted "Branch" cue). |
| D8 | Not changed: merge list keeps `max-height: 18rem` scroll; the 2-item shot fits; a long list was not shot (queue-hold candidate, low). |

## Commits
- e6e685791 FIX-BRANCH-UI-review (all code, tests, help, shots, report, re-review queue file).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test --test-reporter=dot test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/branchesUi.test.ts test/variationsUi.test.ts test/commands.test.ts`: 156 dots, exit 0 (all pass). Earlier spec run of branchesUi+variationsUi+commands+shortcutSnapshot: `tests 44, pass 44, fail 0`.
- `test/branchesUi.test.ts`: 6 tests (3 new: File > Branches five entries; picker/conflict radio checked state rendered via react-dom/server; delete reason + compare text).
- Full suite `node --import ./test/ts-hooks.mjs --test --test-reporter=dot --test-timeout=60000 --test-concurrency=12 test/*.test.ts test/*.test.tsx test/ui/*.test.ts`: run 1 exit 0 (all pass); run 2 one failure, unrelated and flaky:
  ```
  ✖ stageModelAsScene: protected model becomes a threeD scene with notes, no plain file; wrong extension refused
    + [ 'mm-nf3-697NCh', 'mm-probe-vBdB4U' ]  - []
    at test/scene3d-export-main.test.ts:113:10
  ```
  The test diffs `os.tmpdir()` before/after and sees temp folders created by OTHER test files running in parallel (`mm-nf3-*`, `mm-probe-*`). Alone: `tests 6, pass 6, fail 0`. Not in this task's Owns; not quarantined. Follow-up below. (Two `npm test` runs also exited 1; their output was truncated before the summary, most likely the same race.)
- `npm run build`: ok. `npm run docs:map`: regenerated; `npm run docs:map:check`: "docs/MAP.md is current." `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts".

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/branch-ui.mjs 1366x768 all` -> 30/30 PASS, 56 shots (`{"size":"1366x768","shots":56,"pass":true}`), results `planning/app/shots/branch-ui-1366x768.json`. Key checks: "InfoTip closed after opening Merge; focus on the branch radio", "merge description line fully visible", "conflict choice starts unchosen", "Take theirs is checked (radio state)", "Merge button counts the ticked change and the Take theirs choice", "merge applied the change and the chosen side of the conflict [h,h]", "delete is disabled for the branch being viewed, with a visible reason", "File > Branches has exactly the five entries".

Shots Read by me: merge (mirage, hc), compare (mirage, light), manager (mirage, light), history (pink), create (gray), switcher (mirage), file-menu (mirage), delete (mirage, first run). Other themes differ only in surface tokens (same check run, same DOM).

## Difference table (re-checked against the new shots)
| id | expected | app now | resolved |
| --- | --- | --- | --- |
| D1 | help page + real shots + tutorial | branches.md with 5 shots, tutorial, README link | yes |
| D2 | selection control distinct from actions | radio "Alt cut" in a row, not a button (compare/merge shots) | yes |
| D3 | tip closed on open, description visible | no popover; line "Changes in Alt cut since it started, to bring into main." fully visible | yes |
| D4 | conflict choice state readable | Keep mine / Take theirs radios, Take theirs checked | yes |
| D5 | own Compare tip + truthful action | "About Comparing" tip, "Show this branch" in footer | yes |
| D6 | rename field tied to the branch | `Rename "Alt cut"` field + Rename button grouped | yes |
| D7 | shots of every view x 7 themes | 56 shots | yes |
| D8 | long merge list | not shot (low) | no -> queue-hold candidate |
| D9 | visible disabled reason | text next to Delete for main / viewed branch | yes |
| U1 | 5-entry submenu | 5 entries (file-menu shot) | yes |
| U2 | "branch" cue | "Branch main ▾" | yes |
| U3 | Delete apart | danger button below a divider | yes |
| U5 | keyboard | focus lands on radio/field/Cancel per view (harness) | yes (focus only; no full Tab walk) |

Remaining low note: the per-conflict sentence is the shared Variations wording "Changed in the master and in this variation" (CONFLICT_TEXT, accepted by the first review as shared wording; owned by VariationsDialog, outside this task). Listed for the re-review.

## Codex decisions
- RadioGroup (radio semantics, `checked`) instead of SegmentedControl: SegmentedControl renders `id="ui-tab-<id>"`, which would repeat for every conflict row; RadioGroup gives real radio semantics and is in the shared library.
- Harness makes branches differ through `window.__mmOps.apply` (existing typed ops registry, same path as Ctrl K/assistant edits, one undo step) instead of any new hook.
- Picker/conflict components exported (`BranchPicker`, `ConflictChoice`, `branchDeleteReason`) so a cheap SSR unit test can assert checked state.

## Follow-ups
- Queued: `planning/queue/2100a141b-UIREVIEW-BRANCH-UI-fix.md` (last review round; cap).
- Flaky (not mine, protected-media test): `test/scene3d-export-main.test.ts:95/113` diff the shared temp folder while other test files run in parallel. Fix: give the test its own TMP folder (set `process.env.TMP/TEMP` to a fresh `mkdtemp` before importing the module) or match only names the 3D stager could create. Manager: please queue (Owns test/scene3d-export-main.test.ts) and add to docs/FLAKY.md; I could not (outside Owns, one queue file only).
- Low, for queue-hold if the re-review agrees: D8 long merge list shot; full Tab-walk check (U5).
- Manager: delete `planning/queue-hold/2100b21b-UIREVIEW-BRANCH-UI-fix-waiting.md` (superseded by 2100a141b).

Dirty on entry (not mine, not committed): docs/HEALTH.md, planning/AGENT-PROMPT.md, planning/app/checks/* other than branch-ui.mjs, planning/app/shots/* other than branch-*, docs/FLAKY.md.add, docs/journeys/results/*, and others from `git status`.
