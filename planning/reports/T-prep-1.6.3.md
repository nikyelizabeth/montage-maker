Task: T-prep-1.6.3 · Result: done

Changes:
- package.json, package-lock.json: version 1.6.2 -> 1.6.3 (root and package entry).
- docs/RELEASE-1.6.3.md: new release notes in the 1.6.2 style, built from the task's collected notes, with honest Known limitations.
- docs/HANDOFF.md: added line "1.6.3 prepared; an automatic release follows."

Commits: c985e09 Release prep: version 1.6.3 and release notes

Checks:
- typecheck: pass.
- npm test: 1766 tests, 1765 pass, 0 fail, 1 skipped.
- npm run build: pass.

Deviations / open questions:
- `git status --short` showed untracked `.vscode/` (not mine, not committed); everything else was clean.
- The referenced `planning/backups/plan-20261104-0245/queue/0430-99b-prep-1.6.1.md` does not exist; I followed the steps in TASK.md and the 1.6.2 prep pattern instead.
- Limitations listed include partial items: keyframes drawn only for volume (plus Ken Burns crop), no speed ramps, unmet scrub/edit performance targets on the 1,200-clip project, E1b tools absent, and in-app checks not run for several features.

In-app checks: none (version and notes only).

Manual checks needed: none beyond reading docs/RELEASE-1.6.3.md.
