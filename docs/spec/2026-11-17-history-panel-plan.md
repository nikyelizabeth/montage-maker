# Session History panel (TL-history / E7)

Status: **bounded patch plan** (lane B, 2026-11-17). Extends the existing E7 History panel; do not rebuild. In-app verification, session-boundary tests, help and harness are the remaining slice.

Related: `docs/roadmap/TL-TRACEABILITY-1.8.1.md` (E7), `src/shared/history.ts`, original E7 text in `planning/CODEX-TASK-B.md` (Preservation / E7-history-panel). Depends evidence: `4843-TL-audit-contract` done; manager activated TL-history as ready on lane B.

## 1. Audit — symbols that already exist (reuse; do not duplicate)

| Concern | Symbol / file | Status |
|---|---|---|
| Shared history shape | `src/shared/history.ts` — `HistoryStepInfo`, `HistorySnapshot`, `HistoryLocation`, `HISTORY_MENU_LIMIT` | **found** |
| Named undo steps + times | `store/project.ts` `edit(label, …)` → `Step.label` / `Step.at`; `getHistory()` | **found** |
| Op-batch labels | `store/ops.ts` `applyProjectOps` → `store.edit(g.batch.label, …)` (one undo step per batch) | **found** |
| Jump to step | `jumpTo(stepId)`, `historyStep`, `jumpHistory` in `historyPanel.ts` | **found** |
| Grey redo branch | `HistoryPanel.tsx` `kind === 'redo'` → `is-redo`; CSS `.history-step.is-redo { color: var(--muted) }` | **found** |
| Dockable / pop-out | `PANELS` includes `'history'`; `PopOutButton id="history"`; `ViewApp` → `HistoryBody` → `<HistoryPanel windowed />`; `edit.history` focuses pop-out when detached | **found** |
| Session-only stacks | `past` / `future` are module locals in `project.ts`; never on `Project` / `SessionData` | **found** |
| Clear on document replace | `load()` zeroes `past`/`future`/`viewHistory`; `lockWorkspace` → `store.load(empty…)` | **found** |
| Detached windows on load | `App` `store.onLoad` → `workspace.projectLoaded` → main `dockAll()` | **found** (wiring outside Owns) |
| Protection outside undo | `ProjectState.protection` kept out of Immer patches; comment at `project.ts` | **found** (no dedicated test yet) |
| Command / menu | `edit.history` “Undo history…”, Edit menu + Command Search | **found** |
| Unit tests | `test/historyPanel.test.ts` — list/jump/redo/clear-on-edit/location/unknown id | **found** |
| Panel open UI state | `historyPanel.ts` `setHistoryOpen` / `useHistoryOpen` | **found** — close-on-boundary owned by TL-history-b (below) |
| Help page + COVERAGE | — | **not found** (only File → Version history) |
| In-app harness / shots | — | **not found** |
| MAP inventory mention | history modules not called out in MAP area text | **gap** (regen after CP2) |

### Tests already covering history (regression — keep)

- `test/historyPanel.test.ts` — getHistory labels/times, jumpTo undo/redo, new edit clears redo, location provider, unknown id
- `test/workspace.test.ts` / `panelRegistry.test.ts` — `'history'` in `PANELS` / registry
- `test/commands.test.ts` — command catalogue includes related ids (browser history separate)

### Owns for this task (narrowed)

| Path | Role |
|---|---|
| `src/renderer/src/store/project.ts` | Additive only: keep/clear semantics; no rewrite of develop undo core |
| `src/renderer/src/store/ops.ts` | No change expected (batch labels already feed `edit`) unless a refusal gap appears |
| `src/renderer/src/components/HistoryPanel.tsx` | Panel list/times/jump/grey redo; accessibility polish only if needed |
| `src/renderer/src/components/ViewPanels.tsx` | `HistoryBody` already mounts windowed panel — touch only if pop-out gap |
| `test/historyPanel.test.ts` | Session-boundary + protection + serialization fixture assertions (§4) |
| `docs/` | This plan, TL-TRACEABILITY E7, help `docs/help/video/undo-history.md`, COVERAGE/README, MAP regen |

**Overlap-ok shared files:** `project.ts` / `ops.ts` additive only; never rewrite or remove develop lines. `commands.ts` already has `edit.history` — do not touch unless a missing id is proven.

**Not in Owns (follow-up if still needed after CP2):**

- `src/renderer/src/store/historyPanel.ts` — close open state on load/lock/profile/decoy
- `src/renderer/src/App.tsx` — call that close from lock/logout/profile paths
- `src/shared/history.ts` — complete; leave alone
- `src/renderer/src/styles.css` — grey redo tokens already present

## 2. Semantics (acceptance)

1. **List** — History panel shows named op/edit batches with relative or clock times; tip marked current.
2. **Jump** — Click an undo row undoes to that point; click a redo row redoes forward; one jump is one navigation through existing `jumpTo`.
3. **Grey redo** — Redo branch visually muted (`is-redo`); new edit after a jump clears redo.
4. **Dock / pop-out** — Same workspace system as mixer (`history` panel id); windowed panel uses `windowed` class.
5. **Session-only** — Undo/redo stacks never appear on `Project`, `SessionData`, or disk serialization; `load()` / empty project replace starts a fresh stack.
6. **Lock / logout / profile / decoy** — Document replace (`load`) clears stacks; `projectLoaded` docks detached windows. Panel chrome may stay “open” in memory until follow-up closes `setHistoryOpen` (hidden while `projectLock`).
7. **Inaccessible data** — `protection` is outside the undo stack so undo cannot restore an unprotected project state; after lock, history is empty so undo cannot restore sealed media into the workspace.

## 3. Bounded implementation steps (CP2)

1. Extend `test/historyPanel.test.ts` with §4 assertions (must pass against current store).
2. Help: `docs/help/video/undo-history.md` + README link + COVERAGE row + offline help regen if required by repo scripts.
3. Harness `planning/app/checks/tl-history.mjs`: open Edit › Undo history…, make 2–3 named edits, assert list + jump + redo grey class, pop-out optional; shots Mirage/Light/HC.
4. Traceability E7 → verified in unit + harness; MAP regen.
5. Typecheck + targeted tests each checkpoint; full `npm test` + `npm run build` once before final commit.

## 4. Fixture assertions (CP1 baselines + CP2 must keep green)

File: `test/historyPanel.test.ts`.

| # | Assertion |
|---|---|
| H1 | After three named `edit`s, `getHistory().undo` labels match in order; each `at > 0`; tip = newest |
| H2 | `jumpTo` older undo id restores project field and fills `redo` with the skipped steps |
| H3 | `jumpTo` a redo id restores forward; redo empties |
| H4 | Edit after jump clears redo (branch discarded) |
| H5 | `load(empty\|other)` clears undo and redo (session boundary / lock path) |
| H6 | `SessionData` / saved project JSON shape has no `undo`/`redo`/`past`/`future`/`history` stack fields |
| H7 | `protection` on `ProjectState` is unchanged by undo/redo of project field edits (inaccessible-key invariant) |
| H8 | Op-batch path: `store.edit` with an op-style label appears as that label in `getHistory()` (ops layer already uses this) |

H1–H4 already exist. H5–H8 are the CP1 baseline additions.

## 5. Deferred / out of Owns

- J/K/L shuttle remains 4853 (E6 residual), not this panel.
- File → Version history (disk snapshots) is a different feature; help must not conflate them.

## 6. TL-history-b — close open UI state (session chrome only)

**Goal:** after lock / document replace / profile / decoy, `historyOpen` is false so a later unlock does not reopen an empty panel. Stacks already clear in `load()`; do not clear them again. Detached history windows already dock via `projectLoaded` → `dockAll`.

### Call-site audit

| Boundary | Call site | Already clears stacks? | Where to close open flag |
|---|---|---|---|
| Project lock / workspace drop | `App.lockWorkspace` → `store.load(empty…)` | yes (`load`) | `historyPanel` `store.onLoad` → `setHistoryOpen(false)` |
| Document replace (open / new / session restore / empty) | `loadProject` / `restoreSession` / session boot → `store.load` | yes | same `onLoad` hook |
| App lock (PIN) without project lock | `security.onChanged` → `unlocked` false; effect already closes Command Search | no (project may stay) | `App` unlocked effect: `setHistoryOpen(false)` beside `setShowSearch(false)` |
| Profile switch / sign-out | goes through lock or document replace | via load/lock | covered by unlocked + `onLoad` |
| Decoy enter | `security.decoy` true (session may stay “unlocked”) | may load empty | `App` effect on `security.decoy` → `setHistoryOpen(false)` |
| Decoy leave / unlock | new session; panel must start closed | via load | open flag already false from enter/lock |

### Done-when assertions (unit)

| # | Assertion |
|---|---|
| H9 | `setHistoryOpen(true)` then `store.load(…)` → `isHistoryOpen() === false` (document replace / lockWorkspace path) |
| H10 | `setHistoryOpen(true)` then `setHistoryOpen(false)` → stays false (idempotent close; App lock/decoy call the same API) |

Export `isHistoryOpen()` for tests. Do not rewrite App lock logic beyond additive close calls.
