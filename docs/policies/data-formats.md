# Data format versioning policy (PQ-2)

Three kinds of stored data, three rules.

## 1. Durable user data (projects, profile settings, library index, MIDI/DAW data, journals)
- Carries a `formatVersion` (or `version`) and, where the writer is the main process, `writerVersion` (the app version that last saved it; informational only, never gates anything). Projects are stamped in `writeProjectTo` (`src/main/index.ts`).
- A file written by a NEWER format is never modified: it opens read-only where that is safe, otherwise the app shows a message naming the needed version. Examples: `Project.version` handling on open, and MIDI data (`validateMidiData`) which refuses an unsupported `formatVersion` and keeps the data unchanged.
- Unknown fields are preserved on save where the format allows (MIDI data keeps `[unknown: string]: unknown`).
- Migrations take a backup of the original first, write to a temp file, verify, then swap. A failed migration leaves the original untouched (`src/main/dataMigration.ts`).
- User data is never rolled back automatically.

## 2. Disposable caches (thumbnails, proxies, analysis caches, waveforms)
- Rebuilt, not migrated. A cache from another version may simply be discarded and regenerated. Caches never hold the only copy of anything.

## 3. Opaque third-party plugin state
- Stored verbatim as bytes with the plugin identity. Mirage never edits, migrates or interprets it; an older or missing plugin leaves the state untouched.

## Rolling project backups
- On save, `writeProjectTo` keeps the last N backups per project (setting `backupKeep`, 1-50, default 10; see `backupPolicyFor` in `src/shared/backupPolicy.ts`), stored inside the profile.
- Backup names are opaque, so no project name leaks. Protected content stays sealed: a sealed project's backup is a copy of the sealed bytes, never plaintext. Private Browsing keeps none.
- Restore (`listRollingBackups`, `restoreRollingBackupCopy` in `src/main/storage.ts`, IPC `project:listBackups` / `project:restoreBackup`) always writes a NEW file beside the project (`wx`, never overwrites) and rejects names that are not in the backup folder.
- Not yet done: daily snapshots for 7 days, the size cap, the "Restore from backup..." window and a settings control for `backupKeep`.

Tests: `test/rollingBackup.test.ts`, plus the backup-policy test.
