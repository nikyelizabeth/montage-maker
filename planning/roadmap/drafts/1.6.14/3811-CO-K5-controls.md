# Task (DRAFT - Lane A refresh required)

Status: draft
Id: CO-K5-controls
Release: 1.6.14
Lane: A
Model: haiku
Size: small
Owns: src/renderer/src/components/, src/renderer/src/store/, test/, docs/help/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted feature tests; full npm test and npm run build at final checkpoint; affected native checks; stronger source obligations preserved
Depends: CO-model
Agent: runner assigns at activation
Output: validated commit SHA(s), real command evidence and report

## Goal and acceptance (K5)
Expose exposure, contrast, highlights/shadows, whites/blacks, temperature/tint, saturation/vibrance for clip/panel/scene/project; reset each/all; split before/after.

## Numbered checkpoints (1-3 hours each)
1. Audit current code/contracts and acceptance sources. Done when exact missing symbols, bounded ownership, prerequisite reports, fixtures and test commands are recorded without repeating verified work.
2. Complete the smallest compatible slice. Done when: Harness tests all scopes/reset/undo/save-close-reopen; keyboard/mixed values/detached Inspector; Quick/Standard/Pro preserve content; screenshots inspected. Split further before review if work exceeds three hours; retain all remaining criteria and keep partial controls hidden.
3. Verify/document. Done when actual targeted/typecheck and final task test/build output are quoted, required harness screenshots inspected, help/tutorial/traceability current, map checked when applicable, and validated checkpoints committed.

## Binding acceptance and execution
DRAFT ONLY: Lane A refresh required against current implementation, exact module contracts, prerequisite reports and release map before activation. Read 00-overview.md and applicable full source-acceptance.txt requirements; explicitly future work remains deferred.
Read docs/MAP.md, every touched module README, docs/SECURITY.md, concept-model, ux-guidelines, colour-policy, VOR/render-plan and derived-assets contracts; narrow Owns to exact files/symbols. Respect dependency directions and central security/project-state/media access.
ONE PROJECT, MULTIPLE VIEWS, NO LOSS OF CONTENT/RECORDINGS/PLUGIN STATE. Video-only never starts audio. Current FFmpeg/WebGL/Canvas paths remain; no production migration without recorded applicable G-GPU/G-MEDIA/G-DATA/G-MIGRATE owner decision. E03 EXPERIMENT, I04/T02/T03 APPROVED IMPLEMENTATION only. E06 prerequisite is not waived.
Nondestructive validated operations with preview, one undo transaction, safe defaults, old-project unchanged output and unknown-field preservation. Keep actual derived outputs plus recipes/provenance; never overwrite sources. Protected media/derivatives/LUTs/profiles/analysis/temp/backups stay per-profile encrypted, never plaintext disk/shared cache. S1 keyed isolated stores/no equality oracle; S2 actual nondeterministic output retention; S3 realistic restore fixtures. Lock/cancel clears views/workers. Unsupported safe paths refuse. Inputs untrusted/bounded; no cloud without explicit per-job consent; no purchases/accounts/legal conclusions.
Each VOR op declares typed params/units/version, colour/alpha/order, backend capabilities, CPU/fallback, live/offline status, cost/reduced preview, RoI/halo and EN-8 golden tolerances before measurement. Preview may lower quality explicitly; export full quality. Separate five-stage import/edit/preview/playback/export and specification/detected/tested support.
UI reuses tokens/components/gestures/undo terminology; studio variant requires written reason/QA. Quick/Standard/Pro never discard content. Ship real tested help/COVERAGE, inspected app-harness screenshots and newly possible journey tutorial. English i18n ICU/locale formatting/logical CSS/pseudo-locale. No fake controls.
Windows/macOS/Linux apply; actual platform gaps recorded tested vs unverified. Codec/library/FFmpeg changes update CODEC-LICENSING and notices; no default/build licensing switch without owner. Never weaken/quarantine encryption, integrity, recovery, recording, protected media or parity tests.
Checks: typecheck + targeted tests while working, full npm test and npm run build before final task checkpoint; affected native checks. K5/K6/C1-C4 original full npm test TWICE obligation retained. Hardware/harness via planning/hw.ps1 with isolated TEMP data. Regenerate/check docs:map after source/contract edits. Quote actual outputs/counts/failures; absent test names must be added and exact commands recorded at activation.
Commit rule: each validated checkpoint on develop, "<release> <area>: <Id> ... (<Agent>)" after checks; STATE before commit/stopping; HANDOFF/CHECKLIST at completed stage. Report Agent, journey status first, actual evidence/screenshots/findings/deferred risks. Runner alone publishes; no manual push/tag/publish or stable checkout/data/runner edits. Historical commit subjects receive agent suffix; old prep references resolve to3848.


## Preservation: original acceptance (verbatim)
Release: 1.6.14 overrides historical numbers. Historical prep destinations resolve to3848; no criterion removed. Companion tasks provide shared implementation.

# Task

Status: queued
Model: sonnet
Id: K5-colour-correction

## Goal: Manual colour correction (owner request 2026-11-03 16:17, for 1.6.2)
Per clip/panel/scene/project (existing effect scopes): exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, saturation, vibrance. Preview via WebGL/canvas shader; export via FFmpeg (eq, colorbalance, colortemperature, curves/lut generated from the same math so both match; prefer generating a 3D LUT from the shared math and applying it with lut3d in export and the same LUT in the Preview shader). Reset per slider and all; before/after toggle (split view in the Preview). Works with HDR tone mapping order (document where it sits).

- Commit: `Colour: manual colour correction`.
- Release note goes into planning/queue/0570-9ay-prep-1.6.2.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
