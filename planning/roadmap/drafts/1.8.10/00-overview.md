# 1.8.10 Advanced AI ? DRAFT, not a live queue

Agent: codex
Result: done (draft planning only; no implementation or release approval)

## Journey status first
This task creates no new passing journey stage. Current app evidence was not executed. Draft targets J1 songwriting/practice/vertical promos, J2 editing/reframing/dubbing/thumbnails, J3 cleanup/stems, J4 continuity/edit/finishing/deliverables and J5 cutouts/restoration. J6 table-read voice reuse is secondary; no new J7-specific stage claimed. Implementation refresh must use current journey and same-studio benchmark gaps. docs/benchmarks/real-world/ currently contains only README.md, explicitly saying results are unknown until actual runs. No quality score or runtime pass is inferred.

## Authority and activation
Lane B task PLAN-draft-1.8.10 takes precedence over stale text in the copied PLAN. Draft task numbering starts 520001 as explicitly requested; implementation/support tasks occupy 520001..520032, followed by PLAN override gate names 5233/5235/5236/5237. At activation Lane A/manager maps these draft filenames to live reserved 5202..5230 steps and approved split suffixes; do not copy conflicting numbers blindly. No live queues or release maps changed here.
The bottom task note says ?Moved from lane B ... commit on develop?; it conflicts with the explicit present LANE B instruction. Codex decision: remain on lane-b, never switch/merge/rebase. git log develop..lane-b returned no commits, so there was no prior Lane B draft work to redo. Planning is ignored and task forbids tracked edits: no force-add or artificial commit. Generated execution tasks carry the required validated-checkpoint commit rule for future Lane A work.
The explicit report/STATE/status/log deliverables are administrative exceptions to Owns; all substantive draft output is inside this folder. Entry dirty file planning/app/checks/codex-daw-soak.mjs is unrelated and must not be committed or altered.

## Proposed split ? decision at activation, no renumbering here
32 implementation/support tasks exceed the requested ~15 threshold and parent ~8-feature guidance. Propose four user-visible slices, each retaining its own refreshed PQ-8, applicable help/i18n/demo and independent review/QA/prep/release gates:

1. Actions and routing: 01..08; useful per-task provider selection, approved project actions and quick actions. Prerequisites verified AI provider foundation, cross-studio operation support and workspace permissions. No dependency on new image/audio enhancement executors.
2. Visual enhancement: 09..15, 19..21; safe derived-job integration, interpolation/restoration/reframe/masks, existing export surfaces and morph cut. Export/surfaces task scope in this slice excludes audio/dubbing dependencies until their slice. Audit 09 into small safety integration checkpoints rather than a new architecture; split further if measured >3h or unresolved gates. Preserve full acceptance union across slices.
3. Audio and musical assistance: 16..18, 22..25; voice/stems/dereverb, consent-aware dubbing, editable MIDI songwriting and practice. Depends on shared job safety 09 and validated operations 07; move audio-specific surfaces/export integration from 19/20 into this slice. No cloning without consent; no recording engine changes.
4. Continuity and integration: 26..27 plus accumulated T03/AE-12 evidence 32. User-named observations and suggestions only; depends on shared cache/job safety, not a new universal subject model. Support 28..31 is repeated or scoped appropriately per slice, not postponed beyond features. Each slice gate runs full regression while review focuses on its own diff.

This is a PROPOSAL, not new task groups/releases adopted by Lane B. Before activation the manager must assign current unused versions, suffix filenames (parent gives 5237za..zb with zw/zx/zy/zz gates for part two), update all later unpublished maps consistently, and generate per-slice gates. Published versions never change. Licensing decision also approves a pending +2 shift after the 1.6.12 split: do not apply that shift in this future draft; resolve Advanced AI by milestone at activation. If no split adopted, all 32 tasks and all four gates remain required for this single milestone; no scope silently drops.

## Current-code audit (read-only, 2026-11-07)
- docs/CHECKLIST.md lines 128, 180..192 records closed operation schema/dry-run/risk/atomic batches, local assistant, Suggest/Edit preview/subset/undo, existing cloud adapters and encrypted chats. Several historical real-model checks remain unverified; checked boxes are not proof of this release working.
- src/shared/assistant/cloud.ts has two adapters (openai-compatible, anthropic), a single config, HTTPS/loopback URL checks, explicit text-only/protected-text exclusions. Foundation provider registry/Gemini/local/custom/discovery/BYOK/local-only is a prerequisite to audit, not permission to build a second registry. AI-P and AI-A CSV dependencies are circular at feature level; draft DAG resolves foundation before actions, actions do not gate provider capability discovery.
- src/shared/assistant/suggest.ts, src/main/ai/assistant.ts, renderer store/assistant.ts and shared/oplayer/{types,plan,defs,audit}.ts are reuse points, not replaceable chatbot/tool paths. The guessed schema.ts does not exist; do not plan against it.
- src/main/models/{manager,download}.ts and main/index/ortRuntime.ts exist. Inventory AE-1..6/AI-SR says planned; do not claim mature Enhance worker/export or GPU acceleration from those files alone. Task 02 must verify prior milestone evidence before executor tasks start.
- src/shared/documents/model.ts declares DerivedInfo kinds and source/model/version/settings/reversible links, with header explicitly saying not wired to app. Its pure model is not durable output storage or permission to migrate projects. Existing per-document undo ownership must be reconciled with one-undo plans; refuse unsupported cross-document atomic application.
- Source search for interpolation/deflicker/reframe/dereverb/voice isolation/background removal/restoration found descriptive derived types and unrelated interpolation references, no advanced AI implementation. shared/setup.ts explicitly describes interpolation as future. No runtime feature absence claim beyond this bounded search.
- test/{assistant,assistantSuggest,assistantChats,cloud,cloudUi,models,timebase,documentLinks}.test.ts are existing focused regression candidates; new named tests in drafts are planned additions, not files asserted to exist or tests asserted passing.
- docs/DEBT.md D-004 loader/bridge and D-005 protected-path evidence are relevant audit candidates; do not repeat resolved cleanup. Task 28 records disposition/flags; optional additional code cleanup requires measured benefit. D-005 is an existing constraint, not a newly proven leak.

## Scope-to-task acceptance ledger

| Source/inventory scope | Draft task numbers | Preserved details |
|---|---|---|
| AE-7 / AI-FI | 09..11, 19..20, 32 | generated flags, VFR/timebase, cut detection, occlusion/artifacts, audio sync, CPU flow fallback; no game FG |
| AE-8 | 12, 19..20, 32 | restoration, deflicker/temporal consistency, prior denoise/deblur/compression/low-light/colour foundation reuse |
| AE-9 | 13..14, 19..20 | subject-aware panel/aspect reframe, manual correction, variant overrides |
| AE-10 | 15, 19..20 | shared masks/background cutouts, refinement and alpha/temporal parity |
| AE-11 | 16..18, 19..20 | voice isolation, denoise, stems, dereverb, existing mixer/offline pipeline |
| AE-12 | 32 and QA | feature integration plus protected/privacy/restore/real-export/hardware coverage |
| AI-P routing | 02, 04..05 | provider foundation not duplicated; task-specific model/capabilities/local-only, review off/cost shown first |
| AI-A | 06..07 | validated operations, preview/diff, destructive/publishing approval, single undo, audit/capabilities/injection defences |
| AI-SR carry-forward | 02..03, 09, 12, 19..20 | licence-reviewed multistage tiled super-resolution, seams/temporal consistency, CPU fallback and AI-enhanced labels; reuse foundation |
| SF-10 | 21 | previewed local/flow morph cut, working dissolve fallback |
| SF-17 | 22..23 | translate/re-voice, recorded speaker similarity consent, original preserved and AI-dubbed label |
| MS-4 | 24 | key/tempo-aware chord/melody/bass/drum editable MIDI only, preview and undo |
| MS-10 | 25 | pitch-preserving slowdown, loops, stems, editable pitch/chord display |
| SW-9 | 08 | vertical captions, stem export, timestamped thumbnail through validated permissions/preview/undo |
| PF2-1 | 26..27 | user-named people, location/wardrobe/props/angle/screen direction, all continuity warnings, reverse coverage, sequence grouping, suggestions only |
| PQ-8 / MT-6 | 01 | FIRST task refresh current majors, advisories/support status, separate major-upgrade proposal |
| MT-1/3/5 | 28 and every task | relevant debt/flags, bounded contracts, evidence and checkpoint commit |
| PQ-3 / PQ-4 / PQ-7 / HD | 29..31 and features | current help at feature completion, onboarding, i18n/pseudo-locale, demo copies, real screenshots/tutorials |
| I04 / T03 / RH-1..3 / SP / UX / QB / WJ / PQ-1/2/5/9 | 02,09,32 and all gates | approved colour reuse, serialisable adapters, no migration implied, output retention/rollback/soaks, privacy/recovery, measured budgets and three-platform artifacts |

No scoped OLD K/E/A/etc. row is reassigned by this PLAN: no queue-hold task is copied or rewritten. AE-7..12 and listed addendum IDs are NEW rows. Existing X2/AE-1..6 are dependencies; preserve original acceptance at activation if missing foundation work is split. Future SF-22/23/32/33, PF2-8 subject model, cloud/web edition, later extreme-resolution executor and unsupported licensed engines stay future/deferred, never smuggled into this milestone.

## Readiness and licensing check
Design fits existing timebase, media-id/resolver, cache/jobs, operation and capability interfaces. I04 integrates only previously approved shared transforms (E03/E06 prerequisites verified); T03 is explicit in integration/QA. New extension needs: optional temporal windows/halo, generated-frame provenance, consent scope, retained outputs and recipe staleness; preserve those through current formats/adapters without a new store or engine. Constraints are recorded here within authorized ownership; no out-of-scope architecture file edits. THEORY/PLANNED/TESTED remain distinct.
Risk flags: interpolation/restoration/separation/matting/SR/songwriting/voice models, weights and vendor runtimes require separate official licence verification; GPL/AGPL and paid or ambiguous output rights cannot be assumed proprietary-safe. Adapter slots remain and failed candidates are DEFERRED with reason/unblocker/owner decision. No candidate licence was verified externally in this planning task, no feature is newly declared licence-blocked and no licence was purchased.
Cloud and voice requirements do not override current text-only/protected exclusions. Per-use consent is necessary but not sufficient: existing central policy and RH-3 worker/key safeguards must already permit the exact path. Until then local-only/refusal retains all acceptance without inventing a new security exception. New engine/process/render-after-master architecture or production adoption remains owner-gated; compatible independent work continues.

## Draft task files

| File | Scope |
|---|---|
| [520001-PQ8-refresh.md](520001-PQ8-refresh.md) | PQ-8 / MT-6 |
| [520002-foundation-audit.md](520002-foundation-audit.md) | AE-1..6 / AI-P / AI-SR / I04 |
| [520003-model-licences.md](520003-model-licences.md) | AE-7..12 / AI-SR / AI-FI |
| [520004-routing-policy.md](520004-routing-policy.md) | AI-P routing |
| [520005-routing-ui.md](520005-routing-ui.md) | AI-P routing / review |
| [520006-action-plan-validation.md](520006-action-plan-validation.md) | AI-A |
| [520007-action-plan-apply.md](520007-action-plan-apply.md) | AI-A |
| [520008-quick-actions.md](520008-quick-actions.md) | SW-9 |
| [520009-derived-job-safety.md](520009-derived-job-safety.md) | AE-7..12 / SP-3 |
| [520010-interpolation-timebase.md](520010-interpolation-timebase.md) | AE-7 / AI-FI |
| [520011-interpolation-executor.md](520011-interpolation-executor.md) | AE-7 / AI-FI |
| [520012-restoration.md](520012-restoration.md) | AE-8 |
| [520013-smart-reframe-analysis.md](520013-smart-reframe-analysis.md) | AE-9 |
| [520014-smart-reframe-apply.md](520014-smart-reframe-apply.md) | AE-9 |
| [520015-background-masks.md](520015-background-masks.md) | AE-10 |
| [520016-voice-isolation.md](520016-voice-isolation.md) | AE-11 voice isolation / denoise |
| [520017-stem-separation.md](520017-stem-separation.md) | AE-11 stems |
| [520018-dereverb.md](520018-dereverb.md) | AE-11 dereverb |
| [520019-enhancement-surfaces.md](520019-enhancement-surfaces.md) | AE-7..12 / MP-4 / AE-1..6 reuse |
| [520020-export-enhancement.md](520020-export-enhancement.md) | AE-7..12 export integration |
| [520021-morph-cut.md](520021-morph-cut.md) | SF-10 |
| [520022-dubbing-consent.md](520022-dubbing-consent.md) | SF-17 consent |
| [520023-dubbing-render.md](520023-dubbing-render.md) | SF-17 |
| [520024-songwriting.md](520024-songwriting.md) | MS-4 |
| [520025-practice-transcribe.md](520025-practice-transcribe.md) | MS-10 |
| [520026-continuity-observations.md](520026-continuity-observations.md) | PF2-1 observations |
| [520027-continuity-suggestions.md](520027-continuity-suggestions.md) | PF2-1 suggestions |
| [520028-debt-and-flags.md](520028-debt-and-flags.md) | MT-1 / MT-3 / D-004 / D-005 |
| [520029-PQ4-help.md](520029-PQ4-help.md) | PQ-4 / HD-1..4 |
| [520030-PQ3-i18n.md](520030-PQ3-i18n.md) | PQ-3 |
| [520031-PQ7-demo.md](520031-PQ7-demo.md) | PQ-7 |
| [520032-AE12-integration.md](520032-AE12-integration.md) | AE-12 / T03 / I04 |
| [5233-REVIEW-1.8.10.md](5233-REVIEW-1.8.10.md) | Release gate |
| [5235-QA-1.8.10.md](5235-QA-1.8.10.md) | Release gate |
| [5236-prep-1.8.10.md](5236-prep-1.8.10.md) | Release gate |
| [5237-R-release-1.8.10.md](5237-R-release-1.8.10.md) | Release gate |
