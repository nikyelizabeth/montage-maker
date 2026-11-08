Task: T12-docs-profiles-privacy-and-phase-d-decisions · Result: done

## Changes
- `docs/spec/2026-11-01-user-profiles-design.md`: replaced with `planning/designs/user-profiles.md` (net diff: one added paragraph, privacy options any profile can turn on).
- `docs/spec/2026-11-01-phase-d-decisions.md`: new, copy of `planning/designs/phase-d-decisions.md`.
- `docs/CHECKLIST.md`: line under the Phase D heading linking the decisions file for D5, D7, D10, D11, D12.
- `CLAUDE.md`: Authority item 4, the decisions file (after the specs).

## Commits
- `8721237` Docs: Phase D product decisions; profiles design privacy options

## Checks
- Starting `git status`: clean.
- `npm run typecheck`: pass.
- `npm test`: 360 tests, 360 pass, 0 fail.

## Deviations / open questions
- The shell `cp` was denied in this unattended run, so I copied both files with Read/Write. The content is identical. The new files have LF line endings in the working copy, and Git normalises them on commit, as it does for the other docs.

## In-app checks
none (docs only)

## Manual checks needed
none
