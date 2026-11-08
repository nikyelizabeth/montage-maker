# Task (DRAFT - Lane A activation/split reconciliation required)

Status: draft
Id: A-PQ8-refresh
Release: 1.8.16 (milestone draft; proposed slice A, final version unassigned)
Lane: A
Model: sonnet
Size: small
Owns: package.json; package-lock.json; exact dependency pins; docs/DEPENDENCIES.md; support/advisory evidence
Must-not-touch: Stable checkout/data; runner/locks/release scripts; unrelated modules; other active ownership
Tests: npm run typecheck; targeted node --import ./test/ts-hooks.mjs --test test/<audited-feature>.test.ts (bind exact filenames at checkpoint 1); full npm test/build before final checkpoint
Depends: Documents-core QA done; scoped G-DOCS/G-TEXT approvals; latest stabilization QA done (resolve actual IDs at activation)
Agent: runner-assigned at activation
Output: validated SHA(s), report and actual validation evidence
Source: PQ-8 MT-6; core/adoption prerequisites
Slice: A
Kind: implementation

## Goal and acceptance
FIRST task in this proposed release: refresh public npm dependencies within current majors, commit lockfile/licences; dated official Electron/Node/JUCE/FFmpeg support/advisory audit; plan bounded major upgrade before EOL if required without automatic major changes. Reconcile actual core delivered scope, gates and versioned encrypted storage.

## Numbered checkpoints
1. Audit current core, module contracts, source acceptance, prerequisites and exact touched symbols. Done when requirement-to-test ledger identifies verified behavior, missing behavior, bounded ownership and exact commands; applicable gate records exist before adoption.
2. Deliver only the goal's missing behavior. Done when: npm audit --omit=dev, full npm test, typecheck/build and applicable native checks outputs recorded; reachable critical/high fixed or blocks activation. Keep unsupported controls hidden and preserve sources; split >1-3h checkpoints before implementation without losing acceptance.
3. Validate and document. Done when relevant targeted/typecheck and final full-suite/build output are quoted, real harness screenshots where applicable saved/inspected, help/tutorial and traceability current, map regenerated/checked after source/contracts changes, platform evidence honestly labelled and validated work committed under rule below.

## Binding shared acceptance
Read source-acceptance.txt in full: every applicable original requirement is acceptance; current milestone overrides historical numbers. Verify actual Documents-core QA, G-DOCS/G-TEXT approvals and Music expansion notation evidence before edits; implement only missing behavior. Candidate Owns is a ceiling: narrow to exact files/symbols at checkpoint 1. Every checkpoint <=1-3h; split larger work without dropping criteria before implementation/QA.
Read docs/MAP.md and touched module README/contracts. Reuse current project/Library/lifecycle, operation log/undo, jobs, browser sandbox, media-access, shared UI and TextSpec APIs. No editor-private persistence, second engine, unapproved process/store/renderer replacement. I04 uses adopted shared colour transforms (E03/E06 evidence) for embedded media/export; no studio colour pipeline. T03 journeys/restore/rollback/soaks applies at QA. G-DOCS/G-TEXT/G-DATA/G-MIGRATE/G-MEDIA/G-GPU require scoped owner records for applicable adoption/conversion; retain working fallbacks and continue independent compatible work. Stable ids/portable pure TS logic and platform interfaces preserve later collaboration readiness; no DG-7 co-editing or DG-8 full Sheets Studio implementation here.
PQ-2/RH-1: format/app versions, unknown-field retention or explicit read-only/refusal, safe newer-format refusal, atomic write/verify/swap, encrypted pre-migration backup retained >=30 days, rolling backups/restore to copy and safe downgrade. Originals never modified. Protected contents/comments/versions/metadata/filenames/indices/snippets/thumbnails/OCR/temps/autosaves/backups/derivatives stay encrypted per profile, never plaintext disk/shared cache. Lock/cancel/profile changes fail closed preserving work; hidden/decoy isolation, Private Browsing nonpersistence. No script/plugin/macro execution or implicit external-link fetch. No keys/media in logs, no telemetry/automatic upload. Explicit per-document/per-use cloud consent only under current RH-3 model; unsupported protected processing refused.
SP-1/SP-3: preserve metadata/source hashes/stable ids, actual derived output AND recipes; no assumption nondeterministic outputs reproducible. Never remove recovery fallback. Video-only never starts audio service; workspace switching never drops other content or interrupts recordings/exports; RT never waits on IPC/disk/locks. No weakening/quarantining security/encryption/integrity/recovery/recording/parity tests.
Verify exact dependency/font/asset/model-weight licences before adoption, record in docs/DEPENDENCIES.md and notices. Suggested source libraries are unverified candidates. No GPL/AGPL product integration without review and owner agreement; LGPL only dynamic/user-replaceable with obligations. HyperFormula is not approved. If blocked: retain interface, DEFERRED-FEATURES row (feature/reason/unblock/owner decision), report; never silently drop. No purchases/accounts/reference-app installs/legal claims. Codec/encoder/FFmpeg changes update CODEC-LICENSING and notices; no default switch without owner decision.
UX guidelines/shared tokens/components, same gestures/shortcuts/undo labels; written reason for variant. Quick/Standard/Pro changes never hide data or change content. Keyboard/screen-reader access, reduced motion/contrast, 100/150/200% DPI, narrow/detached windows, pseudo-locale; new strings i18n/ICU/locale formatting and logical CSS. Each feature ships truthful docs/help/documents/<feature>.md (notation music), COVERAGE entry, real inspected app-harness screenshots; newly possible J2 stage1, J6 stages1/4/5, J7 stages1/4 get tutorials with hashed fixtures. Notation supports J1 songwriting. No mocked evidence.
All three platforms: CI/tests/artifact launch checks or explicit unverified gaps; critical/high blocks affected platform artifacts, shared risk blocks all. Hardware/app through planning/hw.ps1, isolated TEMP MONTAGE_USER_DATA/MM_DATA only; never Stable or real user data. Flags need docs/FLAGS owner/retirement criteria; keep recovery paths. Targeted feature tests/typecheck during work; full npm test/build before final task/stage checkpoint, native checks if affected. Regenerate/check map after source/contracts changes.
Commit rule upon Lane A activation: commit validated checkpoints on develop with '<resolved release> Documents: <Id> ... (<Agent>)'; update STATE before each commit/stopping; quote actual output/counts/failures, screenshot paths, decisions/risks and Agent in report. Update HANDOFF/CHECKLIST for completed stages. Runner alone publishes; never hand push/tag/publish/install. Draft is no adoption/release authorization.
