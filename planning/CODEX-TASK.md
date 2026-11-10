## STATE (updated 2026-11-10 by Claude)
Last commit: 6206cd0f FIX-port-lane-b-hunks: commands/headerLayout hunks from lane-b (identical, for clean integration) (Claude)
Done: steps 1-5 (menuModel/headerLayout-dependent test hunks deferred, see report)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: FIX-port-lane-b-hunks-commands-headerlayout
Release: process (unblocks the lane B -> develop merge)
Requested: 2026-11-10 09:05 (manager; merge-b/CONFLICT-52fc7c5ffc.md)
Lane: A
Size: small
Depends: none
Owns: src/shared/commands.ts, test/commands.test.ts, test/headerLayout.test.ts, test/fixtures/ui-feature-inventory.json, planning/reports
Must-not-touch: every other file

# Goal
Lane B's integration keeps conflicting in 4 files because lane A keeps editing them on develop (registry/music transport tasks) while lane B edits them on lane-b (3490e music commands studio scope, 3492e/f/g labels, home templates, prefs names). Lane B cannot catch a moving target, so lane A ports lane B's hunks onto develop ONCE; after that the runner's 3-way apply sees identical changes and merges cleanly.

## Steps
1. For each file F in: src/shared/commands.ts, test/commands.test.ts, test/headerLayout.test.ts:
   `git diff $(git merge-base develop lane-b) lane-b -- F` shows lane B's change. Apply the SAME hunks to develop's F by hand, keeping develop's newer code (helpers extracted in 3465ca, registry keys from 3500a0b/3500a0d/3508). Copy lane B's lines verbatim where they don't clash, so they are identical to lane-b's.
2. Do NOT port other lane B files (they apply cleanly) â€” only these. If a lane B hunk depends on a symbol that only exists in another lane-b file, stop and note it in the report instead of copying that file.
3. Regenerate test/fixtures/ui-feature-inventory.json with the repo's generator (find it via the test that checks it).
4. `npm run typecheck`, full `npm test` green; commit "FIX-port-lane-b-hunks: commands/headerLayout hunks from lane-b (identical, for clean integration)".
5. Report planning/reports/FIX-port-lane-b-hunks-commands-headerlayout.md listing the hunks ported.
