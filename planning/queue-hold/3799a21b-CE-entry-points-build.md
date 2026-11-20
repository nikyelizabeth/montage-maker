# Task

Status: held (owner sign-off)
Model: opus
Agents: claude-opus
Id: CE-entry-points-build
Release: 1.6.17 (or the first release after the owner signs off; the release does not wait for it)
Lane: A
Size: large
Depends: CE-entry-points-design (done), OWNER SIGN-OFF of boards EntryHomeV1 / EntryQuickV1 / EntryStoryV1 / EntryTimelineV1 / EntryHandoffV1 (record it in planning/reports/CE-entry-points-design.md "Owner decision")
Owns: src/renderer/src/components/HubView.tsx, src/renderer/src/components/QuickView.tsx, src/renderer/src/components/Storyboard.tsx, src/renderer/src/components/StoryboardOutline.tsx, src/renderer/src/components/HeaderStudioBars.tsx, src/renderer/src/components/StoryView.tsx (new), src/renderer/src/components/EditAsSwitch.tsx (new), src/renderer/src/App.tsx (mode routing only), src/shared/types.ts (EditorMode + startMode only), src/main/settings.ts (normalise new mode only), src/shared/layoutPrefs.ts, src/shared/commands.ts (view.editAs* entries), src/renderer/src/styles.css (entry-point selectors only), test/editorMode*.test.ts, test/entryPoints*.test.ts, docs/help/video/*, planning/app/checks/entry-points.mjs, planning/reports/CE-entry-points-build.md
Must-not-touch: project format (Project/Arrangement fields), src/shared/montage/generate.ts behaviour, oplayer, export/preview pipeline, encryption/protected media
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/editorMode*.test.ts test/entryPoints*.test.ts test/commands*.test.ts test/settings*.test.ts; full npm test + npm run build before the last commit (CSS changed); harness planning/app/checks/entry-points.mjs in all 7 themes at 1366x768 + 1920x1080
Patent: none known
Common: COMMON.md

## Goal
Build the owner-approved editor entry points (owner 2026-11-12 19:24, planning/roadmap/ADDENDUM-SUITE-GAPS-2026-11-12.md "Editor entry points"): one project, one timeline (`Project.arrangement`), three ways in — Quick, Story, Timeline — exactly as the signed-off boards (planning/designs/concept/Entry*V1.png; all theme/size shots in planning/designs/concept/entry-points/). Read the "Owner decision" section of planning/reports/CE-entry-points-design.md first: any owner change there wins over the boards.

## Platform fit
- Reuses: QuickView, Storyboard/StoryboardOutline + src/shared/storyboard.ts, AdvancedView/TimelineView, HubView create cards, settings.ui.mode/startMode, layoutPrefs per mode, command registry, Dialog + segmented control from src/renderer/src/ui.
- Registers: commands `view.editAsQuick`, `view.editAsStory`, `view.editAsTimeline` (View menu "Edit as", Ctrl K, no default shortcut: Mod+1/Mod+2 belong to Properties); the switch as a studio-bar item through the shared bar registry.
- Specialised: Story view layout (outline | cards | preview + scene inspector) for Video and Music Video only.
- Tests: mode setting migration (`'advanced'` stays valid and maps to Timeline), command registry snapshot, Story card move = one undo step over the existing scene ops.
- New shared pattern? No (segmented control and dialog exist).

## Checkpoints
1. Mode model: extend `EditorMode` to `'quick' | 'story' | 'advanced'` (user-facing "Timeline" = `advanced`, no rename of stored values), `startMode` accepts it, layoutPrefs keeps one layout per mode; settings normalisation keeps old values. Done when settings/editorMode tests pass incl. a stored `'advanced'` and an unknown value -> default.
2. Edit as switch: studio-bar segmented control Quick | Story | Timeline right of the project name (Video + Music Video studios; Music keeps its own pages), View > Edit as, Ctrl K commands. Done when command snapshot test is updated and the harness shows the switch in all 7 themes at both sizes without overflow.
3. Story view: full-height Storyboard cards + outline + preview + scene inspector, view-only timeline strip; card drag/rename/add/template use the existing scene ops (one undo each). Text tab hidden unless the project has a transcript (never fake text). Done when a test proves a card move produces the same arrangement as the timeline scene move, and harness shot matches EntryStoryV1.
4. Quick hand-off: "Open in Timeline" / "Edit as Story" buttons on the view-only strip; going back to Quick after `arrangement.edited` shows the EntryHandoffV1 dialog: Keep my edits (default, no data change) / Rebuild a new cut — saved as a new version, the edited cut kept (use the existing version/snapshot mechanism; if none fits, ship only "Keep my edits" and queue the rebuild option). Done when a test proves Keep changes nothing and Rebuild never deletes the edited arrangement.
5. Home: "What are you making?" (existing create cards) + "How do you want to start?" (Quick/Story/Timeline) + "Start this way next time" (writes startMode) + Recent badge = last mode. Done when harness shots match EntryHomeV1 in all themes and creating each combination opens the right view on the same empty project.
6. Help page (docs/help/video/entry-points.md + real harness shots), tutorial step for the new journey stage, UI feature inventory, MAP; full npm test + build; UIREVIEW task queued (<prefix>1-UIREVIEW-CE-entry-points-build.md). Done when all pass with real output quoted in the report.

Commit rule: one commit per checkpoint, subject ends with `(claude-opus)`; STATE updated before each commit.

## Manager decisions
- Entry points never change project content or hide data (Quick/Standard/Pro rule); Story and Text are views over the same ops; no new engine, no new project format, no second editor.
- Codex decision (design task): no default shortcuts for Edit as (Mod+1/Mod+2 taken by Properties, commands.ts:390-391).
- Codex decision (design task): the studio pill stays the only page/studio selector; Edit as is a view switch inside the studio.
- Codex decision (design task): Back-to-Quick after edits defaults to "Keep my edits"; Rebuild always keeps the edited cut (safest: keep data).
- Codex decision (design task): Story > Text (transcript editing) is designed (EntryStoryTextV1) but is NOT part of this build; it needs the Speech pack (Whisper) and gets its own task.
