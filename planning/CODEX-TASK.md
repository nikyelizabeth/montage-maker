## STATE (updated 2026-11-21 by claude)
Last commit: see git log (PQ8-dependency-refresh)
Done: cp1 audit, cp2 (no in-range updates; katex low deferred to 5225), cp3 docs + report
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: PQ8-dependency-refresh
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: small
Owns: package.json, package-lock.json, docs/DEPENDENCIES.md
Must-not-touch: stable checkout/data, runner infrastructure, feature code
Tests: npm run typecheck; npm run audit:release (blocker); npm run bench:budgets (blocker); full npm test and npm run build before the release's last commit
Depends: none
Output: validated commit SHA, npm audit --omit=dev output, licence table delta in docs/DEPENDENCIES.md

## Goal
First task of 1.8.10 (ADDENDUM-RELEASE-HYGIENE, PQ-8). Refresh dependencies within current majors only. No major upgrade here (that is 5225).

## Numbered checkpoints
1. Audit: `npm outdated` and `npm audit --omit=dev`. Done when the list of in-major updates and advisories is recorded in the report.
2. Apply in-major updates, commit package-lock.json. Record every new or changed licence in docs/DEPENDENCIES.md (proprietary-safe policy). Done when typecheck passes and `npm run audit:release` shows no critical or high advisory.
3. Verify and document: full npm test and npm run build (this is the last commit of the release only if the task is otherwise empty), report with real output, commit `1.8.10 release-hygiene: PQ8 dependency refresh (Claude)`.

## Binding
planning/replan/1.8.10-common-rules.md. Package installs: public npm registry only.

## Manager decisions
- Package updates are allowed within current majors (owner 2026-11-06 21:43). Majors go to 5225 only.
