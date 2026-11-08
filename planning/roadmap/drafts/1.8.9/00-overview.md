# 1.8.9 Audio post-production - DRAFT

Agent: Codex
Status: draft; not executable queue work; snapshot at HEAD 492ea88.

## Scope and acceptance ledger
| Source requirement | Draft IDs |
|---|---|
| PF2-2 ADR cue list | cue-model, cue-ui |
| PF2-2 loop record with picture | ADR-loop, ADR-recovery |
| PF2-2 sync to original | ADR-sync |
| PF2-2 Foley recording | Foley-cues, Foley-record |
| PF2-2 markers -> SFX placements, Library search | SFX-search, SFX-place |
| PF2-2 dialogue conform after picture changes | conform-plan, conform-apply |
| PF2-2 sound-design/music cue-sheet export | cue-sheet-data, cue-sheet-export |
| PF2-2 DME delivery with MX-10 | DME-map, DME-delivery |
| PQ-8/MT-6 supported dependencies/advisories | PQ8-refresh first |
| MT-1/3 debt/flags | post-debt (D-006/D-007 recheck; no speculative refactor) |
| PQ-3/4/7, HD-1/2/3/4/5 | every feature plus post-help-i18n, post-demo |
| RH-1/DR/T03 restore/crash/rollback, PQ-5/9, QB/WJ/UX | REVIEW, QA, prep, release; shared contract in every task |

## Current-code audit (presence is not a feature pass)
- shared/music/recording.ts has input assignment, arm/monitor rules; punch.ts has sample windows, loop/pre-roll and take bounds. Reuse recordingStore.ts, existing take stacks and recovery; ADR/Foley picture workflow remains missing/unverified.
- shared/music/timebase.ts already defines integer samples and rational fps with exact rounding. Do not schedule another clock.
- shared/montage/markers.ts has point/range marker identity, CSV/text and chapter exports with spreadsheet-formula escaping. Reuse operations, extend cue metadata without changing old marker meaning.
- main/library/service.ts is the existing profile Library service; use its access/search/import rather than an SFX store. No dedicated spotting workflow verified.
- renderer/components/music/RenderMixDialog.tsx currently offers Mix as WAV and explicitly says stems come later. MX-10/Combined is an earlier roadmap prerequisite, not current delivery evidence. Audit at activation and implement only gaps.
- CHECKLIST still includes historical version assignments; current RELEASE-MAP milestone wins. No ADR/Foley/conform/cue-sheet completion proof was found by scoped source search. No tests/app were run for this planning task.

## Dependency and sizing decisions
24 task files: 20 implementation/hygiene tasks and four gates. Each has numbered concrete done-when checkpoints, header, source contract and commit rule. manifest.json is the dependency index. External QA-1.8.8 means verified preceding immersive milestone, not a guessed current pass. post-audit must also verify finished MX-10/Combined, monitoring, take-stack and pro-ingest/conform layers before dependent tasks execute; stop only dependent work when absent.

Scope exceeds ~15 implementation tasks. PROPOSE three useful slices: (A) ADR + Foley (001-009), (B) spotting + conform + sheets (010-015), (C) DME delivery (016-017), with shared debt/help/demo tailored per slice. Every actual split requires its own PQ8 first, review/QA/prep/release and full preservation of remaining requirements. This is a proposal, not new releases or owner gate approval. Keep current version labels/ranges unchanged until activation planner resolves map and renumbers all unpublished successors consistently. Existing final gates here cover the unsplit draft.

Draft filenames use task's explicit 516001+ range; activation maps to PLAN override 5162-5190 and gates 5193/5195/5196/5197 (or approved split suffixes). Ignore stale 3699z / 1.6.13 boilerplate. No queue or RELEASE-MAP edits authorized here. Moved-to-develop footer conflicts with explicit Lane B; remain lane-b. Planning is ignored, must-not-touch tracked files wins over generic commit rule: no force-add/no empty commit.

## Source preservation and applicability
source-acceptance.txt contains full verbatim copies and SHA256 of all 18 named approved sources plus four architecture/map/licensing sources. Full lines remain acceptance where applicable; future/deferred features stay unscheduled. This is a preservation snapshot, not approval to implement unrelated source milestones. Common rules in every task apply SP source retention/recipes, PW relationships, workspace continuity, secure persistence, accessibility, all-platform quality and process gates. RH-2 remains required if existing plugin routes are touched; no new host work. RH-3 applies to any future cloud work, none planned here.

## Readiness check / licences
Use existing synchronized picture/audio timebase and asset relationships; no whole-frame rendering or resolution limit change. I04 compatibility means display picture with current colour pipeline, preserve metadata; no colour replacement. T03 is cross-studio QA, restore/update rollback and recording soak. If earlier production migration was not explicitly approved, retain old store/media/GPU paths. No new constraints needing architecture mutation identified; extension point is stable cue/source IDs and source-version maps within existing optional data. Larger engine needs remain gated.
Licence-sensitive: imported SFX/music/voice permissions and attribution, cue-sheet rights fields, any conform/time-stretch backend, optional professional interchange, export codecs. Reuse reviewed proprietary-safe backends; no new GPL/AGPL bundle or purchase. If blocked, keep adapter/interface and record DEFERRED-FEATURES entry with unblock and required owner decision at activation. No new dependency or legal conclusion is made by this draft.
