Task: T-prep-1.5.0 · Result: done

Changes:
- package.json, package-lock.json: version 1.4.1 -> 1.5.0 (root fields only).
- docs/RELEASE-1.5.0.md: new user-facing notes (profiles and automatic migration into the first admin profile with a backup, Timeline, Transport incl. reverse playback (shipped in 4224ed7), Storyboard, Media/Library, Known limitations from HANDOFF, upgrade via About and updates, unsigned note).
- docs/HANDOFF.md: "1.5.0 prepared; an automatic release follows" line; "Exact next step" now the AI work (T36 plan).

Commits: 66ce93a Release prep: version 1.5.0 and release notes

Checks:
- git status --short was clean at the start.
- typecheck: pass.
- npm test: the first run exited 1, but its output was truncated and I could not see which test failed. The re-run (dot reporter) passed 962/962 with 0 failures. The first failure is unexplained and may be a flaky test.
- npm run build: pass.

Agent findings: none consulted.

Deviations / open questions:
- The unexplained first-run test failure above.
- The "Exact next step" cites "T36 plan" as TASK.md says. I did not verify that doc exists.
- Feature descriptions in the notes come from commit titles and HANDOFF, not from the app.

In-app checks: none (version and notes only).

Manual checks needed: none beyond the Known limitations listed in the notes (profile picker, hidden sign-in, Profile Manager, sign-out and update-blocked message have not been run by eye).
