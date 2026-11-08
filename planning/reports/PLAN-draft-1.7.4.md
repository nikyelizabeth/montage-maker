# PLAN-draft-1.7.4

Agent: codex
Result: done
Status: done

Journey status: no runtime journeys executed; existing docs/HEALTH.md says passing/possible counts are unknown. This planning task makes no product completion or release-QA claim.

## What and why
Refreshed the existing draft rather than recreating it: 19 numbered task files (470001-470019), 00-overview.md and a full-text snapshot of 23 required sources under planning/roadmap/drafts/1.7.4/. Fifteen implementation slices plus review, QA, prep and runner release preserve the Stabilization milestone, SW-4 storage/dashboard/confirmed scheduled cleanup, SW-6 accessible themes, SP-3 recipes/source preservation, SP-1 scale, SP-2 consistency, dependency hygiene, recovery, reproducible environment, help/onboarding, i18n, demo and health/ME requirements.

Made review dependencies explicit; cleanup now also waits for derived-integrity evidence; separated release gate preconditions from dependency IDs. Corrected stale clean-checkout/HEAD evidence. No product modules changed. Administrative task/report/log updates are expressly requested exceptions to draft ownership.

Codex decision: retain the requested draft version/path and 470001 numbering; activation reconciles the pending +2 renumbering against milestone identity and maps files to the PLAN range. No queue/release map edits or new release created. Fifteen implementation slices do not exceed the threshold; overview proposes a conditional recovery/integrity/performance vs storage/themes/usability split if audited scope expands. Future bugs remain candidates until evidence triage; nothing invented as a confirmed defect.

## Readiness check
Read architecture readiness/programme and docs/MAP.md. I04 checks only adopted colour transforms with E03/E06 evidence; T03 cross-studio restore/update/rollback/soaks remains explicit. No new engine, process, security policy, production migration, or automatic owner gate approval. No new measured constraint established that would justify editing tracked architecture docs. Existing recovery fallbacks remain.

Licensing-sensitive items are explicit: FFmpeg/codecs, JUCE, plugin/Link/stretch adapters, AI runtimes/weights, demo fonts/media and reference benchmarks. Preserve proprietary-safe policy and interfaces; blocked features get DEFERRED-FEATURES reason/unblock/owner-decision entries at implementation. No new deferral, purchase, account, install, legal conclusion or support-status claim established by this draft.

## Actual validation
Inline Python structural validation (exit 0):
```
PASS: 19 unique sequential task IDs; 12 headers/task; 57 numbered done-when checkpoints; commit/licensing rules in 19/19.
PASS: all local dependencies resolve; graph acyclic; review covers 15 implementation tasks; review -> QA -> prep -> runner release gates intact.
PASS: 23 full-text source snapshots match current source files.
```
First snapshot check failed with `AssertionError: planning/queue/4700-PLAN-1.7.4.md`: the validator read UTF-8 using the Windows default encoding. Explicit UTF-8 corrected the validation; source criteria were not relaxed.

Git output:
```
## lane-b
 M planning/app/checks/lib/fresh.mjs
```
This tracked modification was present on entry and was not edited or committed. git check-ignore confirmed the draft overview and report are ignored. HEAD faded44. No commit: planning output is gitignored and this PLAN explicitly says commit nothing; never force-added. No source/contracts changed, so map regeneration is unnecessary. Tests/build/harness/screenshots: not run, as Tests: none (planning only).

## Follow-ups at activation
Read actual QA/reports/feedback/issues/benchmark and TODO/FIXME evidence through Image for creators; most milestones are future in this checkout. Narrow candidate ownership to audited files/test commands, reconcile dependency/version IDs and chronology of existing flake observations, split checkpoints to 1-3h if needed, and run all named gates with real three-platform evidence. Unavailable hardware is untested, never a pass. No task beyond this one started.
