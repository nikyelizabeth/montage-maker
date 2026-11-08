# PLAN-draft-1.8.9

Journey status first: J4 sound mix and deliverables planned; no new journey execution or product completion claimed. Existing J1/J3 stages must remain passing.

Agent: Codex
Result: done
Output: planning/roadmap/drafts/1.8.9/00-overview.md and 24 numbered task drafts, manifest.json, source-acceptance.txt, validation.txt.
Commits: none (ignored planning-only; HEAD 492ea88; no tracked edits authorized).

What/why: preserve all six PF2-2 feature groups plus MX-10 using audited recorder/punch/timebase/markers/Library/render reuse points. Concrete criteria and full headers in each draft. 20 implementation/hygiene tasks exceed ~15: propose ADR/Foley, spotting/conform/sheets, DME slices; activation planner must provide per-slice gates and consistent unpublished renumbering. No queue/map changes made.

Readiness check: existing sample/frame clock, project operations, source IDs and current picture colour pipeline suffice; I04 compatibility only, T03 at QA. No engine replacement, migration approval or new security policy inferred. Re-audit finished earlier layers before execution. Extension points and applicability ledger are in overview; 22 complete source snapshots preserve acceptance.

Licensing: media/voice permissions, SFX attribution, conform/time-stretch, professional interchange and codecs flagged; no new library or legal finding. Blocked licences must preserve interface and receive DEFERRED-FEATURES entry at activation; no purchases. Model sonnet for recording/security/data/export/gates, haiku for safe UI/docs/pure slices.

Validation (actual final output):
```
Draft validation: 24/24 headers/checkpoints/commit rules; dependency order 24/24; source hashes/full text 22/22; failures 0
```
Earlier validation found DECISIONS line-ending mismatch; newline-argument unsupported by local Python caused one failed validation invocation. Subsequent UTF-8 read mismatch and stale RELEASE-MAP snapshot were corrected by normalized UTF-8 refresh, followed by the final full validation above. These are draft-validator failures, not product test failures. No application tests/build/harness/screenshots required or run (Tests: none, planning only).

Codex decisions/deviations: explicit Lane B wins over stale moved-to-develop footer; remains lane-b. Specific report/STATE/log outputs are administrative exceptions to Owns; all product/queue/tracked paths untouched. Planning-only no-commit instruction and Must-not-touch tracked files override generic checkpoint commit rule; no force-add. Draft 516001+ numbering wins over stale PLAN boilerplate; activation must map to current PLAN range. Existing dirty planning/app/checks/codex-daw-soak.mjs left untouched and not committed.

Files:
- 516001-PQ8-refresh.md
- 516002-post-audit.md
- 516003-cue-model.md
- 516004-cue-ui.md
- 516005-ADR-loop.md
- 516006-ADR-recovery.md
- 516007-ADR-sync.md
- 516008-Foley-cues.md
- 516009-Foley-record.md
- 516010-SFX-search.md
- 516011-SFX-place.md
- 516012-conform-plan.md
- 516013-conform-apply.md
- 516014-cue-sheet-data.md
- 516015-cue-sheet-export.md
- 516016-DME-map.md
- 516017-DME-delivery.md
- 516018-post-debt.md
- 516019-post-help-i18n.md
- 516020-post-demo.md
- 516021-REVIEW-1.8.9.md
- 516022-QA-1.8.9.md
- 516023-prep-1.8.9.md
- 516024-R-release-1.8.9.md

Follow-ups: activate/refresh draft only through manager/runner, resolve proposed split, verify prerequisite completion, narrow file ownership and exact feature-specific test commands. No next task started.
