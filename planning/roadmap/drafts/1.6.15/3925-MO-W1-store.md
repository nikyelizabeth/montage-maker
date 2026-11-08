# Task (DRAFT - Lane A refresh required)

Status: draft
Id: MO-W1-store
Release: 1.6.15
Lane: A
Model: sonnet
Size: small
Owns: shared versioned preset schema, existing profile storage/import-export services, preset operations, security/preset tests
Must-not-touch: stable checkout/data, master/tags, runner/release automation, unrelated modules, queues outside activated task
Tests: npm run typecheck; new preset validation/isolation/roundtrip tests; node --import ./test/ts-hooks.mjs --test test/projectFile.test.ts test/profileContext.test.ts; npm test twice; full npm test; npm run build
Depends: MO-contract-audit; MO-M1-picker; MO-M2-layout; PQ-2/EN-3 persistence acceptance
Output: validated commit SHA(s), actual checks and planning/reports/MO-W1-store.md

## Goal
W1 first slice: named reusable text styles/effect stacks/transition sets/looks in existing profile stores.

Journey stage served: J4 reusable styles; J5 variants later.

## Numbered checkpoints (each bounded to 1-3 hours)
1. Audit current implementation/contracts and dependencies. Done when exact missing symbols, existing behavior/test commands, applicable source lines and fixtures are recorded; dependency reports establish completion, not a scheduled number.
2. Implement the bounded slice. Done when: Save/load/version/import/export preserve exact params/unknown supported fields; conflict preview; explicit choice for cross-profile sharing. Bounded schema/count/size/path validation rejects malformed/executable data atomically. Protected blobs/indexes/previews encrypted; hidden/decoy/private isolation/lock cancel tested. No new crypto policy. Final browser/full original W1 acceptance in MO-preset-browser.
3. Validate/document. Done when targeted checks/typecheck, final full test/build, applicable real harness/parity/platform and help/tutorial evidence pass with actual output recorded, map freshness checked and validated work committed. If checkpoint 2 exceeds 3h, split successor task(s) BEFORE REVIEW/QA, preserve every criterion, keep unavailable controls hidden.


## Risk review
Before implementing a new security-sensitive storage/permission design, obtain the applicable independent senior-engineer review of the written design once; record findings and resolve blockers. Existing approved designs need no repeated design gate. QA review remains at whole-stage end, not both reviewers on this step. No new security policy or gate weakening is authorized.

## Binding acceptance for every task
Read 00-overview.md, source-acceptance.txt (all applicable lines), docs/MAP.md and touched module READMEs before implementation; narrow Owns to exact files/symbols at activation. Audit current code/tests, CHECKLIST and latest journey/benchmark evidence; implement only missing behavior. DRAFTS are neither executable queue entries nor completion evidence.

Reuse existing operation/undo, project state, main-process security/media resolvers, K1/ARCH-2 automation, timing, jobs, Inspector, UX components/tokens and VOR contracts. VOR is currently descriptive, not an executor. Every new visual operation declares id/version, typed units/ranges, colour/alpha, temporal behavior, CPU/export path, cost/reduced-preview variant, live capability, RoI/halo or honest whole-frame limit and tolerance-backed EN-8 golden/parity fixture. Refuse unsupported/offline-only operations live; export stays full quality. Current preview and FFmpeg remain working (ARCH-7). No new compositor/process/native text engine/data-store replacement.

Architecture category: APPROVED IMPLEMENTATION for compatible additions; E06 remains EXPERIMENT. E06 outcome/TextSpec precede new text; use current Chromium layout absent new-engine decision. I04 consumes completed shared-colour E03/E06 acceptance, not a second transform pipeline; T03 integration required. Production migration requires recorded owner G-DATA/G-MIGRATE/G-MEDIA/G-GPU approval; G-TEXT/G-CAPTURE apply where relevant. Flag/target approval never implies adoption; preserve current paths and continue independent compatible work.

Persist formatVersion/app version with existing atomic writes, backup-before-migration, restore, newer-version refusal and unknown-field preservation. Never modify sources. Retain actual derived outputs AND recipes (source ids/hashes, operation/model/runtime version, parameters/seed/licence); Compare/Revert/Relink/Freeze/Unfreeze/Recreate and stale detection where meaningful. Recreate never replaces the only retained nondeterministic output. Per-profile keyed stores/ids; no cross-profile equality oracle, dedup or cache. Protected media/presets/indexes/previews/settings/backups never reach plaintext disk or shared cache; test hidden/decoy isolation and lock revocation. Private Browsing leaves no identifying persistent data. Refuse unsupported protected paths (D-005). Tokens in OS keyring, no cloud/upload without explicit per-use consent. No telemetry/accounts/purchases/legal conclusions; retain asset/font/LUT/model licences. Imported data is untrusted, bounded, never executable.

One project across workspaces: switching never changes content, track/plugin state, recording or exports; video-only never starts audio service. Lazy runtimes and measured CPU/RAM/VRAM/session budgets prioritize recording/live before optional preview/background work; RT never waits on IPC/disk/locks/allocation. Windows/macOS/Linux acceptance applies; label actual tested versus unverified hardware/platform evidence.

New UI follows ux-guidelines.md and concept-model.md: shared gestures/selection/shortcuts/undo names, command search, keyboard/screen-reader access, reduced motion, logical CSS and i18n. Quick/Standard/Pro never hides data or changes content; studio variants require written reason and consistency QA. Each visible feature ships current docs/help page, COVERAGE.md entry and inspected REAL app-harness screenshots. Every newly possible journey stage gets a truthful fixture tutorial in docs/help/tutorials; future Image/Live stages stay unavailable until their cores. F1/context help works offline in protected profiles.

## Validation, evidence and commit rule
Run npm run typecheck and listed targeted tests; add focused missing-behavior tests. Full npm test and npm run build once before final task commit; original M1/M2/W1 require full npm test TWICE (stricter acceptance retained). Native/audio changes require native checks through planning/hw.ps1. Hardware/UI/GPU harness command: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/<id>.mjs. Isolated TEMP MONTAGE_USER_DATA/MM_DATA, licence-clean media, real undo/redo/save/close/reopen/export. Inspect 1-2 relevant planning/app/shots/<id>-*.png screenshots; compare matched Preview/export start/mid/end frames with measured pixel differences and documented tolerances. Run npm run docs:map then npm run docs:map:check after source/contract changes. Never quarantine encryption/integrity/recovery/recording/parity tests; fail-then-pass tests go in docs/FLAKY.md.

Commit rule: implementation on develop, focused validated checkpoints, subject '<release> <area>: <Id> ... (<Agent>)'. Update STATE before every commit/stop, HANDOFF/CHECKLIST at stage completion and release notes in current prep task. Report journey status first, actual output/counts/failures, screenshots, Agent, SHA(s), accepted review findings/deferred risks. Never touch stable checkout/data, master/tags, runner files or unrelated modules; no hand-publish/push/tag. Runner alone releases after gates. This Lane B planning task commits nothing: planning files are ignored.

## Preservation: verbatim original task
Release: 1.6.15
Preservation: unchanged original below; all acceptance retained across this task and explicitly named companion, with final acceptance in companion. Historical release-note destinations route to 3948-prep-1.6.15.md; current lane/commit rules win.

# Task

Status: queued
Model: sonnet
Id: W1-style-presets

## Goal: Style presets (owner request 2026-11-03 16:17, for 1.6.36)
Save and reuse named presets for text styles, effect stacks, transition sets and looks; preset browser; import/export preset files; share across profiles only when the user chooses.

- Commit: `Presets: text, effects, transitions and looks`.
- Release note goes into planning/queue/1070-9hy-prep-1.6.36.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
