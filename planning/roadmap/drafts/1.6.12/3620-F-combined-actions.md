# Task (DRAFT - Lane A refresh required)

Status: draft
Id: F-combined-actions
Release: 1.6.12
Lane: A
Model: haiku
Size: small
Owns: src/renderer/, src/shared/, test/, docs/ (only audited feature symbols; tighten at activation)
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted tests for audited feature; full npm test and npm run build before final checkpoint; native checks if touched
Depends: F-combined-model
Output: final validated commit SHA(s) and report

## Goal and acceptance
Add video to this music project; Create synchronized music video; Attach or create Music Studio session for this video; Use this song in Montage; Open associated music arrangement

## Numbered checkpoints (each 1-3h maximum)
1. Audit only this feature's current implementation/contracts and latest benchmark/journey evidence; replace generic ownership with exact bounded files and add existing test commands. Done when source requirement lines, missing behavior, dependencies and fixture expectations are recorded; already verified work is not repeated.
2. Implement the smallest compatible missing slice using current architecture. Done when: Both directions real harness undo/reopen preserve identity references and independent standalone song. If more than 3h remains, keep safe controls hidden and split before review/QA without dropping acceptance.
3. Verify and document. Done when targeted tests/typecheck and final full test/build output are quoted, affected native tests run, applicable real harness screenshots inspected, help/tutorial and traceability updated, docs:map regenerated/checked after source/contracts change, and validated work committed.

## Binding shared acceptance and execution rules
ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK. Music is an optional section of the same project; any project can gain music or video. Switching views never changes content or interrupts recording, plugin state or exports. Independent timelines use synchronized transport, tempo maps and sample/frame conversion; reuse lifecycle contract.
Read docs/MAP.md and each touched module README plus relevant timing/rendering/lifecycle/security contracts before implementation; narrow Owns to audited symbols. Use existing docking, Inspector, Library, Player, jobs, operations/undo, encryption and theme tokens. No protected plaintext disk/shared cache; no keys/profile data in audio service; no RT IPC/disk/locks/allocation. Video-only never starts audio service.
All applicable verbatim requirements in source-acceptance.txt are acceptance, with the PLAN milestone overriding historical numbers. Future features remain deferred. No engine/store replacement, new security policy or production migration without recorded applicable owner gate; keep current implementation and independent work progressing. I04 colour engine work awaits its later E03/E06 dependencies; T03 integration applies here.
New UI follows ux-guidelines and shared components/tokens; variant requires written reason. New strings use i18n/logical CSS. Ship current docs/help page, COVERAGE entry and real harness screenshots; newly possible journey stage gets tutorial. J1 mixing/mastering and synchronized video stage5, applicable J3 audio stages, DAW 0D 3/4/6/7 are served here; universal tooling protects all journeys.
Persisted data uses current versioned atomic backup/refusal contracts; unknown fields preserved. Actual derived outputs plus recipes retained. Protected analysis/presets/IR/backups stay encrypted per profile; no Private Browsing backup or automatic uploads. Licence-clean dependencies/media, codec changes update CODEC-LICENSING and notices; no purchase or licence conclusion.
Windows/macOS/Linux acceptance: CI/build/tests and applicable harness evidence per target; label tested vs unverified. Never substitute unverified claims for safety gate evidence. No quarantining encryption, integrity, recovery, recording, or parity tests.
Commit rule: after relevant tests pass, commit validated checkpoint on develop with "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit and before stopping. Quote actual outputs in report, record screenshots, accepted findings/deferred risks and Agent. Runner handles release; no hand publish/push/tag.

