# PLAN-draft-1.8.1

Agent: codex
Result: done

Journey status: J4 filmmaker multicam/timeline editing is planned, not runtime-verified by this task. No previously passing journey was changed.

## Output and why
Created planning/roadmap/drafts/1.8.1/00-overview.md, 23 implementation/quality task drafts numbered 484001-484023, four Sonnet REVIEW/QA/prep/runner-release gate drafts 484097-484100, source-acceptance.txt and source-manifest.json. Total: 30 files. Each generated task has full headers, explicit dependencies, bounded numbered checkpoints with concrete done-when checks, safety/help/platform requirements and commit rule. All run in Lane A upon activation; this Lane B task only plans them.

The overview indexes every task and maps E2-E7, TL-MT, rational timing, multicam, CC-8, I01/I04/T03 and the named cross-cutting addenda. Original E2/E4/E5/E6/E7 acceptance is embedded verbatim in its owning tasks, including stronger test requirements. E3 is earlier essential-editing scope and retained as a regression/audit dependency. Audit reuses existing timebase, scene/panel model, shortcut dispatch, patch history, shared crop/analysis/jobs, Preview and FFmpeg; matching CHECKLIST E2-E7 names are unrelated media-stage evidence, not timeline completion proof. No product features were implemented.

## Decisions and follow-ups
Codex decision: retain requested 1.8.1 draft directory, resolve milestone/version again at activation because licensing-split decision shifts later milestones by two. No version map is changed here. Requested six-digit 484001 numbering is draft-only; overview explicitly warns to reconcile against PLAN activation range 4842-4870 and 4873/4875/4876/4877 gates.

23 implementation/quality tasks exceed ~15: propose three slices (sequences/precise editing, compounds, multicam), each with complete dependency hygiene, help/i18n/demo, benchmark/journey and release gates. Proposal only; activation planner must split/renumber unpublished milestones consistently, and re-audit 1.8.0 completed evidence to prevent duplication. Any checkpoint longer than 1-3h must split while preserving acceptance. No queue or release map modified.

Readiness check: stable sequence/angle ids, acyclic nested graph validation, rational clock, profile-scoped render/cache keys and preserved timecode/reel/hash metadata fit existing architecture and later conform/variations. THEORETICAL/PLANNED/TESTED separated in overview. I01 production store/data adoption remains conditional on recorded G-DATA/G-MIGRATE approvals; no approval inferred. I04 reuses established shared colour transforms after E03/E06 evidence; T03 explicitly included in journey/rollback/soak QA. Constraints for the tracked ARCHITECTURE-READINESS living document are recorded in overview for activation instead of editing outside Owns.

Licence-sensitive correlation/FFT/models, timecode libraries, decoding and demo assets are flagged for inventory before selection. No dependency selected, new legal conclusion or new actual deferral asserted. Future incompatible selection must retain interface and create DEFERRED-FEATURES entry, never disappear silently; no GPL/AGPL product code without review/agreement, LGPL only dynamic/user-replaceable with terms. No purchase/install/account/network research required for this planning output.

## Verification (actual output)
Task Tests: none (planning only). No typecheck/unit/build/native/app tests run or claimed. No source/contract change, so no map regeneration necessary. Static draft checker output after correcting its dependency parser to include dotted release ids:

```text
Draft files: 27 (23 implementation/quality + 4 gates)
Full headers/checkpoints/commit rules: 27/27
Internal dependency references: PASS
Original acceptance preserved verbatim: 5/5
Source snapshot SHA-256 checks: 33/33
Errors: 0
```

First static checker reported four false dependency errors because its regex stopped at the period in REVIEW-1.8.1 / QA-1.8.1 / prep-1.8.1. The checker was corrected; task dependencies themselves were already correct. This is planning validation, not an application flaky test.

Runtime/in-app checks and screenshots: none (planning-only); all required real harness/decoded export/restore/journey/platform checks are acceptance in generated tasks/gates, not fabricated evidence.

Entry and exit tracked status:
```text
 M planning/app/checks/lib/fresh.mjs
```
This pre-existing dirty path was not edited or committed. Branch: lane-b. git log develop..lane-b --oneline returned no commits at entry. HEAD remained faded44 (1.6.7 platform: PQ-9 idle CPU re-measured with longer settle (Claude)).

## Commits / scope
Output: none; planning artifacts are gitignored and this task forbids edits to any tracked file. No forced staging, commit, branch switch, merge/rebase, queue promotion, publish or stable-data access. Explicit requested task/report/log metadata updates are the only writes outside the owned draft directory. The stale moved-to-develop footnote conflicts with current explicit Lane B assignment; current Lane B branch and safety rules followed.

Completed exactly one task; no follow-on task started.
