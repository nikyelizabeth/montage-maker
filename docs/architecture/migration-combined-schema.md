# Combined (music + video) project schema: additive plan

Status: accepted for 1.6.12 readiness (R12a-pq2-verify). Contract owner: `src/shared/montage/migrate.ts`, `src/shared/projectKind.ts`.

## Decision

Combined projects need **no new project version and no migration**. `PROJECT_VERSION` stays 4. The music side is an optional, opaque section; the video side is unchanged.

- `music` is optional. `normalizeProject` keeps it as a deep copy of the parsed JSON, never reading or rewriting it, so keys this build does not know survive open and save.
- `kinds` is derived from content (`deriveKinds`): absent for video-only, `['music']` for music-only, `['video', 'music']` for both. It is never required to open a project, and an empty music section stores nothing.
- A video-only project stays shape-identical: no `music`, no `kinds`. Nothing starts the audio service for it.
- Adding or removing the music section changes only `music` and `kinds`; every other field is exactly what the video-only project had.

## Safety gates that apply to Combined unchanged

| Gate | Where | Evidence |
|---|---|---|
| Backup before a legacy rewrite | `backupProjectFile` (`storage.ts`), called from the save path in `main/index.ts` | `test/foundations/projectCompatibility.test.ts` |
| Rolling backups, restore as a new copy | `rollingBackupProject`, `restoreRollingBackupCopy` | `test/restoreDrill.test.ts` (plain and sealed, identical hashes) |
| Protected backups stay encrypted | backups copy the sealed bytes; no plaintext written | `test/restoreDrill.test.ts`, `test/release163Gaps.test.ts` |
| Newer file refused for save | `newerFileReason` (version above `PROJECT_VERSION`, or a `requires` feature this build lacks) | `test/formatCompat.test.ts` |
| Kill mid-migrate recovery | corrupted live file restored byte-identical from the pre-migration backup | `test/foundations/projectCompatibility.test.ts`, `test/migration.test.ts` |
| Round-trip of the additive shape | `test/foundations/migration-combined-additive.test.ts` | video-only, combined, remove-music, empty-music, unknown-music |

## Rules for the Combined tasks (R13)

1. New Combined data goes **inside** the `music` section or a new optional top-level field with a `requires` stamp (`withRequires`) so older builds refuse to save over it instead of dropping it.
2. A change that cannot be additive (renamed or retyped field) needs a version bump, a `normalizeProject` step, a golden fixture for the old shape, and a backup-first test, under gate G4.
3. Never infer `kinds` from anything but content; never store it as the only record of music.

## Known gap (low)

`normalizeProject` drops unknown **top-level** keys at the current version (`v4-unknown-music.json`, `futureTopLevel`). Music-section unknowns are preserved. A newer build that adds a top-level field must also bump the version or stamp `requires`, which makes this build read-only for that file, so the drop cannot reach disk today. If Combined needs a top-level field without a stamp, preserve unknown top-level keys first (lane A, `migrate.ts`).
