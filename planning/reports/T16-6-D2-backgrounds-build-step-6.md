Task: T16-6-D2-backgrounds-build-step-6 · Result: done

## Changes
- `src/renderer/src/components/BackgroundFields.tsx` (new): `BackgroundCard` (ScopeCard at montage/scene scope) and its fields. Quick: On/None and Colour / Picture or video / Set (Random / In order), file from extra media or Choose file… / Add files…. Advanced: unit (scene / every N s / clip change + shortest length), weights, no repeats, every Nth/chance, fit, focus, when it ends, start at, sound + level, show in gaps and bars, pause while covered, nested filters / transitions between backgrounds / animated presets, "Single backgrounds" per-item overrides (skip, own colour/file, own filter, shift for interval items). Locked/missing warnings, "Preview unavailable in strict mode" for protected videos/GIFs, a hint on inserted scenes. Also `backgroundRuleText`, `BACKGROUND_HELP`.
- `src/renderer/src/store/backgrounds.ts` (new): `setBackground` (one undo step; picked files join `layerMedia` in the same step; inserted scenes get the fallback `card.color`), `pickBackgroundFiles`.
- `src/shared/montage/background.ts`: `cardFallbackColor`, `addExtraMedia`.
- `EffectsPanel.tsx`: Background is the first card at the montage scope (Quick too) and the scene scope. `EffectRules.tsx`: `Weight`, `Frequency` exported. `montageSections.tsx`: the Effects summary and info mention the background. `QuickView.tsx`: heading "Background, filters and transitions".
- Read-only newer files: `types.ts` `OpenedProject.readOnly`; `main/index.ts` sets it from `newerFileReason`; `App.tsx` shows a banner "Opened read-only: … Save as…", and Save asks for a new name for that file.
- `src/shared/helpTopics.ts`: new topic "Backgrounds" (14 topics); the Effects topic links to it.
- Tests: `test/background.test.ts` (fallback colour, extra media merge), `test/help.test.ts` (14 topics, search).
- Docs: HANDOFF (Completed, Verification log, B1 unresolved note, Exact next step → B7), plan status + "Changes during build" B6. CHECKLIST unchanged (B6 isn't the last task).

## Commits
- `85a71ca` Phase D: D2 backgrounds part, plan task 6: background UI

## Checks
- `npm run typecheck`: clean.
- `npm test`: 402/402 pass.
- `npm run build`: OK.

## Deviations / open questions
- The card is in Effects (it's an effect category and reuses ScopeCard), not a section of its own. "None" is the montage scope's Off.
- Fixed during the in-app check: Override at a scene copied the montage rule's per-item overrides (their unit ids belong to the montage scope), and switching to a single colour or file kept set-only fields (interval unit and others), which left an item skipped. Now Override drops copied item overrides, and single kinds drop unit/interval/weights/frequency/overrides/item transitions. Recorded in the plan.
- Per-item "own filter" is one filter (no stacks) in this UI.
- The read-only state isn't kept in the autosaved session. After a restart, saving over such a file is still refused by the main process (with its error message).

## In-app checks
The test instance restored its autosaved session, the B5 project with a video background, instead of opening the file argument, so the checks ran on that project.
- `t16-6-setup` — saved `%TEMP%\mm-c\t16-2\t16-6.montage.json` and `t16-6-newer.montage.json` (version 99); its own "open from recent" step failed because the recent menu is read at startup (fixed by restarting). `planning/app/shots/t16-6-setup.png`
- `t16-6-project` — pass: Background is the first card. Colour / Set / Picture or video write the rule, and the Advanced fields show. `planning/app/shots/t16-6-project.png`
- `t16-6-set` — pass: In order, option 2 a file, every 1 s, Skip on item 2. The resolved items are colour / base colour / colour / video. `planning/app/shots/t16-6-set.png`
- `t16-6-scene` — pass: Scene 1 Override → red; only scene 1 changes, the badge reads "Set here", and no copied overrides or unit remain. `planning/app/shots/t16-6-scene.png`
- `t16-6-quick` — pass: Quick → More options has the card with the 3 kinds and no Advanced fields. `planning/app/shots/t16-6-quick.png`
- `t16-6-readonly` — pass: the version-99 file opens with the read-only banner and Save as…. `planning/app/shots/t16-6-readonly.png`

## Manual checks needed
- Choose file… / Add files… (native dialog): the file joins the project's extra media and the rule in one Undo step.
- Ctrl+S on a read-only file opens Save as (native dialog); saving under a new name removes the banner.
- With a protected Library: a background file from a locked folder shows "(locked)" and the warning; in strict mode a protected video background shows "Preview unavailable in strict mode".
- An inserted scene (title card): its Background card hint, and setting a colour updates the card colour.
- Per-item own file / own filter / shift controls and the nested filter / transition / preset editors on a background; general layout and feel of the card.
