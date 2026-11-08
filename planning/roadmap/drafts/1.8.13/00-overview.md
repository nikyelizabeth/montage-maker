# DRAFT 1.8.13 Export and publishing

Agent: Codex
Status: draft; planning complete, no activation or product implementation

Journey status first: targets J4 deliverables/QC/archive, J1 export/reopen, J2 publishing, J3 loudness/chapters and J5 privacy-preserving batch export. Player additions support independent review/listening. No app journey is claimed passing by this planning task.

## Scope and activation

42 task drafts start at 532001 as explicitly requested. task-index.json lists every filename, coverage ID, slice and dependency. source-acceptance.txt incorporates 37 complete sources; source-manifest.json records their byte lengths and SHA-256. Explicitly future requirements in these sources remain future. Old numerical references resolve by milestone through RELEASE-MAP and the PLAN override.

The licensing decision proposes shifting later unpublished versions by two after the mastering split. Resolve the actual version from the authoritative map at activation; do not renumber now. Draft numbers are not live queue numbers: Lane A activation maps approved bounded tasks into 5322-5350 (steps 1-5), REVIEW 5353, QA 5355, prep 5356, release 5357. A second approved part uses 5357za/zb etc and zw/zx/zy/zz gates. Additional slices need map/range reconciliation; never overflow into PLAN 5360. This Lane B task does not edit queues or the release map.

Dependencies use task slugs (EX13- prefix in headers); comma-separated names mean all are required. Prior foundations and scoped owner decisions are explicit external prerequisites, not presumed passes. At activation each approximate ownership header must be narrowed to audited files; these drafts confer no authority outside the activated task.

## Proposed split (not enacted)

There are 33 feature/maintenance drafts before shared delivery tasks, exceeding the approximately 15 implementation-task threshold. Preserve all work in these user-visible slices:

1. A1 Queue and social delivery: first PQ-8 refresh, audit, W2, queue persistence/controls, W3, short-form templates, O2/auto-chapters and O4. Useful multi-output journey with saved variants and restart-safe jobs.
2. A2 Formats and QC: O1/O3, format capabilities, precision/colour, multichannel, CC-9 formats/crops, metadata privacy, QC dependency/analysis/report, background/batch, relevant debt tasks. This is still large: split further at activation into formats/privacy and QC/background if measurements require it, maintaining explicit dependencies and complete release gates.
3. B Publishing/LAN: official API upload/scheduling and optional network-render decision/adapter. A new process/security design needs scoped owner approval; no approval retains that dependent feature as deferred while independent work continues.
4. C Player: OS controls/mini-player, subtitle offset/style/opt-in provider, lyrics/visualizer and licence-clean casting. Casting may need a decision brief or licence deferral; preserve its interface and acceptance.

These are proposals, not approval of additional architecture/releases. Replicate PQ-8 FIRST and ALL templates (onboarding/help, demo, i18n, benchmarks/journeys, REVIEW, QA, prep, runner release) for EACH activated release. No gate serves multiple independently published releases. Refresh preceding-slice dependencies to actual completed QA IDs. The current draft's broad A label groups A1/A2 only; task-index.json gives exact coverage for activation.

## Current implementation audit (read-only evidence, not test results)

| Area | Existing implementation observed | Planned missing work |
|---|---|---|
| W2/W3/social | outputLimits.ts already lists 4K/vertical/square presets | Whole-project reframing preview/undo, saved output variants, dated target validation; reuse earlier variations/smart reframe |
| W4/NF-9 | jobs.ts resumeJob/resumeQueue, lock hooks and disk-full handling; scheduler.ts resource priorities/admission | Immutable multiple-project/output persistence, reorder/history and explicit restart/session-limit evidence; no second queue |
| O1/CC-9 | Existing capture and frame/image paths named in source audit, images/sharp pipeline | Full-output still/sequence/GIF semantics and extended licence-clean formats; source timestamp verification |
| O2/CP-12 | markers.ts chapterMetadata handles offsets/ranges/escaping, render.ts imports it | Export title/default/copy-list UI and reviewable auto-proposals; no duplicate chapter writer |
| O3/SF-13 | segmentGraph.ts content keys; render.ts segmentCacheTag and background Want | Full-vs-smart correctness, every parameter invalidation, measured pause-on-playback and profile cache evidence |
| O4 | Existing normalization/A7 in feature inventory | Preset selection plus measured post-export LUFS/peak reports; reuse mastering processors |
| FMT-1/I04 | outputLimits.ts RES_MAX=8192, hardware H.264 max=4096; hdr.ts HDR_PIX=yuv420p10le; segmentGraph.ts includes 8-bit graph tails | Probe per-codec/encoder limits and whole-pipeline depth/chroma preservation; never blanket-remove limits |
| AUD-MC | Earlier channel layout registry and mastering/immersive milestones are dependencies | Delivery channel order/masks/layout metadata/format ceilings, no duplicate spatial engine |
| IG-6 | Shared import metadata retention required by SP-1 | Default private identifier stripping with keep/edit preview while retaining colour/timing/layout/chapters |
| PW-3 | exportChecks.ts runs preExport checks and fixes via applyOps; CHECKLIST L6 pure checks recorded | Dependency/signal QC and safe fixes, attached report, immutable render/publish snapshot revalidation |
| SF-16 | Existing queue and operations | Mixed-media batch selection/preview/per-file outcomes and retry |
| CX-2/SF-30 | Inventory says planned | Official-provider contracts first; optional LAN helper decision first, no assumption of permission for process/security policy |
| LB-4 | MediaPlayer.tsx already loads text subtitles/tracks and subtitleScale | Offset/style/provider, MediaSession/mini-player, lyrics/visualizer/casting; targeted inspected Player files had no corresponding matches for these additions |

Absence from a targeted search is not a repository-wide proof. CHECKLIST W2/W3/W4 window-placement/presets and O1 operation-approval are DIFFERENT IDs: their checkmarks do not prove Export features done. Inventory rows retain planned/partial status. Current docs/benchmarks/real-world contains README only; no measured Video-vs-Resolve result was available there. Activation must use current evidence or label the comparison partial; no invented score or reference install.

## Coverage and preservation

| Source rows | Draft owners (see exact filenames in task-index.json) |
|---|---|
| W2 | W2-aspect-switch |
| W3 | W3-social-batch |
| W4/NF-9 | queue-persistence, queue-controls, W3-social-batch |
| O1 | O1-gif-seq-still |
| O2 | O2-chapters |
| O3 | O3-smart-render |
| O4 | O4-loudness-presets |
| FMT-1/I04 | format-capabilities, precision-colour |
| AUD-MC | multichannel |
| CC-9 | CC9-formats, CC9-crops |
| CP-12 | auto-chapters |
| SF-6 | W2/W3, short-form-templates, chapters/auto-chapters |
| SF-13/SF-16 | background-render, batch-processing |
| SF-30 | network-gate, network-adapter |
| CX-2 | publishing-contracts, publish-upload, publish-schedule |
| IG-6 | metadata-privacy |
| PW-3 | QC-dependencies, QC-analysis, QC-report-fixes |
| LB-4 | player-controls, player-subtitles, player-lyrics-visualizer, player-casting |
| PQ/HD/CL/UX/MT/QB/WJ/RH/T03 | First refresh/audit, debt tasks, binding shared acceptance, ALL templates and gates |

All seven held W2/W3/W4/O1/O2/O3/O4 files are copied verbatim inside their owning drafts, including extra test runs and failure/visual checks. Historical routing/commit subjects resolve to current rules without reducing acceptance. Every applicable source line is incorporated, while unrelated future scope is explicitly unscheduled. Cross-cutting safety/quality applies to each relevant draft.

## Readiness, licences and constraints

I04 reuses shared colour with E03/E06 prerequisites; T03 cross-studio/update/format rollback/soaks is explicit in bench-journeys and QA. Existing engine/store remains authoritative until applicable owner gates pass. Encoder, project canvas, preview, full-resolution processing and delivery limits are independent. Keep proxies, overflow-safe RAM/VRAM/disk preflight and streaming tile/row still writers. Extreme-resolution engine adoption stays in the following milestone with go/no-go; no real-time 16K/32K or unsupported hardware encode claim.

Extension points: immutable job snapshot/capability records, precision/chroma/layout metadata, profile-owned cache/analysis/report storage and provider adapters. No new measured readiness constraint is asserted; no out-of-ownership readiness file changed.

Licence-sensitive items include FFmpeg/build/encoders, HEIC/HEVC/AVIF/intermediates, high-depth still writers, podcast/publishing API SDKs, casting protocols/helper dependencies. Verify official terms at implementation; preserve proprietary-safe policy and CL-5 notices. No purchase/sign or licensing-driven defaults/build switch. Any blocked feature keeps its interface and enters DEFERRED-FEATURES with reason, unblock and owner decision in the activated task, never silently removed. No deferral is falsely asserted from an unperformed licence audit.

CC-9's requested 10-bit PNG needs standards/storage representation verification (possibly 10-bit signal retained in supported 16-bit storage), not an invented native PNG depth. Default GPS/device stripping must not discard required colour/layout/chapter metadata.

MT-1 bounded relevant debt: D-002 encoder/hardware cycle and D-005 protected path evidence; PQ-8 and format audit add maintenance. Other cycles are outside scope; avoid unrelated refactor or speculative quotas. MT-3 new temporary paths require owner/purpose/retirement entries; never delete recovery fallbacks. MT-6 support/advisory audit comes first.

## Planner validation

Planning-only Tests: none; product suites and app harness are not run or claimed passing. Structural/source-preservation validation results are recorded in planning/reports/PLAN-draft-1.8.13.md and validation.txt. All output is ignored planning content; task forbids tracked-file changes, so no commit is made. Lane B remains on lane-b and touches no source or live queue.
