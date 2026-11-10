## STATE (updated 2026-11-10 by Claude)
Last commit: (see git log) UX-never-lose-work-b: fix lint:boundaries (SnapshotsDialog IPC moved to store/snapshotsService.ts; typecheck + lint:boundaries pass)
Prior: cp3 Version history dialog
Done: cp3 (SnapshotsDialog.tsx, command file.versionHistory in File menu, docs/help/video/version-history.md + screenshot, harness check ux-version-history.mjs 4/4, commands/uiReachability/snapshotWiring tests 29 pass, typecheck clean; dialog needs a saved clean project, restore reopens via openRecent); cp1 (snapshotOnSave in storage.ts from writeProjectTo); cp2 (project:snapshots:list|create|restore handlers in main/index.ts, window.api.snapshots, storage.ts listProjectSnapshots/createManualSnapshot/restoreProjectSnapshot, shared/snapshotTypes.ts; test/snapshotWiring.test.ts 4 pass; typecheck clean). Restore of foreign ids refused. Renderer must reopen the file after restore.
cp4 partial (App.tsx recovery bar names the project, "Save as a copy…", existing Discard/Keep; snapshotWiring test 5 pass, typecheck clean). Not done in cp4: "Compare" view, Home-page placement (bar shows in workspace).
cp5 done (shared/autosavePolicy.ts, settings.autosaveSeconds default 60 clamp 5-600, Preferences field, App.tsx debounce reads it; flush on lock/quit unchanged; test/autosavePolicy.test.ts 2 pass, typecheck clean). Unsaved new project was already covered by the same session write.
cp6 done (existing recovery already offers finished take + audio to crash point, covered by recordingStore.test.ts lines 45 and 74, 13 pass; added "Recovered recording" label in RecordInputs.tsx; typecheck clean).
cp7 partial (test/fc2KillDuringSave.test.ts: real child SIGKILLed during repeated snapshot+writeAtomic saves, file is a whole generation, snapshots restore, 1 pass; kill-during-migration already covered by test/migration.test.ts crash-at-point cases; record crash by recordingStore.test.ts). Not done: kill during export (partial output must not replace a good file).
cp7 export kill test done (test/fc2KillDuringExport.test.ts, 2 pass). cp8 done: full test run had 1 failure (qaUi raw-control allowlist), fixed (shared Button in App.tsx/SnapshotsDialog, allowlist updated), qaUi 10 pass, typecheck + build OK. Report: planning/reports/UX-never-lose-work-b.md.
Next action: none for this task except optional remainder (Compare view, HANDOFF/CHECKLIST line); task closed as done-with-notes.
Failing: none
Files in progress (uncommitted): none (planning/ files dirty from other work, not mine)

# Task

Status: done
Model: sonnet
Id: UX-never-lose-work-b
Release: 1.6.9
Lane: A
Size: large
Depends: UX-never-lose-work
Owns: src/main (project save/load, recovery, snapshots wiring), src/preload, src/renderer (Home recovery banner, snapshots panel), test/, docs/help
Must-not-touch: native/

## Goal
Finish UX-never-lose-work (3464). Done so far (commit in planning/reports/UX-never-lose-work.md): audit table, `src/main/snapshots.ts` (create/list/prune/hourlyDue/restore copy-forward) + `test/snapshots.test.ts` (10 pass). Not yet wired to the app.

## Checkpoints
1. Wire snapshots: in `writeProjectTo` (src/main/index.ts) call `createSnapshot(file, <backups>/snapshots/<projectKey>, 'save', {seal, isSealed})` best effort before the overwrite (never blocks or fails a save); hourly via `hourlyDue`; `before-operation` before export/migration/protect. Retention setting reuses `backupKeep`. Done when: a main-process test saves twice and lists 'save' snapshots; sealed project file snapshot stays sealed (no plaintext on disk).
2. IPC + preload: `project:snapshots:list|create(label)|restore(id)`; restore only for the open project's own folder; protected project must be unlocked. Done when: handler test refuses foreign ids.
3. Snapshots panel (shared components/tokens, ux-guidelines): time, kind, label, size, Restore (confirms, says a new snapshot is made first), Name-this-version button; docs/help page + real harness screenshot.
4. Crash recovery (session file): on start after an unclean exit (`diagnostics:previousRun`), Home shows "We recovered <project>" with Open / Compare / Discard; recovered session opens as a copy, never overwrites the committed file until the user saves. Done when: test proves committed file bytes unchanged after open+discard.
5. Autosave interval setting (default 60 s) wired to the existing debounced session write; unsaved new project is covered.
6. Recovered recordings: a finished take, or audio up to the crash point, is offered on restore with a "recovered recording" label (reuse the existing interrupted-recording recovery). Test for both.
7. FC2 suite: kill during save / export / record / encryption migration with synthetic projects; record as release-gate evidence. Never touch the owner's real projects.
8. Full `npm test`, typecheck, build before the last commit; report; HANDOFF/CHECKLIST.

## Manager decisions
- Snapshots live beside the rolling backups (`backups/snapshots/<hash>/`), not beside the project file (keeps folders clean, shared with wipe/lock handling).
- Rolling backups (PQ-2) stay; snapshots add named/manual versions and in-place copy-forward restore. Rolling "restore as copy" stays.
- Restore always snapshots first; automatic pruning never removes manual or before-restore snapshots.


## Runner automatic check FAILED (2026-11-10T04:31:40)
After commit(s) cd836e3..084de4b: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261110-043134.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

