# UX-never-lose-work (3464) — report
Agent: Claude
Result: partial (follow-up: planning/queue/3464b-UX-never-lose-work-wiring-ui.md)

## Checkpoint 1: audit (existing code)
| Area | What exists | Gap |
|---|---|---|
| Session autosave (all apps share one `session` app file) | `writeSession` (src/main/projects.ts:200) via `writeAppJson`/`writeAtomic` (tmp + fsync + rename, src/main/atomic.ts); protected project sessions sealed; renderer debounce with flush (`debouncedSave.ts`) | interval not a setting; recovery not offered in UI; session is single (no per-project history) |
| Project file save | `writeProjectTo` (src/main/index.ts:658): refuses to overwrite newer-format files, legacy backup, rolling backup | no snapshot kinds, no in-place restore |
| Rolling backups (PQ-2) | `rollingBackupProject`, `listRollingBackups`, `restoreRollingBackupCopy` (storage.ts:126-217), retention `planBackupRetention`, setting `backupKeep`; tests rollingBackup/restoreDrill | min 5 min gap; restore only as a new copy; no names/labels |
| Crash notice | `beginRun` + `CrashNotice.tsx` says last session ended unexpectedly | no "We recovered <project>" with Open/Compare/Discard |
| Recording recovery | CrashNotice text says interrupted recordings are offered on project open | not re-verified this session |
| Last committed state | autosave goes to `session`, never to the project file, so a save is the only writer of the committed file | needs an explicit test of recovery paths (queued) |

Per-app: video/music/combined/image/docs share the one session + project-file path above; no per-app autosave was found.

## Checkpoint 4 (core, partial): snapshots module
- `src/main/snapshots.ts`: byte-verbatim snapshots (sealed stays sealed, caller can seal plain bytes), kinds save/hourly/before-operation/manual/before-restore, label sidecar (names carry no project text), `listSnapshots`, `pruneSnapshots` (never manual/before-restore), `hourlyDue`, `restoreSnapshot` (copy-forward: snapshots current file first, atomic replace, refuses foreign/traversal ids).
- Not yet wired into `writeProjectTo`, IPC or UI (see follow-up).

## Checkpoint 5 (file level)
`test/snapshots.test.ts`: killed-during-save leftover temp, failed write (target is a folder / missing folder) leaves last committed file and removes temp, truncated file restored from snapshot with the truncated bytes kept, copy-forward restore and undo.
Real output: `node --import ./test/ts-hooks.mjs --test test/snapshots.test.ts` -> tests 10, pass 10, fail 0. `npm run typecheck` -> no errors.
Read-only-folder and real disk-full are approximated by write errors (folder target, missing parent); not run on a real full disk.

## Not done (in follow-up 3464b)
Wiring, IPC, panel + help page + screenshots, recovery banner, autosave interval setting, recovered-recording label tests, FC2 suite, full npm test/build.
No UI changed, so no screenshots. Full `npm test`/`build` not run (not the last commit of the task).
