## STATE (updated 2026-11-18T14:52:00Z by cursor)
Last commit: 91cb2b7e3 docs: commit R14-anchor-ui leftovers (clipAnchor allow-list, help, command map) so lane-b merges are not blocked (cursor)
Done: Diffed 3 docs — all belong to R14-anchor-ui; committed (not restored). Added id music.clipAnchor reviewed (focus-only, local). typecheck, docs:map:check, lint:boundaries, commands+automation 53/53, full npm test 5950/5940/0 fail/10 skip. Report written. Status done.
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# 3901d0 FIX: uncommitted doc edits in develop block lane B merges

Id: FIX-commit-or-restore-docs-leftovers
Status: done
Model: opus
Agents: claude-opus,cursor
Release: 1.6.15
Lane: A
Size: tiny
Depends: none
Overlap-ok: yes
Owns: docs/automation/exposed-commands.json, docs/help/music-video/anchors.md, docs/spec/2026-11-03-ui-command-map.md, planning/reports/FIX-commit-or-restore-docs-leftovers.md
Must-not-touch: product code, runner/release scripts

# Why
Since ~05:57 every lane-b ff-only merge fails: "Your local changes to the following files would be overwritten by merge" —
develop's worktree has uncommitted edits in the 3 Owns files (likely left by the 4848 TL-compound-ops agent).

# Do
1. `git diff` each of the 3 files. Decide per file: it belongs to an already committed feature (e.g. 4848 compound ops or R14 anchors)
   -> commit it with a clear message after `npm run docs:map:check`/command-map test; or it is stale/accidental -> `git restore <file>`.
   exposed-commands.json is security-reviewed: only commit an added id if its command is already committed and safe (local, token +
   scope, no secrets/network); list any added id in the report. No deletion of files.
2. Run test/commands.test.ts + lint:boundaries + full npm test once. `git status --short` must be clean for those files.
3. Short report.
