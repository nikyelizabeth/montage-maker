# CA-take-stacks-ui

Agent: claude
Result: done

## What
Wired the pure take-stack logic (`src/shared/montage/takeStacks.ts`) into the app. Project format unchanged (stacks are `alts`). Library items are never removed.

- Store ops (`src/renderer/src/store/clipEdits.ts`), one undo step each: `stackGroupOnSelected`, `swapTakeOnSelected`, `splitTakeOnSelected` (new clip in the next editable, unlocked, non-mirrored lane of the same scene, inserted at the same time; refuses with no change when there is no such lane), `confirmStackOnSelected`. Protected items (`mmlib:` paths) are refused via `stackRefusal`.
- UI: `src/renderer/src/components/TakeStackFields.tsx`, "Take stacks" group in ClipInspector (shared Button only): suggested groups (max 5 shown; recognition caps at 5000 library items, stated in the empty text when exceeded), shown take + stacked takes with Swap / Split, Confirm take, "Originals stay in the library" note.
- Commands: held `takeStack.stackSuggested`, `takeStack.confirm` (Ctrl K, registered by `useTakeStackCommands` while the inspector is mounted). Held through `HELD_ID` in `src/shared/automation/commandMeta.ts`; nothing added to `docs/automation/exposed-commands.json`. Shortcut snapshot and command-map doc updated (also added the missing `podcast.open` row to the map doc).
- Harness: `planning/app/checks/ca-take-stacks.mjs`; shots `planning/app/shots/ca-takes-{suggested,stacked,mirage,light,hc}.png`.

## Commits
- 6166aa74b CP1 store ops + test
- 119142d28 CP2 inspector section, commands
- CP3 commit: harness, shots, inventory fixture, report (see git log)

## Tests (real output)
- `npm run typecheck`: clean.
- `test/takeStacksStore.test.ts`: 4 pass (stack/swap/confirm do-undo with originals retained; protected refused; split to next lane + undo; split without lane changes nothing).
- Required UI set (qaUi, shortcutSnapshot, automation*, uiSecurity*) plus commands, takeStacks, takeStacksStore, clipAlternates: 91 pass, 0 fail; `automation*.test.ts` alone 90 pass.
- Harness via hw.ps1 after `npm run build`: `ALL PASS 10` at 1280x800 (menu row, suggestion, stack, swap, split refusal, confirm, undo, 3 themes).
- Full `npm test`: 7114 tests, 7100 pass, 2 failed before fixes: (1) inventory fixture missing the new commands, fixed with `npm run ui:inventory`; (2) `every planning/app/checks/*.mjs has a // check: registry tag`: untagged `uireview-mc-switch-themes.mjs`, a temporary untracked reviewer file marked "Leave uncommitted" that is not part of this task, left alone (needs the owner of that review to tag or remove it).

## Screenshot check
Read `ca-takes-stacked.png` (inspector, Selection tab, Take stacks open): shows suggestion row with Stack, "Showing: interview_take1.mp4", take rows with Swap / Split. No board exists for this section; judged against ux-guidelines. Known small point for the reviewer: the group sits low in the long Selection tab and is closed by default (like Alternates).

## Budget
Recognition looks at no more than 5000 library items (`TAKE_RECOGNITION_LIMIT`), buckets by kind + name stem, O(n); memoised on `project.media`; at most 5 suggestions rendered.

## Deviations / decisions
- Split places the new clip at the first clip of the lower lane that starts at or after this clip's start (lanes ripple back to back, so exact start depends on the lane's content); refuses without a lane. Safest option chosen over creating lanes.
- Only two commands registered (stack suggested, confirm); Swap/Split need a take id so stay UI-only.
- UIREVIEW-CA-take-stacks already exists as `queue-hold/2000b22-UIREVIEW-CA-take-stacks-waiting.md` (manager places it); not duplicated.

## Follow-ups
None queued by me. Fingerprint/transcript/framing recognition stays with 1.8.3b.
