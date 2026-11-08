Task: T34-5-profiles-build-step-5 (plan task 5 = P4, stage-end verification) · Result: done

Changes:
- docs/HANDOFF.md: Completed + Verification log entries for P4; next step P5.
- docs/CHECKLIST.md: E0 row notes P4 done, Stage P1 complete.
- docs/spec/2026-11-02-profiles-plan.md: "Changes during build" note for P4.
- planning/app/checks/ (gitignored, not committed): p4-drive.mjs, p4-sweep.mjs, t34-5-legacy.js, t34-5-dismiss.js.
- No product code changed.

Commits: f251038 Profiles: plan task 5: stage P1 verification

Checks:
- `npm run typecheck`: clean.
- `npm test`: 879 tests, 879 pass, 0 fail.
- `npm run build`: ok.

Agent findings: none consulted (not asked for at this stage end).

Deviations / open questions:
- First isolated run of the two-instance check showed the dead-profile sweep removing a live instance's work folder. Cause: in isolated runs (`MONTAGE_USER_DATA`) the guard/run scope is a hash of the data folder, so instances on different isolated folders cannot see each other. Not a product bug (real installs have no env override). Re-ran the sweep check with real paths and it passed. Recorded in plan 13b.
- The real-path check used throwaway profile ids under the DEV registry root `%APPDATA%\Montage Maker Dev Profiles\<id>` (never Stable); the folders were removed afterwards.

In-app checks:
- Legacy start unchanged (fresh isolated data): pass. Normal app, title "Montage Maker"; first-run setup, then the name prompt (existing behaviour). Shots `planning/app/shots/t34-5-legacy-first-run.png`, `planning/app/shots/t34-5-legacy-main.png` (looked at by eye).
- Two instances on different folders both start and stay up (`p4-drive.mjs`): pass.
- Second instance on the same folder refused: same path, upper case, trailing backslash and junction all pass (0.5 s, 0.5 s, 5.5 s, 5.5 s).
- Real paths, `p4-sweep.mjs`: pass. Sweep removed the dead owner's work folder, kept both live owners' folders and files; a second process on a live folder id was refused; closing one instance left the others untouched.

Manual checks needed: none (no UI added). Not verified: packaged exe, custom pipe DACL.
