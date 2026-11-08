# 1.8.3 draft overview

Agent: codex
Status: draft; planning only, not an activated queue

Journey status first: this session ran no product journeys and makes no new pass claims. Scope serves captions J2/J4/J7, podcast J3, document/storyboard J6 and alternate musical takes J1. T03/QA require real save/close/reopen/export and regression evidence.

## Decision and proposed split
Codex decision: keep all scope in a draft, propose three user-visible slices: A caption creation/styling/interchange/fonts/templates (492001-492012); B aligned document actions/translation/text editing/podcast (492013-492021); C shared boards/rough cuts/take stacks (492022-492028). 33 implementation/support tasks exceed the 15-task threshold (and normal 6-8 feature target); refine each slice further if the activation audit exceeds 1-3h per task. Shared debt/help/i18n/demo/journey work 492029-492033 must be apportioned to EACH shipped slice, not deferred until the last. Each slice needs its own first PQ-8 refresh and REVIEW/QA/prep/release gates. The four milestone gate drafts are templates for this activation split, not permission to ship a subset without gates.
No version is reserved or renumbered here: the authoritative map still assigns this milestone 1.8.3. Lane A activation reconciles the approved mastering split's future +2 renumbering and all later unpublished plans/inventory/maps together, checks collisions and uses PLAN split prefixes 4957za..zz where required. Do not promote these six-digit draft names verbatim: user explicitly requires numbering from 492001; active PLAN range is 4922-4950 plus 4953/4955/4956/4957 and split prefixes. Queue and map remain untouched.

## Implementation audit (read-only, current HEAD)
- src/shared/mediaIndex.ts: Transcriber/currentTranscriber/registerTranscriber and bounded transcript segments exist; CHECKLIST line 131 explicitly says engine hook only. K9 adds licensed runtime and timed-caption integration, not a new index.
- src/shared/montage/text.ts and ScriptDialog.tsx/TextPanel.tsx already support timed scripts and SRT import. test/text*.test.ts exist. T2 adds gaps (VTT, encoding, transform/export) preserving SRT and existing script behavior.
- renderer text/fonts.ts has imported FontFace loading, generation/missing checks, installedFonts API and common families; types.ts stores ImportedFont. T3 extends catalog/licence/exact export, no duplicate font loader.
- helpTopics documents titles, timed scripts and SRT. CA-TITLE extends existing display titles/styles. Existing storyboard.ts/Storyboard.tsx concern montage organization; document board must not be falsely marked complete from that name.
- shared/documents/model.ts explicitly says pure types/validators not wired to app; this is not proof Documents or boards ship. All prerequisite later-layer status must be audited at activation.
- No claim of completed templates, alignment, translation, NF-2/NF-8, boards, rough-cut or take stacks follows from broad searches. Acceptance below is missing-slice planning, not tested implementation evidence.

## Readiness check
Keep TextSpec/common clock, pure shared operations, IDs/resolvers and existing serialisation authoritative. I04 only integrates earlier shared colour transforms (E03/E06); no independent text/colour engine. T03 covers cross-studio restore, update/rollback and soak in journey-bench/QA. Documents/text/capture replacement needs respective gates; G-DATA/G-MIGRATE/G-MEDIA/G-GPU never inferred. New extension point constraints recorded here for Lane A carry-forward: exact script-to-word/source-range mapping must survive repeated text/reorder and VFR/tempo conversion; board card IDs and alternate take links remain stable across operations and derived outputs. No architecture file edit authorized here.

## Licensing and safety
K9/DO-1 engines and model weights, translation/TTS providers, downloaded fonts, template/demo assets are licence-sensitive. No binary/weight redistribution assumed from code licence. Retain replaceable interfaces and defer unsupported items via DEFERRED-FEATURES with reason/unblock/owner decision at activation; no feature silently removed. Current proprietary-safe policy and stricter protected-profile rules override old T3 permissive wording. K11 include mode applies only to non-protected media and sanitized package-relative references; no private paths/profile data. Protected unsupported paths fail closed (D-005); cannot solve a caption feature by plaintext staging.

## Acceptance provenance
source-acceptance.txt preserves all PLAN-named addenda, architecture/map/licensing documents, original held tasks, feature inventory and roadmap verbatim. source-hashes.json verifies source bytes. Five old task bodies are also embedded unchanged in their primary task; their obligations including full tests twice survive, historical release-note destinations route to current prep. All applicable source requirements are binding, explicitly future items remain deferred. No tests were run for product code; this is planning-only.

## Coverage and files
- [492001-CA-PQ8-refresh.md](492001-CA-PQ8-refresh.md): PQ-8 MT-6
- [492002-CA-contract-audit.md](492002-CA-contract-audit.md): all I04 T03
- [492003-CA-K9-runtime.md](492003-CA-K9-runtime.md): K9
- [492004-CA-K9-timed-track.md](492004-CA-K9-timed-track.md): K9
- [492005-CA-T2-subtitle-io.md](492005-CA-T2-subtitle-io.md): T2
- [492006-CA-T3-font-catalog.md](492006-CA-T3-font-catalog.md): T3
- [492007-CA-font-download-export.md](492007-CA-font-download-export.md): T3
- [492008-CA-T1-caption-styles.md](492008-CA-T1-caption-styles.md): T1
- [492009-CA-styled-burn-in.md](492009-CA-styled-burn-in.md): ST-2 I04
- [492010-CA-title-presets.md](492010-CA-title-presets.md): CA-TITLE
- [492011-CA-K11-template-format.md](492011-CA-K11-template-format.md): K11
- [492012-CA-template-gallery.md](492012-CA-template-gallery.md): K11
- [492013-CA-alignment.md](492013-CA-alignment.md): DO-1
- [492014-CA-document-actions.md](492014-CA-document-actions.md): CA-DOC
- [492015-CA-caption-translation.md](492015-CA-caption-translation.md): SF-5
- [492016-CA-transcript-panel.md](492016-CA-transcript-panel.md): NF-2
- [492017-CA-text-cut-operations.md](492017-CA-text-cut-operations.md): NF-2
- [492018-CA-filler-silence-review.md](492018-CA-filler-silence-review.md): NF-2
- [492019-CA-podcast-preset.md](492019-CA-podcast-preset.md): NF-8
- [492020-CA-podcast-levels-chapters.md](492020-CA-podcast-levels-chapters.md): NF-8
- [492021-CA-podcast-camera-export.md](492021-CA-podcast-camera-export.md): NF-8
- [492022-CA-board-model.md](492022-CA-board-model.md): DC-7 DO-8
- [492023-CA-storyboard-board.md](492023-CA-storyboard-board.md): DC-7
- [492024-CA-brainstorm-board.md](492024-CA-brainstorm-board.md): DO-8
- [492025-CA-rough-cut-matching.md](492025-CA-rough-cut-matching.md): SF-9
- [492026-CA-rough-cut-apply.md](492026-CA-rough-cut-apply.md): SF-9 DC-7
- [492027-CA-take-recognition.md](492027-CA-take-recognition.md): SP-1 PW-9
- [492028-CA-take-stacks.md](492028-CA-take-stacks.md): SP-1 PW-9
- [492029-CA-debt-flags.md](492029-CA-debt-flags.md): MT-1 MT-3
- [492030-CA-help-onboarding.md](492030-CA-help-onboarding.md): PQ-4 HD-1 HD-2
- [492031-CA-i18n.md](492031-CA-i18n.md): PQ-3
- [492032-CA-demo.md](492032-CA-demo.md): PQ-7
- [492033-CA-journey-bench.md](492033-CA-journey-bench.md): T03 QB WJ
- [492090-REVIEW-1.8.3.md](492090-REVIEW-1.8.3.md): gate
- [492091-QA-1.8.3.md](492091-QA-1.8.3.md): gate
- [492092-prep-1.8.3.md](492092-prep-1.8.3.md): gate
- [492093-R-release-1.8.3.md](492093-R-release-1.8.3.md): gate

Coverage: K9 (runtime/timed track), K11 (format/gallery), T1 (caption styles), T2 (subtitle I/O), T3 (catalog/download/export), CA-DOC (document actions), CA-TITLE (title presets), NF-2 (panel/cuts/removal), NF-8 (preset/levels/camera export), SF-5 (translation), SF-9 (matching/apply), DC-7 (board model/storyboard/apply), DO-1 (alignment), DO-8 (brainstorm), SP-1 and PW-9 (recognition/stacks). Earlier AI-foundation duplicate/session/graph/metadata work is reused and regression-tested, not scheduled twice. Cross-cutting PQ/HD/UX/MT/QB/WJ/RH/I04/T03 obligations apply to every affected slice.
