# Design: operation layer and media index (v1)

Status: design for review, 2026-11-02. Sources: `2026-11-01-ai-assistant-notes.md` (operation layer, media indexing), `2026-11-01-phase-d-decisions.md` (1.5 scope), `SECURITY.md`, D3.3b intents (`shared/intents.ts`). The notes leave scope open; this document fixes a minimal, bounded first version. Nothing here runs a model: the AI assistant, AI Enhance and user profiles come later and build on it.

## 1. What they are

**Operation layer.** One catalogue of named operations that change the project or the Library. Each has an id, a parameter schema, rules for when it is refused, a dry run that says what it would change, an undo label, and an audit record. The UI, keyboard shortcuts, scripts and (later) the assistant all call the same entry point, so validation, refusal and undo are the same for everyone. It does not replace the stores: a project operation is a recipe run through the existing `edit()` (one undo step), a library operation is a `LibraryOp` run through `runOp`.

**Media index.** A local, memory-only search index over the Library's metadata: title, file name, tags, folder names, download source, capture date, kind, size class, orientation, duration class, and machine metadata (`Asset.machine`: tags, scene labels, transcripts) when an analyser has written some. It supports ranked word search, prefix matching and `field:value` filters, and updates incrementally. No model runs in v1: the index is the place analysers will feed, and the search API is what the assistant calls.

## 2. Scope of v1 (and what is deferred)

In: operation registry + schema validator + engine (validate, policy, dry run, run, undo labels, confirmation rule, audit); 6 project operations and 5 library operations plus the read-only `library.search`; the existing UI paths `removeScene`, `setSceneLength` and `renameMedia` routed through the layer with identical results; media index with per-area partitions, signature-based incremental sync, forgetting on lock; IPC `ops:run`/`ops:plan` (library scope) and `library:search`/`library:indexStats`; Library search box understands `field:value` terms; scalability tests.

Deferred: embeddings / semantic vectors (needs the model runtime; the design leaves a per-area encrypted sidecar as the place, see 6.4); analysers that write `machine` metadata (a `setMachine` library op and its jobs); smart collections; a main-to-editor channel for project operations requested by a process other than the editor window (the assistant will need it; this layer defines the engine and the host interface it plugs into); undo of library operations across restarts (the journal is memory-only on purpose); a UI to browse the audit.

## 3. Operation layer design

### 3.1 Pieces (all pure and unit-tested unless marked)
- `shared/ops/schema.ts`: tiny strict validator (`string`, `number`, `boolean`, `enum`, `array`, `object`; each with bounds). Unknown keys, `__proto__`/`constructor`/`prototype` keys, control characters in strings, non-finite numbers and oversized arrays are rejected. Output is a fresh object (never the caller's). `describe()` returns a JSON-schema-like description for the assistant's tool list.
- `shared/ops/types.ts`: `OperationDef`, `OpEnv`, `OpOutcome`, `Effect`, error codes (fixed vocabulary).
- `shared/ops/policy.ts`: `refusalFor(def, env)`, a pure function. See 3.3.
- `shared/ops/engine.ts`: `OpEngine.plan()` and `.run()`, over two host interfaces (`ProjectHost`, `LibraryHost`).
- `shared/ops/projectOps.ts`, `libraryOps.ts`: the definitions. `shared/ops/audit.ts`: audit records and their redaction.
- Renderer `store/ops.ts` (adapter): the editor store as `ProjectHost`; a view window uses a `ViewClient`-backed host. `store/project.ts` gains `dryRun(recipe)` (extracted from `edit()` so a dry run uses exactly the same `settle`/`settlePicks` as the real edit).
- Main `ops.ts` (Electron adapter): IPC for library scope, `LibraryHost` over `runOp`, the undo journal, the security-log writer.

### 3.2 Flow of a call
`run(id, rawParams, env, {dryRun, confirmed})`:
1. Unknown id -> `unknown-operation`.
2. Policy (3.3) -> `refused:*` before any parameter is looked at.
3. Schema validation of the raw parameters (untrusted: from a window, a script or a model) -> `invalid-params`.
4. `check` against current state (the scene exists, ids are visible, ...) -> `not-found` / `not-allowed`.
5. Dry run: project operations run their recipe on a copy through `dryRun` and report patch count, areas touched and a short effect list; library operations report how many items they would touch and how many are not visible. `plan()` stops here and changes nothing.
6. Confirmation: an operation with risk `destructive` called by `assistant` or `script` without `confirmed: true` returns `needs-confirmation` with the plan. UI and keyboard callers confirm in their own dialogs.
7. Execute: project -> `host.edit(label, recipe, {coalesce})`, one undo step with the operation's label; library -> `host.apply(ops)` after recording the inverse in the journal.
8. Audit (3.4). Return `{ok, label, effects, undoable}`.

Idempotence and atomicity: a project operation is one `edit()` and changes nothing if the recipe throws (immer). A library batch is validated first; `applyOp` already refuses before mutating where it can.

### 3.3 Refusal rules (`refusalFor`, in this order)
| Condition | Result |
|---|---|
| decoy session | everything refused (`refused-decoy`); the decoy workspace has no operations |
| app locked | `refused-locked` |
| window role `worker` or `monitor` | `refused-window` (monitors never edit; workers never act) |
| window role `workspace` (view) | project operations are allowed only through intents (the view host computes patches and sends them; the editor stays authoritative); library, app and job operations refused (`refused-window`) |
| library operation while the Library section lock is closed | `refused-section` |
| project operation while the project is locked | `refused-locked` |
| operation not available to the caller kind (`assistant` may call only operations flagged `assistant: true`) | `refused-caller` |
Items of locked protected areas are never visible to operations: library `peek` and `apply` only see unlocked areas, so ids of locked items are reported as "not visible" without saying whether they exist. The same message is used for a wrong id and a locked item.

### 3.4 Audit and redaction
The log is the existing encrypted security log (`securityLog.ts`; app-lock only; the log has no readable file without the key). Two new kinds: `op-run`, `op-refused`. Detail is a fixed word derived from the operation id (`scene-remove`, `library-set-title`; each at most 24 chars and in a table in `audit.ts`, so a new operation cannot add free text) and, for refusals, the code is carried in `method`-free form as a second word is not allowed by the existing format: refusals use detail `refused-<code>` words from the fixed code table. Never logged: parameters, ids, names, titles, tags, paths, counts of items. Only calls by `assistant` and `script` are logged (UI and keyboard edits would flood the log; they are already the user at the keyboard). A call that was only planned (dry run) is not logged. Pending-while-locked behaviour is the existing one. The `OpOutcome` returned to the caller carries counts and labels (the user's own data, to the caller who asked); the audit record never does.

### 3.5 Undo labels
Project operations use the label a UI path used before, so the Undo button reads the same (`Remove title card (-3.0 s)`). Library operations have labels too (`Rename 3 items`) and a memory-only journal of the last 50 inverse batches built from the items' prior values (`setTitle` grouped by prior title, `setFavorite`, `addTags`/`removeTags`, `moveAssets`). The journal is cleared on lock, decoy, Library switch and quit, and is never written. It holds titles, which may belong to protected areas, so it must not outlive the area's unlock: entries record their domains and are dropped when any of them locks.

## 4. Operations in v1
Project (recipe over `Draft<Project>`, shared primitives from `shared/montage`): `scene.remove`, `scene.setLength`, `scene.move`, `clip.remove`, `media.setTitle`, `media.setDuration`.
Library: `library.setTitle`, `library.setFavorite`, `library.addTags`, `library.removeTags`, `library.moveToFolder` (all with `ids` capped at 1,000 and fields capped like `applyOp`'s own cleaners), and read-only `library.search`.
`risk`: `scene.remove`, `clip.remove` are `destructive`; the rest `edit`; search `read`.

## 5. Routed UI paths (no behaviour change)
`store/scenes.ts` `removeScene` and `setSceneLength`, and `store/titles.ts` `renameMedia`, call `runProject()` of the layer with `caller: 'ui'`. Same recipe function, same label, same coalesce key. `test/ops.test.ts` runs both the layer and the direct primitive on the same project and asserts equal projects, equal labels and one undo step.

## 6. Media index design
### 6.1 Structure
`shared/mediaIndex.ts`, pure. `MediaIndex` keeps one **partition per area** (`''` = unencrypted index, otherwise the area id). A partition holds `docs` (id -> signature + term list) and an inverted map `term -> Map<docId, weight>`. Terms come from a tokenizer (lowercase, Unicode letters/digits, split on others, 2..40 chars, max 120 terms per doc, machine text capped at 20,000 characters per asset). Field weights: title 3, tag 2.5, machine tag/scene 2, folder 1.5, file name 1.5, source 1, transcript 0.5. Facet terms are synthetic and filterable: `kind:video`, `orient:portrait`, `res:4k`, `dur:short`, `year:2024`, `month:oct`, `fav:yes`, `audio:yes`, `tag:<tag>`, `in:<folder name>`.
### 6.2 Query
`parseQuery(text)` -> `{words, filters}`. Plain words: AND across words, the last one also matches by prefix (typing a word). `field:value` terms are filters (AND). A bare `field:` that names no known field is treated as a plain word. Results are ranked by summed weight, ties by id, limited (default 200, max 1,000), and carry the matched fields (for "why this result"). Pure numeric filters `dur>30`, `dur<10` (seconds) are also understood.
### 6.3 Incremental updates and scale
`sync(partition, docs[])` compares a per-doc signature (version, title, tags, folder, favorite, machine length, ...) and re-tokenises only changed docs; docs missing from the new list are removed. Cost per sync is O(n) signature compares and O(changed) index work. Targets (tests): 100,000 docs build in a few seconds, a typical search in tens of ms, a 1% update in well under a second, memory proportional to terms (the 120-term cap bounds a doc).
### 6.4 Protected media
- The index holds **no persisted data of its own**: it is rebuilt from the Library's per-area indexes (already encrypted for protected areas). Machine metadata lives inside the owning asset record, therefore inside the owning area's encrypted index. Nothing about protected items is written anywhere else, so there is nothing to encrypt, lock or wipe separately.
- Partitions exist only for areas whose key is held. A sync that no longer sees an area (locked) deletes its partition. The app lock, the decoy, a Library switch and quit call `forgetAll()`. `search()` also filters again by `keyring.isUnlocked` at query time, so a lock that has not yet synced cannot leak. Neutral labels of locked areas are never indexed.
- Search never takes a partition list from the caller; scope filters (`plain` / `protected`) only narrow what is already allowed. Results are asset ids plus score and matched fields; the renderer maps them to the snapshot it already holds (which excludes locked areas).
- Future embeddings: stored per area as an encrypted sidecar (AES-GCM under the area key, same format as the area's index file), loaded when the area unlocks, dropped when it locks. Not built in v1.
- Limitation: while unlocked, the terms of protected items are in the main process's memory in plain form (as the decrypted index is). Same trust level as the unlocked index (SECURITY.md "Same-account programs"). Memory is not zeroed on lock (JS strings); partitions are dereferenced.
### 6.5 IPC surface
Added (all through `handle()`, so locked/decoy/section-lock rules apply; none is in `VIEW_READ_INVOKE`, so views are refused by default):
- `ops:describe` -> operation list (ids, titles, schemas, risk) - no data.
- `ops:plan`, `ops:run` (`{id, params, caller, confirmed}`) for library-scope operations. The main process derives the environment itself (sender role, lock, decoy, section) and ignores any env from the window. Project-scope ids are answered `wrong-process` (they run in the editor).
- `library:search` (`{text, limit, scope}`) -> hits; `library:indexStats` -> `{docs, plain, protected}` counts of what is visible. Named `library:*` so the Library section lock covers them. In a decoy session `library:search` answers `[]` and `library:indexStats` zeros.
Request sizes are bounded (text 300 chars, ids 1,000, limit 1,000).
### 6.6 UI hook
Library search box: when the text contains a recognised `field:value` term the Library view filters with a renderer-local `MediaIndex` built from the snapshot it already holds (no new IPC, no new exposure). Plain words keep today's substring behaviour untouched.

## 7. Threats and answers
| Threat | Answer |
|---|---|
| Compromised/prompt-injected caller sends crafted params | Strict schema, caps, refusal before parsing, no free-form paths, no file operations in v1 |
| Assistant acts while locked / in decoy | Policy and `handle()` both refuse; main derives env itself |
| Window lies about being the UI to avoid audit/confirmation | Main-side env; `caller` only affects audit and confirmation; the assistant will not be a renderer (its own channel, later) |
| Protected metadata leaks through the index, audit, undo journal | Partitions follow keys; audit has no params; journal dropped with its areas |
| Large library stalls main | Sync does signature compare in one pass and yields per 5,000 docs; search is synchronous but bounded (limit, per-doc term cap) |
| Race: lock during a sync | Sync checks `isUnlocked` per partition when committing; stale commits are discarded |
| Library op while another is moving the Library | `runOp` already returns the maintenance error |

## 8. Plan (up to 4 commits)
1. Design doc + schema, types, policy, audit, engine + tests.
2. Project operations, store `dryRun`, adapter, routed UI paths + tests.
3. Media index + sync/forget + scalability tests.
4. Library operations + journal, IPC/preload, search box hook, HANDOFF/CHECKLIST, full test/typecheck/build, in-app check, QA.

## 9. Senior review (once, 2026-11-02): blockers applied
1. **Audit must not evict security history.** `op-run`/`op-refused` are added to `LogKind` and `KINDS`; identical consecutive op entries fold into one counted entry; `prune` evicts `op-*` entries first; the logger drops op entries beyond 20 per minute. Detail words are checked against the 24-char rule in a test.
2. **No decoy or locked-state logging.** Op entries are never written in a decoy session, and never to the pending list while locked (a locked call is refused and not logged). Only refusals after the lock checks (`refused-caller`, `refused-window`, `refused-section`) are logged, and only for `assistant`/`script`.
3. **Locked areas.** `openIndexes()` is not filtered by `isUnlocked`. The `LibraryHost` filters it (`!domain || isUnlocked(domain)`) for peek, apply and index sync; a test uses a locked area whose index is still open. Error text for a wrong id and a locked item is identical.
4. **`caller` is not trusted.** It is removed from the IPC payload: windows are always `ui`. `assistant`/`script` callers and `confirmed` exist only for main-internal callers (the future assistant channel). No library operation is destructive in v1.
Recommendations taken: `library:search`, `library:indexStats`, `ops:describe` get neutral decoy replies, `ops:plan`/`ops:run` stay refused in a decoy; index sync is debounced and uses a generation counter checked at commit; postings use integer ordinals, 120 terms per doc, transcripts are not in the inverted map in v1 (kept as capped text, matched only by `contains` on request: deferred); prefix lookup uses a sorted term array; search has a result and time budget; journal entries drop when their areas lock; dry-run parity test; `ops:*` and `library:search` are not in `VIEW_READ_INVOKE` (test); renderer-local index is disposed with the snapshot.
