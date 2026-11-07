# Crash-recovery drills (RH-1)

`npm run drill:crash` kills the real save / journal / recording / render / backup / migration code at seeded points and checks
that the data reopens whole. Everything runs in `%TEMP%\mm-drill-*` folders that are deleted afterwards; no real data is touched.

- `npm run drill:crash` — fixed seeds 1..12, both crash models, about 15 s (175 cases). Exit code 1 on any failure.
- `npm run drill:crash -- --long` — 40 random seeds per scenario and model (about 40 s); prints the seed range.
  For stabilization releases. Replay a failure with `-- --base <first seed> --seeds <n>`.
- `-- --scenario <name>` runs one scenario. Every failure line prints scenario, mode, seed and crash op.
- `node --import ./test/ts-hooks.mjs --test test/drill/drill.test.ts` — small fixed run as a test (not part of `npm test`'s glob).

## How it works
`scripts/drill/faultFs.ts` is installed in a child process and wraps the mutating calls of `node:fs/promises`
(`open`, handle `write`/`writeFile`/`sync`, `rename`, `rm`, `mkdir`, `writeFile`, `copyFile`) and `createWriteStream`.
Each call is one numbered op. A counting run finds a scenario's op total; each seed picks an op, and the child dies there
(`process.exit`, so no `catch`/`finally` runs). Models:

| Mode | What survives |
|---|---|
| `kill` | Everything handed to the OS. The crashing write may be torn (a seeded prefix lands). |
| `power` | As `kill`, but every byte not yet `fsync`ed is cut back to a seeded length between its last synced length and its written length. |

Not modelled: directory-entry durability (a rename/create counts as durable once it returned), disk-controller reordering, bit rot.

After the crash the parent "reopens" the data with the app's own readers and checks it against deterministic content
(digests, expected samples, hashes). The child reports completed operations through an acknowledgement log written outside the
fault model; the validators require everything acknowledged to have survived. The only permitted loss is the single write in
flight (the autosave window).

## Scenarios (`scripts/drill/scenarios.ts`)
| Name | Real code under test | Checked after the crash |
|---|---|---|
| `project-save` | `writeAtomic` (project file + autosave, 4 versions) | valid, digest matches, version ≥ last acknowledged and ≤ in flight |
| `journal` | `writeJournal` / `readJournal` | readable, whole entries, version ≥ last acknowledged |
| `recording` | `RecordingStore` begin / write (fsync per block) / finish | recovery scan clean, every acknowledged frame readable and bit-exact, finished take says `stopped` |
| `render-output` | `plainSink` (`.part` + fsync + rename) | final name holds the complete file (hash) or nothing; acknowledged commit survives |
| `library-backup` | `backupLibrary` | source untouched; any completed-looking backup reads, and verifies (kill) or is caught by `verifyBackup` (power) |
| `library-create` | `LibraryStore.create` / `saveManifest` / `saveIndex` | no library, or one that reopens |
| `data-migration` | `runDataMigrations` with an incompatible step, then a relaunch | files whole, version never ahead of data, any backup with a manifest matches its hashes, relaunch finishes the migration with no item lost |

Sensitivity check (done once): removing `fh.sync()` from `writeAtomic` makes `project-save` fail 12 of 12 power-loss seeds
(truncated JSON) while `kill` stays green, so the power model does detect a missing fsync.

## Findings (RH-1 first run, 2026-11-06)
1. **Fixed — migration backups were not durable.** `makeBackup` in `src/main/dataMigration.ts` copied files with a plain
   `writeFile` (no fsync) and then wrote a manifest holding their hashes. After a power cut the manifest could exist while the copies
   were short, so the backup meant to undo a failed migration could not be restored (`restoreBackup` would refuse it as damaged).
   Now written with `writeAtomic`. Seen in 9 of 12 `power` seeds before the fix, 0 after.
2. **Open, minor — an empty recording take looks "damaged".** If the process dies inside `RecordingStore.begin()` (after the take
   folder or an empty `t0.mmrec` exists, before any audio was accepted) the take stays in the recovery list with
   "The recording file header is damaged" or a missing track file; `readTrack` throws `ENOENT` for the file-less case.
   No audio is lost (none was accepted), and `scan()` does not crash. Suggested follow-up: `begin()` should remove its folder on
   kill-recovery, or `scan()` should drop takes with no accepted audio. Not changed here (recording-safety code).
3. **Open, accepted — library backup copies are not fsynced.** `copyChecked` streams copies without `fsync`, then renames the
   `.partial` folder. After a power cut a backup can look complete but hold short files. `verifyBackup` always catches it (the drill
   requires that), so the damage is detected, never silent. Optional hardening: fsync each copy before the final rename.

## Not covered yet
- Encrypted (protected) variants of the same writes (same `writeAtomic` path; keys are not needed to test the file-level behavior).
- `storage.ts` app-file backup rotation (`writeBackup`, keeps 30): imports Electron, so it cannot run in the child. Its rename/prune
  logic is the same `writeFile` + `rm` pattern; a future refactor moving it Electron-free would let a scenario cover it.
- Real FFmpeg export kill (the `.part.mp4` rename in `render.ts` needs the full app); `render-output` covers the same protocol on the audio sink.
