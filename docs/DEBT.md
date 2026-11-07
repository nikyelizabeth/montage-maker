# Technical debt register

Record evidence before severity or scope decisions; no mass refactor. Capacity target15–20% is flexible. Owners below are module roles, not individual assignments.

| ID | Module / owner | Severity | Evidence and impact | Bounded resolution | Target |
|---|---|---|---|---|---|
| D-001 | shared core maintainers | medium maintainability | Boundary baseline reports a large type-inclusive model component and audioDevices/audioProtocol cycle; not proof of runtime failure | Classify runtime vs type edges; extract contract only with preservation tests and measured benefit |3424 baseline;1.6.13 bounded cleanup |
| D-002 | main services maintainers | medium maintainability | animatedWebp/ffmpeg/protectedPaths and encoders/hardware cyclic components | Review initialization/cancellation/security ownership; bounded cycle break without weakening protected media access |1.6.13 |
| D-003 | UI maintainers | low maintainability | Three UI cyclic components (Menu/Popup, ModelDialog/StorageDialog, PanelMenu/PreviewPanels) | Document initialization and extract shared types only if justified; preserve gestures/undo |1.6.12 UI integration |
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
- `renderer/App.tsx::App` 177->183: top-level composition component wiring dialogs, lock and recovery state (lock-flush wiring added); decomposition is UI work scheduled with 1.6.12 integration (D-003).

Historical debt does not make a release test pass. Confirm critical/high product risks in the current QA; a real protected-data leak or recording-loss issue blocks release and receives an immediate fix task. D-005 is a documented contract conflict requiring path-specific evidence, not a claim that the new audio protection leaks.
