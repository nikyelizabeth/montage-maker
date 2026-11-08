# DRAFT 1.8.1 - advanced timeline part 2 and multicam

Agent: codex
Status: draft; not queued, no product implementation authorized by this artifact.

Journey status first: J4 filmmaker multicam/timeline-edit stage is PLANNED, not verified by this planning run. Preserve every currently passing journey. No app tests or new capability pass is claimed.

## Activation and numbering
The requested draft prefix is 484001 onward; 23 implementation/quality tasks and 4 gates follow. These are draft identifiers, not active queue filenames. PLAN override 4842-4870 and gates 4873/4875/4876/4877 remains the activation destination; Lane A planner must reconcile/split before promotion. Do not lexically copy 484100 after 484097 without checking order/dependencies. No queue/queue-b/RELEASE-MAP or tracked file was changed. Latest licensing decision says Combined/mastering split shifts later milestones +2 at activation: resolve milestone name then; this directory deliberately retains the requested 1.8.1 label. The stale moved-to-develop footnote does not override current explicit Lane B assignment. Planning files are ignored and not committed; generated implementation tasks contain the required commit rule.

## Proposed split (do not renumber releases here)
23 implementation/quality drafts exceeds the requested ~15 threshold, even with PQ exclusions. Recommend THREE user-visible slices, each with its own PQ-8 first, PQ-3/PQ-4/PQ-7, benchmark/journeys and REVIEW/QA/prep/runner-release gates. Preserve the current release's original scope across all slices; activation updates all later unpublished milestone mappings consistently and never published numbers.
1. Sequences and precise editing: 001-006 plus missing E2/E4/E6/E7 (010-012). Complete rational frames, sequence tabs, old-project compatibility, independent timelines and row/keyboard/history polish. Audit may make residual tickets verification-only.
2. Compound editing: 007-009; shared breadcrumb/ungroup/render path; CC-8 may ship here if it can address ordinary/compound frames, with explicit later multicam extension.
3. Multicam: 013-018 audio/timecode sync, unlimited-angle data model, monitor/switch events, output parity and CC-8 multicam extension.
019-023 quality/debt/help/demo/benchmark work is distributed to the slice that exposes each behavior; every slice receives complete gates, not deferred safety/docs. Splitting is a proposal; planner must re-estimate 1-3h checkpoints after prerequisites land, split any oversized ticket without dropping preserved acceptance. No new engine programme or self-approved adoption gate.

## Current audit evidence (planning, not runtime verification)
- src/shared/timeline.ts Clip.start/duration/in and Lane.offset are seconds; src/shared/montage/model.ts ClipInstance similarly stores seconds. Existing migration list in docs/spec/2026-11-04-timing-model.md explicitly calls for rational Fps model, preview/edit adoption and excludes estimates/GIF delays. 003/004 finish only missing consumers after 1.8.0.
- src/shared/music/timebase.ts exists with conversion tests/fixtures; reuse it, never a second clock.
- src/shared/shortcuts.ts dispatches the static commands registry and handles typing/locked/workspace scopes; src/renderer/src/store/project.ts has labelled scoped patch undo and view-window routing. These are foundations, not proof the requested editor/History UI is complete.
- Targeted source search for compound/multicam/sequenceId/timelines returned only the music timebase comment; no evidence of implemented new features from that search. CHECKLIST E2-E7 hits belong to media sorting/embedding stages, not timeline completion; matching IDs alone cannot mark acceptance done.
- feature-inventory.csv E2/E4/E5/E6/E7 still points to 1.8.0, TL-MT to 1.8.1; current PLAN milestone overrides stale E5 routing. 002 rechecks actual 1.8.0 outcome and never reimplements verified work. E3 already routes to essential editing and is regression-only, not a new blade task.
- docs/DEBT.md D-003 includes PanelMenu/PreviewPanels cycle; 019 investigates only that relevant bounded item, skipping code change with evidence if resolved. D-005 protected video-path staging constraint is acceptance in every affected feature/QA, never a claim that current code leaks. docs/FLAGS.md recovery fallbacks are not retirement candidates without evidence.
- No latest real-world Video benchmark was run here; 023 selects current measured gaps on activation and runs the planned internal Resolve comparison. Never invent numbers or install a competitor.

## Requirement routing / preservation
| Requirement | Owning draft checkpoints |
|---|---|
| Original E2 J/L linked edges, Alt drag, offsets/export | 010, original embedded verbatim |
| E3 blade/select-right | Earlier essential/1.8.0 evidence audited in 002; regression in QA, no duplicate feature |
| E4 lock/mute/solo, hide, named colour rows | 011, original embedded verbatim; persisted/Preview/export/undo tests |
| E5 compound group clips/scene range, move/trim/whole effects, breadcrumb/ungroup/cache | 007-009, original embedded verbatim in 007 |
| E6 shortcut editor/presets/import-export and J/K/L plus K+J/L | 012, original embedded verbatim |
| E7 session dock/pop-out History/time/names/jump/redo, protected-session boundary | 012, original embedded verbatim |
| TL-MT sequence tabs, independent timelines, safe nesting, scene/panel coexistence | 002,005-009 |
| ARCH-1 rational integer-frame full migration list and output parity | 003-004,009,014,017,QA |
| CC-8 playhead extraction/crop/project thumbnail/bin/collection | 018 using shipped CC-2/CC-3; security Sonnet |
| Scale multicam audio/timecode sync, angle switching, no fixed angle count | 013-017 |
| I01 | 002/005/013 compatibility design; production adoption only with recorded G-DATA/G-MIGRATE approval, otherwise existing store |
| I04 | 009/017 reuse shared colour pipeline after E03/E06; no replacement engine |
| T03/S1/S2/S3 | 023 and QA cross-studio save/restore/rollback/soak/real protected fixtures, output retention |
| PQ-8/MT-6 first dependency refresh/support status, licences | 001; QA audit blocks reachable critical/high |
| MT-1/MT-3 debt/flags, MT-2 health, MT-4 flaky | 019 plus QA health ratchet and FLAKY record |
| PQ-3 strings/pseudo-locale; PQ-4 onboarding/HD-1/2 help/tutorial; PQ-7 demo | Feature pages throughout; 020/021/022, QA coverage |
| QB Video vs Resolve; WJ J4 | 023 before QA; regressions block, missing reference partial |
| PQ-5 all three platforms, PQ-9 budgets; RH-1 restore/crash; UX/SP/workspaces | Shared binding acceptance every task and explicit QA checkpoints |
| RH-2/RH-3 | No new plugin/browser/cloud work; retain isolation/no protected upload, new scope requires separate task/gate |
| Future/deferred scope | Interchange/pro ingest in next milestone, captions/take stacks later, GPU/media/data replacement only through existing gates; do not implement from historical source mentions |

## Source ledger
source-acceptance.txt preserves the complete named PLAN, inventory, roadmap, addenda and original E2/E4-E7 texts. source-manifest.json records SHA-256/line counts of the 33 source documents (28 planning/source documents plus 5 originals) at draft creation. Applicable cross-cutting requirements are copied into every task; all originals' stronger twice-full-test and Preview/export comparisons remain acceptance. Historical commit/prep filenames route to the activated milestone, no queue edit here. Original copies retain every line.

## Readiness check
THEORETICAL: stable ids, acyclic nesting, rational clock, metadata retention, executor-independent plans and per-profile derivation identities fit later conform/variation and large-canvas work. PLANNED: bounded extension of current model, Preview/FFmpeg, operations, shared colour/crop/analysis/jobs. TESTED by this run: draft static consistency and original preservation only. No runtime/performance/platform measurements. New extension constraints to carry to ARCHITECTURE-READINESS at activation: sequence identity must reach render/cache keys; angle admission is measured rather than count-limited; sync analysis results are profile-scoped; no nested graph bypasses resource/security validation. That tracked living document is not editable in this draft task.

## Licence-sensitive items
Audio correlation/FFT libraries, metadata/timecode parsing, decoder/extraction and demo media require licence inventory before selection. Prefer existing or clean implementations; no dependency is selected here and no new deferral is asserted. If a future selected dependency violates proprietary distribution policy, keep interface, write DEFERRED-FEATURES entry with reason/unblock/owner decision and report it. GPL/AGPL never automatically bundled; LGPL dynamically linked/replaceable only with terms. Codec/build/default changes require existing review/docs and owner decision where mandated. No purchases/accounts/installations or legal conclusions.

## Draft task index
| File / Id | Model |
|---|---|
| [484001-PQ8-refresh](484001-PQ8-refresh.md) | sonnet |
| [484002-TL-audit-contract](484002-TL-audit-contract.md) | haiku |
| [484003-TL-frame-model](484003-TL-frame-model.md) | sonnet |
| [484004-TL-frame-consumers](484004-TL-frame-consumers.md) | haiku |
| [484005-TL-sequence-model](484005-TL-sequence-model.md) | sonnet |
| [484006-TL-sequence-tabs](484006-TL-sequence-tabs.md) | haiku |
| [484007-TL-compound-ops](484007-TL-compound-ops.md) | sonnet |
| [484008-TL-compound-ui](484008-TL-compound-ui.md) | haiku |
| [484009-TL-compound-render](484009-TL-compound-render.md) | sonnet |
| [484010-TL-E2-residual](484010-TL-E2-residual.md) | haiku |
| [484011-TL-E4-rows](484011-TL-E4-rows.md) | haiku |
| [484012-TL-E6-E7-residual](484012-TL-E6-E7-residual.md) | sonnet |
| [484013-MC-model](484013-MC-model.md) | sonnet |
| [484014-MC-timecode-sync](484014-MC-timecode-sync.md) | haiku |
| [484015-MC-audio-sync](484015-MC-audio-sync.md) | sonnet |
| [484016-MC-angle-switch](484016-MC-angle-switch.md) | haiku |
| [484017-MC-preview-export](484017-MC-preview-export.md) | sonnet |
| [484018-CC8-frame-crop](484018-CC8-frame-crop.md) | sonnet |
| [484019-TL-debt-flags](484019-TL-debt-flags.md) | haiku |
| [484020-PQ4-help-tutorials](484020-PQ4-help-tutorials.md) | haiku |
| [484021-PQ3-i18n](484021-PQ3-i18n.md) | haiku |
| [484022-PQ7-demo](484022-PQ7-demo.md) | haiku |
| [484023-QB-video-T03](484023-QB-video-T03.md) | sonnet |
| [484097-REVIEW-1.8.1](484097-REVIEW-1.8.1.md) | sonnet |
| [484098-QA-1.8.1](484098-QA-1.8.1.md) | sonnet |
| [484099-prep-1.8.1](484099-prep-1.8.1.md) | sonnet |
| [484100-R-release-1.8.1](484100-R-release-1.8.1.md) | sonnet |
