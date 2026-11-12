# Project compatibility (Foundations Stage 1 — verify)

**Status:** verified corpus + tests (FC1-project-compatibility), 2026-11-10.  
**Scope:** schema versions still supported, migrate oldest→current, backup-before-migrate, preserve-unknown (music), never overwrite the only copy. **Verify-first; no graph-format cutover.**  
**Related:** `src/shared/montage/migrate.ts` (`PROJECT_VERSION`, `normalizeProject`, `isLegacyProject`, `newerFileReason`); `src/main/storage.ts` (`backupProjectFile`); `src/main/index.ts` `writeProjectTo`; `planning/replan/FOUNDATIONS-PLAN.md` §1.1; `test/fixtures/projects-golden/`; `test/foundations/projectCompatibility.test.ts`.

## Supported on-disk versions

| Version | Role | Golden fixture |
|---|---|---|
| 1 | Oldest load path (legacy session shape; arrangement generated on open) | `test/fixtures/projects-golden/v1-legacy-session.json` |
| 2 | Pre-arrangement save shape | `test/fixtures/projects-golden/v2-legacy-session.json` |
| 3 | Saved format with optional stored arrangement; clip/scene filters upgrade into v4 effect scopes | `test/fixtures/projects-golden/v3-with-arrangement.json` |
| 4 | Current writer (`PROJECT_VERSION`) | `test/fixtures/projects-golden/v4-current.json`, `v4-unknown-music.json` |

Writer constant: `PROJECT_VERSION = 4` in `migrate.ts`. Features stamped into `requires` for notes/markers/keyframes/speed (`KNOWN_FEATURES`). A file with `version > PROJECT_VERSION` or unknown `requires` entries opens **read-only** (`newerFileReason`); it is never saved over.

## Backup before migrate

On save (`writeProjectTo`): if the on-disk file is missing/unreadable, **legacy** (`isLegacyProject` → `version` absent or `< PROJECT_VERSION`), or the music section needs migration, the app calls `backupProjectFile` **before** rewriting. Flat backups live under `<userData>/backups/` (timestamp + generic label; never the project name). Rolling backups are additional (`rollingBackupProject`).

**Invariant:** the pre-migration backup retains the **original bytes** of the project file. Recovery after a kill mid-write = copy backup bytes back over the live path (never delete the last-good copy first).

## Preserve-unknown

| Layer | Behaviour today | Evidence |
|---|---|---|
| Music section (opaque / forward fields) | Deep-copied on load; unknown keys survive migrate+save shape | `v4-unknown-music.json` + foundations test |
| Project top-level unknown keys | **Dropped** by `normalizeProject` (constructs a known-field object) | Same fixture: `futureTopLevel` absent after open — **documented gap** (lane A follow-up if Stage 1 requires full top-level retention) |
| Newer-than-known whole file | Read-only; bytes not rewritten by save-over | `newerFileReason` + `formatCompat.test.ts` |

Stage 1 does **not** cut over to a new graph format. Preserve-unknown for music (and opaque plugin state inside music) is the binding contract proven here.

## Kill mid-migrate / recovery

Harness (unit): write golden bytes → `backupProjectFile` → corrupt/truncate live file → assert backup hash unchanged → restore backup → `normalizeProject` succeeds at `PROJECT_VERSION`. Complements `test/restoreDrill.test.ts` (rolling + pre-migration hashes, incl. sealed).

## Critical-path impact

Hardening only: corpus + tests + this doc. No product-scope expansion, no encryption/key format change, no graph migration. Required before irreversible format changes; blocks silent data loss on upgrade.

## What Stage 1 must not do

- Overwrite the only copy of a project during migrate.
- Quarantine recovery / encryption / protected-media tests.
- Treat top-level unknown drop as a silent PASS — keep it listed until a lane A migration-code task lands (if required).
- Cut over to CIR / new graph schema in this stage.
