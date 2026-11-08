# PLAN-draft-1.6.17

Agent: codex
Result: done

Journey status: planning only; no J2/J3/J7 stage or product behavior newly verified. Draft tasks require truthful capture-stage tutorials and save/close/reopen journey evidence before shipping.

Created planning/roadmap/drafts/1.6.17/00-overview.md, 40 draft task files (4105–4140, 4145, 4147–4149), task-index.json and source-acceptance.txt. Full headers, bounded numbered checkpoints, concrete acceptance, model routing, future implementation commit rules, current help/screenshots/tutorial obligations and release blockers included. Source ledger preserves 30 full addenda/architecture files, two PLAN files and 32 selected inventory rows including explicitly deferred rows.

Readiness check: reuse existing crop/thumbnail, central media access, Library/jobs, unified Player, timebase, scheduler/resources and shared foundation interfaces. The read-only audit distinguishes those from missing desktop capture and exact frame export. Browser arbitrary-page display-media denial remains authoritative. Protected staging D-005 requires path-specific refusal/leak evidence before exposing affected routes. E05 is EXPERIMENT, I06 adoption is PRODUCTION MIGRATION needing a scoped owner G-CAPTURE record; target architecture approval is insufficient. Missing docs/benchmarks/capture-decision.md is a future activation dependency, not a reason to invent results.

Codex decisions:

- Follow core-only override, retaining deferred ST-9/ST-10, depth CP items and HDR in preservation ledger but not implementation tasks. Current RELEASE-MAP calls Capture depth 1.8.17; the override's 1.8.11 is stale. Specific later motion/redaction/export assignments are called out for Lane A reconciliation rather than silently changed.
- Keep SW-7 because its explicit current milestone is Capture core and it is not in the override's deferral list.
- Use exact override numbering, including support tasks within 4105–4140, instead of historical generic ...80 slots.
- Recommend four user-visible split slices because 36 implementation/support tasks exceed target size. Do not change maps/versions/queues from Lane B; Lane A must refresh/activate and preserve complete acceptance with gates for each split.
- No tracked commit: task explicitly forbids tracked edits, and planning output is gitignored. Commit rules inside future Lane A tasks are retained. Last existing commit remains 0adc307; Output: none (planning-only ignored files).

Verification, actual output:

```text
PASS: 40 draft tasks; 12 required headers each; 3 numbered checkpoints each; unique IDs; internal dependencies precede consumers.
PASS: exact 4105-4140/4145/4147-4149 numbering; 41 Markdown files including overview; release version and QA blocker commands present.
PASS: 30 complete addenda/architecture snapshots + 2 PLAN snapshots + 32 selected inventory rows retained; deferred rows explicitly excluded by overview.
Product tests: not run (Tests: none, planning only).
```

`git status --short --branch` returned `## lane-b`; `git diff --stat` returned no output. `git check-ignore` confirmed draft overview/report/task/log paths are ignored. No source/module contracts changed, so map regeneration/typecheck/product suites/build/hardware checks were not applicable to this planning task. No app screenshots produced or claimed. Draft implementation and QA files require actual harness screenshots and on-target evidence.

Baseline missing-source command, actual failure: `Get-Content docs/benchmarks/capture-decision.md` returned `Cannot find path ... because it does not exist` / `ItemNotFoundException`. Recorded as explicit prototype/adoption dependency in overview and tasks.

One initial attempt to pass a long generator through the Windows command line failed with `The filename or extension is too long. (os error 206)`. Retried through a temporary draft generator, successfully generated and validated all files, then removed the generator. No product work or tracked edits resulted from either command.

Follow-up belongs to Lane A activation: refresh actual prerequisite reports/IDs and exact module symbols/test commands; obtain existing prototype decision evidence; reconcile proposed split with authoritative maps. No owner approval is requested for this completed draft. All four gate files remain draft, no adoption/release pass implied.
