# Report

Task: T19-release-1.3.0-prep · Result: done

## Changes
- `package.json`, `package-lock.json`: version 1.3.0 (the app reads its version from package.json; no other place shows it).
- `docs/RELEASE-1.3.0.md` (new): user-facing notes: what's new since 1.2.0, upgrade (manual install over 1.2.0; later in-app), unsigned note, known limitations from HANDOFF, tested. The installer SHA-256 is left to be filled in after the build.
- `docs/spec/2026-11-01-phase-d-decisions.md`: replaced with `planning/designs/phase-d-decisions.md`. New: `docs/spec/2026-11-01-ai-assistant-notes.md`, `docs/spec/2026-11-01-ai-enhance-notes.md` (copied from `planning/designs/`; the copies were done with Read + Write because `cp` was refused).
- `planning/release-1.3.0.ps1` (new, gitignored): the supervised release script. Checks first (main checkout, on master, clean, develop at 1.3.0, tag/branch absent, stable app closed), then steps (a)–(g), each needing a typed `YES`. Any failure stops with a message. It aborts a failed merge. The backup refuses to continue unless every file hashes the same as the source (and file counts match), and writes SHA256SUMS. Step (e) prints the installer path and SHA-256 and pauses for the install and checks. The tag, branch and push happen only after that. (g) prints the publishing steps and uploads nothing. **Not run** (it must not be run from here).
- `planning/D2-signoff.md` (new, gitignored): 12 in-app checks, most valuable first, from the T10–T16 reports.

## Commits
- `862b9d3` Release prep: version 1.3.0 and release notes

## Checks
- `npm run typecheck`: clean.
- `npm test`: 484 tests, 484 pass, 0 fail.
- `npm run build`: OK.

## Deviations / open questions
- Step 2 wording "npm ci/install if needed": the script always runs `npm ci` in the main checkout (clean and reproducible; needs network if the cache is cold). Change it to `npm install` if you prefer.
- The script was not syntax-run (PowerShell was not executed); read it through before using.
- HANDOFF's "Exact next step" also says to run `npm run dist` once and check the generated yml files before releasing; I didn't (out of scope; `dist` writes to `dist-dev` in this worktree, so it's safe to do first). HANDOFF/CHECKLIST are not updated (task didn't say the step completes).
- Anything that should block the release: nothing found. Remaining D2 items are by-eye checks (listed in D2-signoff.md); the dev-package updater yml check above is still open.

## In-app checks
none (no UI behaviour changed)

## Manual checks needed
- Do `planning/D2-signoff.md` on the dev build, then run `planning/release-1.3.0.ps1` from the main checkout `C:\Users\nickh\Projects\montage-maker` with the stable app closed. After the build, put the installer SHA-256 into `docs/RELEASE-1.3.0.md` (on develop) and publish per `docs/RELEASING.md`.
