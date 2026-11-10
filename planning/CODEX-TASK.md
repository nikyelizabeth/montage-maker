## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) FIX-port-lane-b-updates-hunks
Done: port of updates.ts, UpdatesDialog.tsx, store/updates.ts, updates tests, allowlist shrink
Next action: none (runner keeps develop's version of the two files via merge-b/TAKE-DEVELOP)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: FIX-port-lane-b-updates-hunks
Release: process (unblocks the lane B -> develop merge)
Requested: 2026-11-10 15:10 (manager; merge-b/CONFLICT-f72d5c0d25.md)
Lane: A
Overlap-ok: yes
Size: small
Depends: none
Owns: src/main/updates.ts, src/renderer/src/components/UpdatesDialog.tsx, their tests, planning/reports
Must-not-touch: every other file; update feed URLs/repo names, signature/verification logic semantics

# Goal
Lane B's batch conflicts only in `src/main/updates.ts` and `src/renderer/src/components/UpdatesDialog.tsx`: lane A changed them on develop (PQ5 Linux/macOS publish tasks) while lane B changed them for the dev-build channel (3482b/3482c: Development/Stable private feeds, Labs, Install a previous build). Port lane B's hunks onto develop's versions (same method as 3495y/3495z), keeping develop's PQ5 changes; then the runner keeps develop's version for these two files (merge-b/TAKE-DEVELOP).

## Steps
1. `git diff $(git merge-base develop lane-b) lane-b -- <file>` for both files = lane B's change. Apply onto develop's file, verbatim where possible, adapting only where develop's PQ5 code differs (note each adaptation).
2. Lane B's tests for these (test/*update*/*devbuild*/*channel* on lane-b) must pass against the result: copy any lane-b-only test files for these two modules into develop unchanged.
3. Never weaken update signature/hash verification or the "Stable private never offered dev builds unless opted in" rule.
4. typecheck + full npm test; commit "FIX-port-lane-b-updates-hunks"; report planning/reports/FIX-port-lane-b-updates-hunks.md.
