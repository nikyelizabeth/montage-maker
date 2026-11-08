Task: PREP-1.6.7
Agent: Claude
Result: done
Commits: see git log (prep commit on develop, subject "1.6.7 release: PREP-1.6.7 ... (Claude)")

## Gate check
- QA-1.6.7 header: `Result: done`; final status from QA-1.6.7k (CP1-CP7 done). No critical/high open. Read in planning/reports/QA-1.6.7.md.

## Changes
- package.json and package-lock.json (root and packages[""]): version 1.6.6 -> 1.6.7. No other version literal in src, test or scripts.
- docs/RELEASE-1.6.7.md: new release notes, "What's new to try" first, limits, verification, unverified platforms/hardware.
- docs/HANDOFF.md: new "Current checkpoint: 1.6.7 release preparation" at the top.
- docs/CHECKLIST.md: new "1.6.7 release checkpoint" section at the top (done / not in 1.6.7 / unverified).
- docs/DAW-FEATURE-MATRIX.md: new "1.6.7 release availability" section at the top. The older table rows are unchanged.
- No source code changed, so no MAP regeneration was needed.

## Commands (real output)
- `npm run typecheck`: `tsc --noEmit` ran with no errors.
- `npm test`: `ℹ tests 2425`, `ℹ pass 2424`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 1` (exit 0).
- `npm run build`: electron-vite built main, preload and renderer (`✓ built in 384ms` / `19ms` / `505ms`). Only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings.
- Not re-run here (last run in QA-1.6.7k or the QA-1.6.7 gate): `npm run test:native` 48/48, `npm run health:check`, `npm run audit:release`.

## Follow-ups
- Release only through `planning/release-auto.ps1` (runner). Do not publish or run dist:stable by hand.
- Unverified items are listed in the release notes and CHECKLIST: physical MIDI hardware, real unplug, 4K, four-input recording, macOS/Linux, real Windows sign-out during a MIDI take, a file written by a released 1.6.6 build.
- Bounce to audio and Freeze track are documented in help but were not exercised in QA-1.6.7. The release notes say so.

## Deviations
- The task said "feature matrix". I added a release section above the living history. I did not rewrite the older table rows, because they are the development record.
- planning/CODEX-TASK.md and planning/CODEX-LOG.md were already dirty on entry (runner-written). They are not part of the commit; the STATE and log edits are uncommitted.
- Pre-existing dirty paths on entry (help images, planning checks and reports) are not committed.
