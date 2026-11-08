# Sheets Studio draft plan ? 1.8.25

Agent: codex
Status: draft; not queue-ready; no product implementation claimed.

## Audit and activation decisions
Current src/shared/documents/model.ts defines video-timeline/music-arrangement/image-document/live-scene-collection/preset-template, and explicitly says it is not wired to app persistence. Targeted source search found no spreadsheet engine in the inspected document model/UI areas. DG-4 is planned in Documents depth draft tasks 544048?544055, not proven shipped. Activate only after its real completed task IDs, paths, tests and G-DOCS evidence are identified; reuse its implementation rather than inventing parallel persistence.

Three proposed slices: A workspace/scale/function basics (6 features); B formulas/analysis/charts (7); C interchange/links/privacy/AI (8). More than 15 implementation tasks overall and more than 8 features as one release: split required by PLAN 5800. Draft numbering starts 580001 as requested. Lane A activation maps A to 5802?5890/gates 5893/5895/5896/5897, later slices to 5897za/5897zb-style prefixes and their own review/QA/prep/release gates. Allocate real versions and shift unpublished milestones in RELEASE-MAP only at activation; this task cannot edit tracked files or queues. Release placeholders are deliberately not runner-ready.

DG-8 calls this the last feature release before final polish, but authoritative RELEASE-MAP now includes Stage/Lighting/DJ afterward; preserve those milestones. Version shifts from foundation/mastering split also resolve by milestone on activation.

## DG-8 coverage (complete planned coverage, not implementation)
| Requirement | Candidate tasks |
|---|---|
| Virtualized grid / 1M+ rows | A-million-row-grid; A-workspace |
| Statistical / financial / date-time / text | A-statistical; A-financial; A-date-text |
| Logical / lookup / dynamic arrays | B-logical-lookup; B-dynamic-arrays |
| Named ranges | A-named-ranges |
| Data validation / conditional formatting | B-validation; B-conditional-formatting |
| Pivot tables / full chart set | B-pivot-core; B-pivot-ui; B-chart-set |
| Multiple sheets/workbooks / find-replace | C-workbooks-find |
| Protected ranges | C-protected-ranges |
| High-fidelity xlsx/csv/ods; before-save unsupported report; macros never execute | C-xlsx-fidelity; C-csv-fidelity; C-ods-fidelity |
| Library/Documents/Video budgets, shot lists, schedules, cue sheets | C-suite-links; all PQ4-help-demo |
| AI formula help via foundation | C-ai-formula-help (requires shipped AI provider/permission foundation) |
| Encrypted protected profiles | C-encrypted-lifecycle; all feature preservation rules and QA |
| PQ-3/PQ-4/PQ-7/PQ-8/PQ-9; UI/UX; RH; MT | Every slice hygiene, maintenance, i18n, help/demo and gates |

## Readiness / licensing / scope
Sparse row addressing and bounded recalculation use the existing core/platform interfaces; persistence remains operation-based and profile-scoped. No new engine, process, SQL store or migration is authorized. The 1M-row claim needs measured sparse AND dense fixture density, column counts, machine, RAM and latency; logical addressability is not performance evidence. Broad functions/full charts require explicit complete support manifests and fixture matrices; listed functions are a bounded minimum, not a claim of Excel parity. Each task is budgeted 1?3 hours; split overruns before QA without dropping coverage.

Licence-sensitive candidates remain unselected: HyperFormula GPL/commercial needs licensing review and owner agreement; formula libraries/XLSX/ODS parsers/chart libraries require actual installed-version licence verification at activation. Existing candidates in DG addendum are suggestions, not current verified licences. No dependency installed, no legal conclusion, no actual feature deferral yet. If a necessary adapter cannot ship, retain its interface and create DEFERRED-FEATURES entry with explicit unblock requirements. Do not bundle a GPL office runtime as an interoperability shortcut.

Reference benchmarking: use already available Excel/LibreOffice evidence only, no installation/accounts/purchases. If unavailable, use deterministic fixtures/documented reference output and label comparison partial. Measure against prior same-studio baseline; no invented scores. All new journeys require docs, local tutorial and real app-harness screenshots, including intermediate slices.

## Candidate task list
| File | Slice | Model | Kind |
|---|---|---|---|
| [580001-SH25-A-PQ8-refresh.md](580001-SH25-A-PQ8-refresh.md) | A | sonnet | hygiene |
| [580002-SH25-A-workspace.md](580002-SH25-A-workspace.md) | A | haiku | feature |
| [580003-SH25-A-million-row-grid.md](580003-SH25-A-million-row-grid.md) | A | sonnet | feature |
| [580004-SH25-A-statistical.md](580004-SH25-A-statistical.md) | A | haiku | feature |
| [580005-SH25-A-financial.md](580005-SH25-A-financial.md) | A | haiku | feature |
| [580006-SH25-A-date-text.md](580006-SH25-A-date-text.md) | A | haiku | feature |
| [580007-SH25-A-named-ranges.md](580007-SH25-A-named-ranges.md) | A | sonnet | feature |
| [580008-SH25-A-maintenance.md](580008-SH25-A-maintenance.md) | A | haiku | hygiene |
| [580009-SH25-A-PQ3-i18n.md](580009-SH25-A-PQ3-i18n.md) | A | haiku | quality |
| [580010-SH25-A-PQ4-help-demo.md](580010-SH25-A-PQ4-help-demo.md) | A | haiku | quality |
| [580011-SH25-A-REVIEW.md](580011-SH25-A-REVIEW.md) | A | sonnet | review |
| [580012-SH25-A-QA.md](580012-SH25-A-QA.md) | A | sonnet | qa |
| [580013-SH25-A-prep.md](580013-SH25-A-prep.md) | A | sonnet | prep |
| [580014-SH25-A-R-release.md](580014-SH25-A-R-release.md) | A | sonnet | release |
| [580015-SH25-B-PQ8-refresh.md](580015-SH25-B-PQ8-refresh.md) | B | sonnet | hygiene |
| [580016-SH25-B-logical-lookup.md](580016-SH25-B-logical-lookup.md) | B | haiku | feature |
| [580017-SH25-B-dynamic-arrays.md](580017-SH25-B-dynamic-arrays.md) | B | sonnet | feature |
| [580018-SH25-B-validation.md](580018-SH25-B-validation.md) | B | haiku | feature |
| [580019-SH25-B-conditional-formatting.md](580019-SH25-B-conditional-formatting.md) | B | haiku | feature |
| [580020-SH25-B-pivot-core.md](580020-SH25-B-pivot-core.md) | B | sonnet | feature |
| [580021-SH25-B-pivot-ui.md](580021-SH25-B-pivot-ui.md) | B | haiku | feature |
| [580022-SH25-B-chart-set.md](580022-SH25-B-chart-set.md) | B | haiku | feature |
| [580023-SH25-B-maintenance.md](580023-SH25-B-maintenance.md) | B | haiku | hygiene |
| [580024-SH25-B-PQ3-i18n.md](580024-SH25-B-PQ3-i18n.md) | B | haiku | quality |
| [580025-SH25-B-PQ4-help-demo.md](580025-SH25-B-PQ4-help-demo.md) | B | haiku | quality |
| [580026-SH25-B-REVIEW.md](580026-SH25-B-REVIEW.md) | B | sonnet | review |
| [580027-SH25-B-QA.md](580027-SH25-B-QA.md) | B | sonnet | qa |
| [580028-SH25-B-prep.md](580028-SH25-B-prep.md) | B | sonnet | prep |
| [580029-SH25-B-R-release.md](580029-SH25-B-R-release.md) | B | sonnet | release |
| [580030-SH25-C-PQ8-refresh.md](580030-SH25-C-PQ8-refresh.md) | C | sonnet | hygiene |
| [580031-SH25-C-workbooks-find.md](580031-SH25-C-workbooks-find.md) | C | sonnet | feature |
| [580032-SH25-C-xlsx-fidelity.md](580032-SH25-C-xlsx-fidelity.md) | C | sonnet | feature |
| [580033-SH25-C-csv-fidelity.md](580033-SH25-C-csv-fidelity.md) | C | sonnet | feature |
| [580034-SH25-C-ods-fidelity.md](580034-SH25-C-ods-fidelity.md) | C | sonnet | feature |
| [580035-SH25-C-protected-ranges.md](580035-SH25-C-protected-ranges.md) | C | sonnet | feature |
| [580036-SH25-C-suite-links.md](580036-SH25-C-suite-links.md) | C | sonnet | feature |
| [580037-SH25-C-ai-formula-help.md](580037-SH25-C-ai-formula-help.md) | C | sonnet | feature |
| [580038-SH25-C-encrypted-lifecycle.md](580038-SH25-C-encrypted-lifecycle.md) | C | sonnet | feature |
| [580039-SH25-C-maintenance.md](580039-SH25-C-maintenance.md) | C | haiku | hygiene |
| [580040-SH25-C-PQ3-i18n.md](580040-SH25-C-PQ3-i18n.md) | C | haiku | quality |
| [580041-SH25-C-PQ4-help-demo.md](580041-SH25-C-PQ4-help-demo.md) | C | haiku | quality |
| [580042-SH25-C-REVIEW.md](580042-SH25-C-REVIEW.md) | C | sonnet | review |
| [580043-SH25-C-QA.md](580043-SH25-C-QA.md) | C | sonnet | qa |
| [580044-SH25-C-prep.md](580044-SH25-C-prep.md) | C | sonnet | prep |
| [580045-SH25-C-R-release.md](580045-SH25-C-R-release.md) | C | sonnet | release |

## Sources read
planning/queue/5800-PLAN-1.8.25.md; planning/queue/5440-PLAN-1.8.16.md (DG-4 context); RELEASE-MAP.md; OWNER-BREADTH-FIRST-2026-11-06.txt; DECISION-2026-11-06-licensing-split.md; ADDENDUM-DOCS-GAPS-2026-11-07.txt; ARCHITECTURE-READINESS.md; DIRECTIVE-2026-11-07-ui-ux-excellence.md; platform-quality, release-hygiene, review-hardening, quality-benchmarks, maintainability, UX-system and UX-quality addenda; docs/MAP.md; docs/DEBT.md; DG-4 draft overview and 1.6.12 task format examples.

No follow-up queue is needed: this assigned draft task is complete; activation is already assigned to queued PLAN-1.8.25. Queue writes are explicitly forbidden for this lane.
