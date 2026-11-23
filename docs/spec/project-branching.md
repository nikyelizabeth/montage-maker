# Project branching — written design

**Release:** 1.8.4  
**Companion report:** `planning/reports/VAR-contract.md`  
**Also covers (same review):** `docs/spec/linked-variations.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed `4966-BRANCH-design-merge-model`, owner addendum 2026-11-11 (`ADDENDUM-OWNER-DAW-EXTRAS`)  
**Owner ask:** named alternative (mix / arrangement / instrument choice) of the whole project; no media duplication; switch; A/B compare; history; merge selected changes with a clear conflict view; encrypted; undoable.

## Axes (variations vs branches)

| Axis | Role |
|---|---|
| **Branch** | Point-in-time alternative of the **whole** project document (mix / arrangement / instrument choice) |
| **Variation** | Permanent derived **deliverable** overlay on the active branch’s master |

**Interaction (safest, first cut):** variations **follow the active branch** — they live inside the active branch document in the project file. Deep “variation-of-a-branch” product UX → `90-DEFERRED`.

## Storage (amended after senior-engineer review)

### Branch heads — inside the sealed project (not the snapshot folder)

| Rule | Detail |
|---|---|
| Where | Additive optional field(s) in the **same** encrypted project file (same pattern as variations) |
| Media | By **id reference** only — never copy media files |
| Migrate | Explicit copy in `normalizeProject`; stamp `KNOWN_FEATURES` / `deriveRequires`; no `PROJECT_VERSION` bump; leave absent until first branch |
| Protected | Branch names and heads stay **inside the envelope** — never in plaintext snapshot `.label` sidecars |
| Never | A content-addressed blob directory as a second store (cross-profile equality oracle risk) |

### Snapshots — safety copies only (reuse, do not fork)

Existing APIs remain the **pre-merge / pre-switch** safety net — **not** the living branch database:

| Symbol | Path | Use for branching |
|---|---|---|
| `snapshotProject` | `src/main/storage.ts` | `before-operation` safety copy |
| `createManualSnapshot` / `listProjectSnapshots` / `restoreProjectSnapshot` | `storage.ts` | User history / recovery UX may list sealed snapshots; not the branch head store |
| `snapshotDirFor` | `storage.ts` | Existing snapshot directory |
| `createSnapshot` / `restoreSnapshot` / `pruneSnapshots` | `src/main/snapshots.ts` | Immutable whole-file copies; prune deletes auto kinds; **manual snapshots cannot be updated** |
| `rollingBackupProject` / `restoreRollingBackupCopy` | `storage.ts` | Backup before merge/switch |
| `SnapshotKind` / `SnapshotInfo` | `src/shared/snapshotTypes.ts` | Existing kinds only |

**Why not store living branches in the snapshot folder:** `createSnapshot` is an immutable whole-file copy; `pruneSnapshots` deletes auto kinds; `.label` sidecars are plaintext (branch names would leak on protected projects); `sealPlainSnapshots` only seals files matching the snapshot name.

### Apply path

Merge/switch: one in-memory `edit()`, then one existing atomic save (`writeAtomic` / `writeProtectedProject`). Kill or lock **before** that save leaves the file unchanged. If the key is gone, discard the in-memory result and write nothing.

## Merge model (per-item three-way)

| Piece | Spec |
|---|---|
| Base | Branch point (common ancestor document) |
| Units (this cut) | Arrangement items with **stable ids**: track, clip, mix setting where referenced by id |
| Units (deferred) | Opaque `music` blobs, plugin chains as JSON three-way — keep byte-for-byte today; a generic JSON merge would drop unknown music fields |
| Plan | `planMerge(base, ours, theirs) -> plan` with dependency refusal + reason (clip needs its track/source) |
| Apply | Apply selected units; conflicts via **shared** `src/shared/conflicts/` (owned by VAR-core) |
| Auto-resolve | **Never** |
| Undo | Whole merge = **one** undo step via `edit()` |
| Size bound | Document a 200-clip project bound in BRANCH-core README (whole-document branch heads; media by reference so media size is unchanged) |

### Diff kinds (fixtures)

`added` / `removed` / `changed` / `moved` for tracks, clips, and id-referenced mix settings.

### Failure / rollback

| Failure | Behaviour |
|---|---|
| Lock mid-merge / mid-switch | Project file unchanged |
| Kill mid-apply | No partial write; recover from before-operation snapshot + rolling backup |
| Dependency missing | Refuse unit with reason; do not apply dependents |
| Conflict | Surface via shared conflict model; user resolves explicitly |
| Delete branch | Never deletes media / sources / keys; **main** undeletable |

## A/B compare contract

- Preview sides call the same document load as switch (active branch head).
- Export from a side uses the same document (or pinned job project) — no second player/export path.
- Labels/names in UI come from sealed project fields, never from plaintext `.label` files for protected projects.

## Size estimate (200-clip project)

| Approach | Estimate |
|---|---|
| Branch head = sealed project document (arrangement + refs) | Roughly one project JSON size per branch (~few MB class for metadata; **media unchanged**) |
| Living heads in snapshot folder | Rejected (prune, plaintext labels, second-store risk) |
| Content-addressed per-item deltas | Deferred optimization; not required for first cut |

## Modules — reuse / extend / new

| Module | Verdict |
|---|---|
| `storage.ts` / `snapshots.ts` / `snapshotTypes.ts` | **reuse** as safety + recovery only |
| `migrate.ts` | **extend** (explicit branch-field copy + requires stamp; shared with VAR-core) |
| `projectFile.ts` | **reuse** seal/open |
| `history.ts` | **reuse** — session undo does **not** span a branch switch (reload); recovery = before-operation snapshot + rolling backup |
| `src/shared/conflicts/` | **reuse** (owned by VAR-core) |
| `src/shared/branches/` | **new** (model, diff, merge, README) |
| `src/main/branches.ts` | **new** — project-file persistence; calls snapshot APIs only for safety copies |

## Acceptance owned by downstream Ids

| Acceptance | Owner Id |
|---|---|
| Branch store in project file, diff, planMerge/apply, safety snapshots | **BRANCH-core** |
| Switcher, history, A/B, selective merge UI | **BRANCH-UI** |
| Shared conflict model | **VAR-core** (BRANCH consumes) |
| Help honesty | **VAR-help-tutorials** |
| Variation-of-a-branch deep UX | **90-DEFERRED** |

## Senior-engineer review (once, 2026-11-22)

**Verdict:** approve-with-changes (same review as linked-variations).  
**Agent:** Cursor (lane B); reviewer model: grok (Sonnet weekly usage exhausted for Task tool).

### Accepted findings (binding for BRANCH-core)

1. **Reject** living branch database in the snapshot folder; **accept** snapshots only as pre-op safety copies.
2. Branch heads inside the sealed project (additive field + requires).
3. Per-item three-way for arrangement items with stable ids; **reject** opaque music/plugin three-way this cut.
4. Shared conflict model; variations follow active branch.
5. Protected names never in `.label` sidecars.

### Deferred risks (HANDOFF)

- Branch switch reloads a document: session undo does not span it; recovery is before-operation snapshot + rolling backup.
- Music/plugin selective merge depth later.
- If BRANCH-* overruns measured bounds → split candidate **1.8.4c** (`90-DEFERRED.md`); keep shared conflict model.

### Manager decisions

| Decision | Review |
|---|---|
| Branches reuse sealed snapshots | **Reject** as branch DB; **Accept** as pre-op safety only |
| Per-item three-way merge | **Accept** (arrangement / stable ids); opaque music deferred |
| Shared conflict model | **Accept** |
| Variations follow active branch | **Accept** |
| No automatic overwrite | **Accept** |
| Media never duplicated | **Accept** |
