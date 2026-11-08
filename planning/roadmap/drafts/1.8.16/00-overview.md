# Documents depth 1.8.16 draft
Agent: codex
Status: DRAFT; planning only. No runnable promotion, implementation, gate approval or release.

Journey status first: current J2 stage1, J6 stages1/4/5 and J7 stages1/4 are planned/not yet. No full journey run in this planning task. Notation serves J1 songwriting; no completeness/score claims.

## Authority and proposed split
Codex decision: this Lane B task explicitly requests 544001 onward; PLAN activation range 5442-5477 requires manager reconciliation. Old 3710-3799 ranges/numbers are historical. Direct Lane B instruction wins over stale moved-to-develop note. No branch switch/merge/rebase or tracked edits/commit. Queue and RELEASE-MAP unchanged.
This exceeds 15 implementation tasks. PROPOSE five user-visible slices, final versions UNASSIGNED: A creator planning/organization (8 feature tasks); B review/citations/equations (8); C page layout/styled output (6, DG-3 own slice); D document tables/standalone Sheet/Excel/database (8, DG-4 own slice); E media/interchange/OCR/notation (8). Each has FIRST PQ-8, bounded maintenance, i18n, onboarding/help/demo and REVIEW -> QA -> prep -> runner release. Manager/Lane A must reconcile split and all unpublished version shifts against latest RELEASE-MAP/licensing-split decision at activation, never renumber published versions. E can split further by measured workload. No new release group or engine is authorized here. Each checkpoint <=1-3h; split further before implementation if audit shows more, preserving criteria. Conservative serial Depends may be relaxed after code audit; external prerequisite IDs must be resolved.

## Current-source audit (not execution evidence)
- src/shared/documents/model.ts and docs/spec/2026-11-05-document-link-model.md explicitly say types/validators only: no UI/on-disk/render integration. Document kinds cover video/music/image/live/template, not rich-text/Sheet. Reuse concepts, never call this delivered Documents core.
- test/documentLinks.test.ts covers pure identity/link/cache/permission/undo/package helpers. test/documentRecordingLifetime.test.ts concerns project recording placement/serial boundaries, not a Documents editor. Neither was run here.
- CHECKLIST labels Documents planned with historical numbering. ROADMAP/inventory retain old assignments; current PLAN scope wins. Targeted source search found no DOCX/OCR/notation implementation (autoCrossfade OCR substring hits excluded). Core may ship before activation: require actual QA/ADRs/commits, remove proven duplicate work only, never rebuild core.
- Targeted docs/benchmarks/real-world document filename lookup found no baseline. Use latest actual benchmark gaps/journey failures at activation, report missing as not measured; do not invent scores/install references.
- Core prerequisite: adopted Documents lifecycle/operation bridge, encrypted contents/index/temp/backup paths, formats/viewers and scoped G-DOCS/TextSpec/G-TEXT decisions. Verify latest stabilization QA. Current readiness is unverified, not a gate pass.

## Readiness check and extension points
Pure shared document/cell operations, stable ids and platform adapters remain portable. DG-3 requires adopted pagination to support sections/styles/columns/notes/TOC; feed unmet requirements into existing G-DOCS evaluation rather than introduce an engine. DG-4 uses adopted PQ-2 formats/operations; applicable G-DATA/G-MIGRATE records required for adoption/conversion, never inferred. DG-8 full Sheets Studio later consumes this engine; full pivots/broad functions/1M-row work stays later. DG-7 E2E co-editing remains prototype 5519y0; no collaboration now. I04 shared colour applies to embedded media/export, T03 to each QA. No new measured production constraint established. This in-scope record preserves extension points; global readiness file unchanged.

## Licensing and maintenance
Exact-version licences NOT verified here: OCR runtime/weights, CSL styles/processors, equation/notation renderers/fonts, DOCX/EPUB/ODT/xlsx adapters need evidence at implementation. Source library suggestions are candidates, not choices. HyperFormula not approved. Blocked features retain interface and get DEFERRED-FEATURES entries at activation; no feature silently removed or newly declared legally blocked by this draft. No purchase/install/account/legal conclusion.
Each slice audits current D-003 UI cycles if relevant, D-005 protected-path constraints and flags; skip unrelated refactor with reason when no measured debt. Dated support audit schedules bounded major upgrades separately if required. Full source-acceptance.txt preserves original applicable source text/CSV rows; all applicable lines bind every task. Earlier numerical routing is historical, explicitly future work stays future.

## Coverage and exclusions
Task Source headers trace all DC-8/10/12/13/14, DO-5a/9/10/12/13/14, MU-6, G9-DOC-2/3, DG-1..6 to tasks below. DG-4 has eight bounded feature tasks and dedicated lifecycle integration. Core DOC-1..7/DC-1/2/3/4/6/9/DO-3/4/MU-1/G9-DOC-1/4 remain prerequisites, not omitted depth tasks. DO-5b Chrome extension belongs Connect. MU-6 overlap with Music expansion resolved from shipped evidence. No OLD held task is moved by this draft; no acceptance line removed.

## Candidate sequence
| Number | Slice | Id | Model | Source |
|---|---|---|---|---|
| 544001 | A | [A-PQ8-refresh](544001-A-PQ8-refresh.md) | sonnet | PQ-8 MT-6; core/adoption prerequisites |
| 544002 | A | [DC10-templates](544002-DC10-templates.md) | haiku | DC-10 |
| 544003 | A | [DO9-markdown](544003-DO9-markdown.md) | sonnet | DO-9 |
| 544004 | A | [DO9-exports](544004-DO9-exports.md) | sonnet | DO-9 |
| 544005 | A | [DO10-tags](544005-DO10-tags.md) | haiku | DO-10 |
| 544006 | A | [DO12-present](544006-DO12-present.md) | haiku | DO-12 |
| 544007 | A | [DO13-sketch](544007-DO13-sketch.md) | haiku | DO-13 |
| 544008 | A | [DO14-goals](544008-DO14-goals.md) | haiku | DO-14 |
| 544009 | A | [DC13-focus](544009-DC13-focus.md) | haiku | DC-13 |
| 544010 | A | [A-maintenance](544010-A-maintenance.md) | haiku | MT-1 MT-3 MT-4; DEBT D-003/D-005 |
| 544011 | A | [A-PQ3-i18n](544011-A-PQ3-i18n.md) | haiku | PQ-3 UX-1..12 |
| 544012 | A | [A-PQ4-help-demo](544012-A-PQ4-help-demo.md) | haiku | PQ-4 PQ-7 HD-1..5 WJ-1..5 |
| 544013 | A | [A-REVIEW](544013-A-REVIEW.md) | sonnet | MT-5 RH-1..4; all slice acceptance |
| 544014 | A | [A-QA](544014-A-QA.md) | sonnet | T03 I04 PQ RH HD UX QB MT |
| 544015 | A | [A-prep](544015-A-prep.md) | sonnet | current release policy PQ-5 RH-1 |
| 544016 | A | [A-R-release](544016-A-R-release.md) | sonnet | runner release-auto contract |
| 544017 | B | [B-PQ8-refresh](544017-B-PQ8-refresh.md) | sonnet | PQ-8 MT-6; core/adoption prerequisites |
| 544018 | B | [DC8-comments](544018-DC8-comments.md) | sonnet | DC-8 |
| 544019 | B | [DC8-suggestions](544019-DC8-suggestions.md) | sonnet | DC-8 |
| 544020 | B | [DG1-track-model](544020-DG1-track-model.md) | sonnet | DG-1 |
| 544021 | B | [DG1-docx](544021-DG1-docx.md) | sonnet | DG-1 G9-DOC-2 |
| 544022 | B | [DG2-notes](544022-DG2-notes.md) | sonnet | DG-2 |
| 544023 | B | [DG2-library](544023-DG2-library.md) | sonnet | DG-2 |
| 544024 | B | [DG2-bibliography](544024-DG2-bibliography.md) | haiku | DG-2 |
| 544025 | B | [DG5-equations](544025-DG5-equations.md) | sonnet | DG-5 |
| 544026 | B | [B-maintenance](544026-B-maintenance.md) | haiku | MT-1 MT-3 MT-4; DEBT D-003/D-005 |
| 544027 | B | [B-PQ3-i18n](544027-B-PQ3-i18n.md) | haiku | PQ-3 UX-1..12 |
| 544028 | B | [B-PQ4-help-demo](544028-B-PQ4-help-demo.md) | haiku | PQ-4 PQ-7 HD-1..5 WJ-1..5 |
| 544029 | B | [B-REVIEW](544029-B-REVIEW.md) | sonnet | MT-5 RH-1..4; all slice acceptance |
| 544030 | B | [B-QA](544030-B-QA.md) | sonnet | T03 I04 PQ RH HD UX QB MT |
| 544031 | B | [B-prep](544031-B-prep.md) | sonnet | current release policy PQ-5 RH-1 |
| 544032 | B | [B-R-release](544032-B-R-release.md) | sonnet | runner release-auto contract |
| 544033 | C | [C-PQ8-refresh](544033-C-PQ8-refresh.md) | sonnet | PQ-8 MT-6; core/adoption prerequisites |
| 544034 | C | [DG3-styles](544034-DG3-styles.md) | haiku | DG-3 DC-14 |
| 544035 | C | [DG3-sections](544035-DG3-sections.md) | sonnet | DG-3 |
| 544036 | C | [DG3-running](544036-DG3-running.md) | sonnet | DG-3 DC-14 |
| 544037 | C | [DG3-navigation](544037-DG3-navigation.md) | haiku | DG-3 |
| 544038 | C | [DG3-paged-view](544038-DG3-paged-view.md) | sonnet | DG-3 |
| 544039 | C | [DC14-export](544039-DC14-export.md) | sonnet | DC-14 G9-DOC-2 |
| 544040 | C | [C-maintenance](544040-C-maintenance.md) | haiku | MT-1 MT-3 MT-4; DEBT D-003/D-005 |
| 544041 | C | [C-PQ3-i18n](544041-C-PQ3-i18n.md) | haiku | PQ-3 UX-1..12 |
| 544042 | C | [C-PQ4-help-demo](544042-C-PQ4-help-demo.md) | haiku | PQ-4 PQ-7 HD-1..5 WJ-1..5 |
| 544043 | C | [C-REVIEW](544043-C-REVIEW.md) | sonnet | MT-5 RH-1..4; all slice acceptance |
| 544044 | C | [C-QA](544044-C-QA.md) | sonnet | T03 I04 PQ RH HD UX QB MT |
| 544045 | C | [C-prep](544045-C-prep.md) | sonnet | current release policy PQ-5 RH-1 |
| 544046 | C | [C-R-release](544046-C-R-release.md) | sonnet | runner release-auto contract |
| 544047 | D | [D-PQ8-refresh](544047-D-PQ8-refresh.md) | sonnet | PQ-8 MT-6; core/adoption prerequisites |
| 544048 | D | [DG4-cells](544048-DG4-cells.md) | sonnet | DG-4 |
| 544049 | D | [DG4-formula-core](544049-DG4-formula-core.md) | haiku | DG-4 |
| 544050 | D | [DG4-formula-extra](544050-DG4-formula-extra.md) | haiku | DG-4 |
| 544051 | D | [DG4-grid](544051-DG4-grid.md) | haiku | DG-4 |
| 544052 | D | [DG4-import](544052-DG4-import.md) | sonnet | DG-4 |
| 544053 | D | [DG4-export](544053-DG4-export.md) | sonnet | DG-4 |
| 544054 | D | [DG4-database](544054-DG4-database.md) | sonnet | DG-4 |
| 544055 | D | [DG4-integration](544055-DG4-integration.md) | sonnet | DG-4 |
| 544056 | D | [D-maintenance](544056-D-maintenance.md) | haiku | MT-1 MT-3 MT-4; DEBT D-003/D-005 |
| 544057 | D | [D-PQ3-i18n](544057-D-PQ3-i18n.md) | haiku | PQ-3 UX-1..12 |
| 544058 | D | [D-PQ4-help-demo](544058-D-PQ4-help-demo.md) | haiku | PQ-4 PQ-7 HD-1..5 WJ-1..5 |
| 544059 | D | [D-REVIEW](544059-D-REVIEW.md) | sonnet | MT-5 RH-1..4; all slice acceptance |
| 544060 | D | [D-QA](544060-D-QA.md) | sonnet | T03 I04 PQ RH HD UX QB MT |
| 544061 | D | [D-prep](544061-D-prep.md) | sonnet | current release policy PQ-5 RH-1 |
| 544062 | D | [D-R-release](544062-D-R-release.md) | sonnet | runner release-auto contract |
| 544063 | E | [E-PQ8-refresh](544063-E-PQ8-refresh.md) | sonnet | PQ-8 MT-6; core/adoption prerequisites |
| 544064 | E | [DC12-media](544064-DC12-media.md) | sonnet | DC-12 |
| 544065 | E | [DO5a-clipper](544065-DO5a-clipper.md) | sonnet | DO-5a |
| 544066 | E | [G9DOC2-fidelity](544066-G9DOC2-fidelity.md) | sonnet | G9-DOC-2 |
| 544067 | E | [G9DOC3-ocr](544067-G9DOC3-ocr.md) | sonnet | G9-DOC-3 |
| 544068 | E | [DG6-epub](544068-DG6-epub.md) | sonnet | DG-6 |
| 544069 | E | [DG6-odt](544069-DG6-odt.md) | sonnet | DG-6 |
| 544070 | E | [MU6-notation](544070-MU6-notation.md) | sonnet | MU-6 |
| 544071 | E | [MU6-export](544071-MU6-export.md) | sonnet | MU-6 |
| 544072 | E | [E-maintenance](544072-E-maintenance.md) | haiku | MT-1 MT-3 MT-4; DEBT D-003/D-005 |
| 544073 | E | [E-PQ3-i18n](544073-E-PQ3-i18n.md) | haiku | PQ-3 UX-1..12 |
| 544074 | E | [E-PQ4-help-demo](544074-E-PQ4-help-demo.md) | haiku | PQ-4 PQ-7 HD-1..5 WJ-1..5 |
| 544075 | E | [E-REVIEW](544075-E-REVIEW.md) | sonnet | MT-5 RH-1..4; all slice acceptance |
| 544076 | E | [E-QA](544076-E-QA.md) | sonnet | T03 I04 PQ RH HD UX QB MT |
| 544077 | E | [E-prep](544077-E-prep.md) | sonnet | current release policy PQ-5 RH-1 |
| 544078 | E | [E-R-release](544078-E-R-release.md) | sonnet | runner release-auto contract |

78 draft tasks; task-index.json is the machine-readable coverage/dependency inventory. Review/QA/prep/release exist for EACH proposed slice. Resolve final versions and exact test filenames before promotion. No product validation claimed.

