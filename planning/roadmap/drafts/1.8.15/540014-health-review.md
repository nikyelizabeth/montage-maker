# Task (DRAFT - refresh and narrow at Lane A activation)

Status: draft
Id: STAB2-health-review
Release: 1.8.15
Lane: A
Model: sonnet
Size: small
Owns: docs/HEALTH.md, docs/DEBT.md, docs/FLAGS.md, docs/FLAKY.md, docs/DEVELOPER-GUIDE.md, measured benchmark/journey reports
Must-not-touch: Stable checkout/data, runner/locks/release scripts, unrelated modules, live queues outside activated task
Tests: npm run typecheck; relevant existing test files chosen after reproduction; full npm test and npm run build before final code checkpoint; affected native/hardware checks; complete QA commands where named below
Depends: STAB2-scale-budgets, STAB2-test-debt-flags, STAB2-PQ7-demo
Output: validated checkpoint SHA(s), report with Agent and verbatim evidence

## Goal and acceptance
Before REVIEW, perform MT-7/8/HI/ME whole-suite health review, T03 soaks/rollback, disaster recovery and human-build reproducibility check.

Concrete acceptance: Journey status first: passing/possible/total for J1-J7. Five health indicators carry trends from previous release (reliability, performance, maintainability, test health, operational independence), health:metrics, budgets, boundary/debt/flags/flaky/migration progress, diagnosis/build/CI trends and whole-suite QB rerun with versions/real metrics. Restore encrypted projects/Libraries/databases/media/packages/plugin state/previous app after interruption/corruption/missing assets; compare hashes. Clean isolated checkout following DEVELOPER-GUIDE builds/debugs/tests/recovery without agent-only knowledge. Record clean-build logs and DR results; recommend extra stabilization only with measured regression evidence for owner, never create a new release/engine automatically.

## Numbered checkpoints (bounded to 1-3h each)
1. Inspect activation evidence and contracts for this task. Done when exact reproducer/fixture, prior baseline, owned files, current commands, applicable source-line requirements and safety/approval prerequisites are recorded; missing upstream evidence is explicit and no prior verified work is repeated.
2. Execute the smallest compatible correction or the named gate/report. Done when the concrete acceptance above is demonstrated by saved real command/app evidence; absence of a reproduced bug is recorded honestly. Split any additional findings into bounded work before REVIEW/QA; do not add features or infer adoption approval.
3. Verify and hand off. Done when relevant tests/typecheck and required full checks have actual quoted output, platforms are labelled, changed visible behavior has help/tutorial/screenshots, acceptance ledger has dispositions with no dropped criteria, required map/state/report updates are complete, and validated code work is committed under the rule below. Planning/report-only work records why runtime checks are not applicable.

## Binding acceptance for every checkpoint
Read docs/MAP.md and touched module README/contracts before implementation; narrow provisional Owns to exact files/symbols at activation, no unrelated refactor. In each 1-3h checkpoint select ONE evidenced defect or missing regression, not an entire studio rebuild. Unresolved additional work gets bounded dependencies before REVIEW/QA; never mark a whole category fixed on one sample. Already-verified work is preserved. This is stabilization: no new features, engines, speculative frameworks or product exposure. If no defect reproduces, deliver truthful test/docs evidence, not invented fixes.

All applicable requirements in source-acceptance.txt remain acceptance. Historical release numbers resolve by current milestone; explicit future/deferred work stays unscheduled. Shared safety applies to every task even where not repeated: same project across studios, immediate nondestructive switching, common sample/frame clock, operations/undo, authoritative existing project/media/security services. Preserve original sources, metadata, durable actual derived outputs AND recipes; unknown fields/versioned atomic backups/newer-format refusal. Protected blobs/index/temp/cache/backups/diagnostics never plaintext or shared across profiles; no equality oracle, keys/tokens/names leakage or automatic uploads. Private Browsing wording/data policy; video-only audio service stays off; RT never waits on IPC/disk/locks or allocates. Never remove recovery fallbacks or quarantine safety/parity tests.

I04 audits existing shared colour/studio transforms only with E03/E06 prerequisites and affected gate evidence; TextSpec for text, current document operation bridge. T03 covers cross-studio journeys, update/format rollback and soaks in each affected task and QA. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and G-CAPTURE/G-TEXT/G-DOCS require actual scoped owner approval before dependent adoption; no new architecture/security policy or production migration inferred. Keep working implementation active if approval absent and continue independent compatible work.

UI follows docs/spec/ux-guidelines.md and shared components/tokens; SP-2 terminology/gestures/undo, SP-3 nondestructive results, UX-3 no hidden/lost data across Quick/Standard/Pro. Written studio-variant reason plus consistency QA. Every visible change includes current help/COVERAGE and real app-harness screenshots; affected/newly possible journey stage has truthful tutorial. i18n uses existing layer/logical CSS. Screenshots never replace save/reopen, actual exports or hash checks.

Windows/macOS/Linux acceptance: record CI/build/unit/native plus relevant real app evidence for each, explicit tested vs unverified and artifact gates. Linux insecure basic_text/unavailable encryption refuses protected profiles/passwords/API-key storage. Hardware/native/RT/soak/app/GPU checks via planning/hw.ps1, isolated MONTAGE_USER_DATA/MM_DATA under TEMP; no live Stable checkout/data. Broad hardware correctness/CPU fallback; no invented speed or 9/10 claims. Reference comparisons internal with recorded app/fixture/hardware/settings and licences; no installs/accounts/purchases.

Licence-sensitive dependencies, SDKs, AI code AND weights, fonts/media, HRTFs, ARA2/ADM/Dolby, plugins/browser/network/publishing and codec paths require proprietary-distribution evidence in docs/DEPENDENCIES.md; no GPL/AGPL product code without review AND owner agreement, LGPL only dynamic/replaceable under required terms. Incompatible item is DEFERRED: keep interface, record feature/reason/unblock/owner need in DEFERRED-FEATURES and report, continue independent scope. No new deferral asserted by this draft. Codec/encoder/FFmpeg change updates CODEC-LICENSING and notices; defaults/build never switched for licensing without owner. No legal conclusion or financial commitment.

Commit rule: after relevant tests pass, commit each validated checkpoint on develop with "1.8.15 <area>: <Id> ... (<Agent>)"; update STATE before every commit and stopping. Runtime work runs typecheck plus relevant tests; full npm test and npm run build once before final checkpoint (native suite if affected). QA runs complete release gates, never reduced by targeted policy. Quote actual command counts/failures, screenshots, Agent, findings and deferred risks in report; HANDOFF/CHECKLIST and docs:map regenerate/check when source/contracts change. Runner alone publishes/pushes/tags; no release-script edits. Draft author makes no product commit.
