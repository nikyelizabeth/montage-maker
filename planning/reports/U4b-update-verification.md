Task: U4b-update-verification · Result: partial (installed-build test fully passed, 36/36; the dev-app Save As and two-profile checks were not run)

Full report: see planning/REPORT.md at the time of writing. Summary:
- Commit 2f8462e "Updates: QA fixes (2)": silent install (the update used to stop at the installer wizard, so the app never restarted — behaviour change, please confirm), app shut-down before the installer starts, other profiles rechecked after the autosave, migration version write inside its try and all-or-nothing restore, test-only Save As hook.
- Installed-build run 1.5.98-preview.1 -> 1.5.99-preview.1 (scripts planning/app/checks/u4b-*.mjs): offered, downloaded and verified, save question, Save Project & Update, restart as the new version, project/settings kept, What's New once, beta not offered, Install When I Close did not install over unsaved work and left the note.
- Checks: typecheck pass; full npm test twice, 1309 tests / 1308 pass / 0 fail / 1 skipped; build ok.
- Not exercised in the installed build: blocked-by-running-export (test export is ~1 s; unit-tested), protected-project staging after an update, two-profile blocking, kill during download.
- qa-engineer and senior-engineer findings: fixed the small ones; deferred items are in docs/HANDOFF.md "Unresolved issues" (U4b).
