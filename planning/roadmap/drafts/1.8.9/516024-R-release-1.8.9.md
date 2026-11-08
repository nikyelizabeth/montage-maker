# Task (DRAFT - activation refresh required)

Status: draft
Id: R-release-1.8.9
Release: 1.8.9
Lane: A
Model: sonnet
Size: small
Owns: planning/reports/R-release-1.8.9.md
Must-not-touch: stable checkout/data, runner scripts/locks, unrelated modules, queues outside activated task
Tests: Runner release checks only; agent copies actual release result
Depends: prep-1.8.9
Output: validated commit SHA(s), report with Agent and actual evidence
Kind: release
Version: 1.8.9

## Goal / source coverage
PF2-2 with MX-10 and applicable cross-cutting source requirements. Runner-only automatic release using existing release-auto.ps1 -Version 1.8.9 after gates; copy release-result.md into report. Agent never publishes by hand.

## Numbered checkpoints (bounded 1-3h each)
1. Audit the named slice and current source requirements, exact symbols/contracts and test evidence; narrow ownership. Done when missing behavior, expected fixtures and dependency completion are recorded without redoing verified work.
2. Complete this slice within existing architecture. Done when: Runner release result proves required checks and artifact publication; output SHA/version/platform status recorded truthfully; unresolved critical/high blocks publication.
3. Verify and document the slice. Done when required actual checks and failures are quoted, help/tutorial/screenshot and source traceability are current, recovery/security and platform limitations are explicit, map checks pass where needed and each validated checkpoint is committed. If scope exceeds the time bound, preserve all remaining acceptance in dependency-ordered follow-ups before review/QA.

## Binding acceptance / execution contract
Read source-acceptance.txt in full and apply every relevant requirement; current milestone and explicit owner gates override historical version numbers. Audit current code before implementation; keep earlier verified layers and source criteria. Do not start a second recorder, mixer, search index, renderer or project store. Read docs/MAP.md, touched module READMEs and timing/lifecycle/security/media-access contracts; narrow Owns to exact paths before activation. Any checkpoint estimated above 3h must split before execution with all acceptance preserved.
J4 sound mix and deliverables are primary; protect existing J1 music/video and J3 cleanup/export stages. One project, independent synchronized timelines, nondestructive workspace switches; switching never interrupts recording/jobs or drops plugin/MIDI/video/automation state. Video-only never starts audio service. Integer samples and rational frames use canonical timebase; preserve source timecode/BWF/iXML and project links. Originals and actual derived outputs plus versioned recipes/hashes retained, undoable through existing operations. Never silently discard overrides, unsupported or unknown saved data.
No protected plaintext on disk/shared caches, no cross-profile metadata/search/preview, no keys in audio service. Use existing profile-scoped media access and encryption, including cue text, exports, backups, analysis and diagnostics. Lock/decoy/project transitions revoke stale access. No RT allocation, blocking IPC, disk or locks. External files/text are untrusted and bounded; no automatic upload. Consent/licence checks for media/voices; no unsupported security/legal claims. No purchases/accounts/installations. GPL/AGPL excluded without reviewed owner agreement; LGPL only dynamically linked/replaceable with obligations. Record third-party terms in DEPENDENCIES/notices; codec changes also CODEC-LICENSING. If licence-blocked, preserve interface, record feature/reason/unblock/owner decision in DEFERRED-FEATURES and report; continue independent work.
Existing architecture only. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and G-CAPTURE/G-TEXT/G-DOCS require recorded scoped owner approval before respective production adoption. I04 is compatibility with current colour-managed picture (E03/E06), no colour engine work; T03 integration/rollback/soak at QA. No new engine/process/security policy inferred from this draft.
UX guidelines/shared components/tokens/command registry; variant needs written reason and consistency QA. Keyboard/list alternatives, focus, contrast, reduced motion, privacy-safe notifications. Quick/Standard/Pro never hide data/change content. i18n catalogues, locale formatting and logical CSS. Every visible slice ships current docs/help page, COVERAGE entry, offline F1/context help and inspected REAL harness screenshot; newly possible journey stages ship truthful fixture tutorials. No mock screenshots or fake controls.
Acceptance covers Windows/macOS/Linux: tests/build and appropriate native/launch evidence; explicitly label gaps. Resource priorities protect RT recording before preview/export/AI, CPU/low-end fallback, no forced model download. Use latest measured studio benchmarks and budget ratchets; reference comparisons internal, same fixture/settings/version, no invented scores or external-app installs. Preserve compatibility/backups/atomic writes/newer-version refusal and Private Browsing no-backup/no-identifying-history rules. Never quarantine encryption/security/integrity/recovery/recording/parity tests. Record failing-then-passing tests in FLAKY.
Checks: npm run typecheck plus relevant tests while working; full npm test and npm run build once before last checkpoint; native/RT tests when touched via planning/hw.ps1; harness only isolated MONTAGE_USER_DATA/MM_DATA under TEMP, lane B hardware via hw.ps1. Regenerate/check docs map after source/contracts. Quotes of actual output, counts, failures, screenshot paths and unresolved risks in report; never fabricate passes.
Commit rule: commit each validated checkpoint on develop (or explicitly assigned lane-b only for eligible low-risk work), subject "1.8.9 audio post: <Id> ... (<Agent>)". Update STATE before each commit and stop. Preserve stable checkout/data and all runner/lock scripts. Runner alone publishes/releases; no hand push/tag/install. Significant-risk independent review follows CURRENT-RULES: senior-engineer only for new written architecture/security design; qa-engineer at whole-stage gate, never both for same step.
