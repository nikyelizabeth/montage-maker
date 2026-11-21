# Technical debt register

Record evidence before severity or scope decisions; no mass refactor. Capacity target15–20% is flexible. Owners below are module roles, not individual assignments.

| ID | Module / owner | Severity | Evidence and impact | Bounded resolution | Target |
|---|---|---|---|---|---|
| D-001 | shared core maintainers | medium maintainability | Boundary baseline reports a large type-inclusive model component and audioDevices/audioProtocol cycle; not proof of runtime failure | Classify runtime vs type edges; extract contract only with preservation tests and measured benefit |3424 baseline;1.6.13 bounded cleanup |
| D-002 | main services maintainers | medium maintainability | animatedWebp/ffmpeg/protectedPaths and encoders/hardware cyclic components | Review initialization/cancellation/security ownership; bounded cycle break without weakening protected media access |1.6.13 |
| D-003 | UI maintainers | low maintainability | Three UI cyclic components still reported by `npm run lint:boundaries` (2026-11-14): Menu↔Popup, ModelDialog↔StorageDialog, PanelMenu↔PreviewPanels. Type/helper edges only; no runtime init failure observed. | Documented cycle edges + load notes below (R14-debt-D003). Shared-type extraction **skipped** this pass: lane-B Owns were docs-only, QA-1.6.11 UI gate still open (no renderer churn), and extraction needs src Owns + gesture/undo preservation tests without a measured product win. Revisit when a UI task owns the three pairs. | docs done 1.6.16; code extract later UI Owns |
| D-004 | main/index and bridge maintainers | low tooling | Two current WARN findings: intentional runtime import and declaration-only preload type edge | Narrow documented policy after verifying loader/bridge contracts; no blanket exclusion |3424/1.6.13 |
| D-005 | media/security maintainers | high constraint, no new confirmed leak | SECURITY.md describes legacy plaintext staging limits while current owner rule forbids protected plaintext disk | Audit each protected video/job path before exposing changed work; refuse unsupported protected paths; do not weaken policy |Every affected task/QA; dedicated protected-media gate |
| D-006 | music/UI maintainers | medium functionality |1.6.6 QA records unavailable protected take placement/compensation, routing/inserts/comps/derived controls | Existing CARRY tasks; keep incomplete controls hidden and saved data preserved |1.6.7..1.6.9 |
| D-007 | shared/renderer maintainers | low maintainability | MT-F3 (2026-11-06): 1.6.7 work raised complexity of 7 already-high functions, accepted into health-baseline.json with the reasons below. No behaviour change; extraction deferred because splitting validators risks weakening validation or error ordering that tests pin | Revisit when each module is next opened; extract per-field validators with the existing tests as guard |1.6.13 |

D-007 accepted functions (one line each):
- `audioProtocol.ts::validateEngineRequest` 149->151: one switch over every engine request type; the branch count is the protocol surface, and splitting would risk validation order on a security boundary.
- `audioProtocol.ts::validateOfflineSpec` 54->56: flat field-by-field validation of the offline render spec; added fields add branches.
- `audioGraph.ts::validateGraphDescription` 59->77: exhaustive node/edge/param validation for the audio graph (new insert/routing node kinds); must reject malformed input before it reaches the RT engine, so it stays one reviewed function.
- `music/model.ts::run` 159->166: the music model test/validation driver walks every section/track field; growth mirrors new model fields.
- `music/model.ts::validateSection` 64->71: per-field validation of the saved section schema; fields added for MIDI/take data.
- `music/model.ts::validateMixRefs` 41->44: reference checks across mix entities; one more reference kind.
- `renderer/App.tsx::App` 177->183: top-level composition component wiring dialogs, lock and recovery state (lock-flush wiring added); decomposition remains UI work (paired with D-003 when a task owns renderer cycles).

## D-003 UI cycle notes (R14-debt-D003, 2026-11-14)

Evidence: `npm run lint:boundaries` → `7 cyclic components`, including the three below (WARN mode; not a release blocker). Boundaries also still report main and shared cycles (D-001/D-002), out of this item's scope.

| Pair | Import edges | Load / use note | Extract candidate (deferred) |
|---|---|---|---|
| `Menu.tsx` ↔ `Popup.tsx` | Menu imports `Popup` + `PopupCloseReason`; Popup imports `type MenuItem` from Menu | Menu mounts Popup for the open panel; Popup only needs the MenuItem shape for rendering rows | Move `MenuItem` (+ separators) to a tiny shared types module under `components/` or `shared/menuNav` consumer types; keep Popup placement/dismiss in Popup. Must preserve keyboard nav, focus return, and outside-click dismiss. |
| `ModelDialog.tsx` ↔ `StorageDialog.tsx` | ModelDialog imports `formatBytes` from StorageDialog; StorageDialog imports `ModelDialog` (opens models from storage UI) | Storage owns byte formatting today; Model dialog reuses it for download sizes. Storage can open ModelDialog for AI models | Move `formatBytes` to a pure util (e.g. `shared/format.ts` or `components/formatBytes.ts`); Storage keeps the ModelDialog import one-way. No gesture/undo surface. |
| `PanelMenu.tsx` ↔ `PreviewPanels.tsx` | PanelMenu imports `openSection` from PreviewPanels; PreviewPanels imports `usePanelMenu` from PanelMenu | Preview host owns inspector section navigation (`openSection`); panel context menu builds items and calls it. Preview mounts `usePanelMenu` for right-click | Move `openSection` (and its inspector-bus retry) beside `inspectorBus` or a small `previewNav` helper; PanelMenu stays the menu builder. Preserve panel right-click groups, Advanced-only section refusals, and undo names on delete/rename. |

Codex decision (cursor): skip code extraction in this session. Reason: Owns exclude `src/renderer`; manager freeze on tokens/baselines until QA-1.6.11b; cycles are maintainability WARNs with no demonstrated crash/data-loss/gesture bug; smallest justified product work is documentation so a later UI-owned task can extract without rediscovering edges.

## M87-debt-D re-audit (2026-11-21): justified no-op

Import validation duplication re-audited, no code change. Only candidate: `beatMap.ts:165` (`MAX_TEMPO_EVENTS` check) repeats `timebase.ts:133` (`TempoMap` constructor). Kept: it runs before the map is built, gives a specific import-time reason, and the cap is the same constant. Cap checks in `trackTransfer.ts`, `instrumentScore.ts`, `model.ts` guard different inputs. Evidence: musicModel/musicImportTarget/musicAnalysisImport/midiFileIo tests 25 pass, `npm run health:check` OK.

## CE-debt triage (1.6.17, 2026-11-19)

Checkpoint 1 result: **no register item was taken for code change.** No item is scoped to the edit/timeline modules (TimelineView/Arrangement have no D-row; D-006 is music/UI carry work). The closest item, D-003 `PanelMenu.tsx` ↔ `PreviewPanels.tsx`, is an inspector/preview pair: extracting `openSection` needs `src/renderer` Owns and gesture/undo preservation tests, which this task does not grant. D-007 (`App.tsx::App` complexity) is renderer composition, also out of scope. FLAGS.md: no retirement criteria are met (see the 2026-11-19 combined/mastering audit there), so no flag is retired and no new flag is recorded.

Historical debt does not make a release test pass. Confirm critical/high product risks in the current QA; a real protected-data leak or recording-loss issue blocks release and receives an immediate fix task. D-005 is a documented contract conflict requiring path-specific evidence, not a claim that the new audio protection leaks.
