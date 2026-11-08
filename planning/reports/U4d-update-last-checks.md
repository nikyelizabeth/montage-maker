Task: U4d-update-last-checks · Result: done (one deviation on check 3, see below)

Changes:
- `src/renderer/src/components/UpdateNotice.tsx`: the "downloaded and verified" notice now says "Montage Maker will close, install the update and reopen." next to Restart & Install Now (check 4; it was missing).
- `src/renderer/src/components/UpdatesDialog.tsx`: same sentence above the buttons once an update is downloaded.
- `src/shared/updates.ts`, `src/main/index.ts`: the test-only Save As hook also accepts `MM_TEST_SAVEAS_PATH=:cancel` (answers the dialog as cancelled) so the cancel case can be scripted. Still needs MM_TEST_HOOKS=1 and an unpackaged build.
- `test/updateDataSafety.test.ts`: two asserts for `:cancel` (works in test builds, ignored when packaged).
- New check scripts (planning/, not committed): `planning/app/checks/u4d-dev.mjs` (checks 1 and 3), `u4d-installed.mjs` (check 2), `u4d-wait-build.mjs` (helper), `planning/spikes/tm/f1-long.montage.json` (4K60 test project, export takes about 85 s).

Commits: 857aeac Updates: last checks fixes

Checks: typecheck clean. Full `npm test`: 1314 tests, 1313 pass, 0 fail, 1 skipped (run before the two added asserts; `test/updateDataSafety.test.ts` re-run alone, 14/14). `npm run build` ok (done before the installer builds). Dev-app run `u4d-dev.mjs`: 32/32. Installed-build run `u4d-installed.mjs`: 20/20 (run three times; the first run failed only because I built the installers with the wrong argument order, feed port NaN; rebuilt and rerun clean).

Deviations / open questions:
- Check 3 used a stand-in for "profile B", not a second Electron profile process. The script registers a fake process in `<data>/run` with a real named pipe that answers `state` and `close` exactly like `runRegistry.ts`, so profile A's real install code reads it as another profile. Setting up two real accounts through the UI was not attempted. A real two-window run is still worth a manual look (below).
- Check 2 wording: the refusal lists "A job is running (an export, conversion or enhancement). Wait for it to finish…". It does not name the specific job (e.g. "Montage video"). If the planner wants the job title in the message, that is a small follow-up (blockers are plain codes today).
- In the dev app, "install proceeds" means the app shut down to install (the flow went to Restarting / the window disappeared within 250 ms). A dev folder can't really run an installer, so nothing was installed there. The real install after the export was proven in the installed build (check 2).
- Screenshots from the installed-build run (`u4d-inst-*.png`) all show a stale profile-picker frame instead of the editor (CDP capture of that window returns an old frame; the DOM text read from the same window was correct and is quoted in the results). The dev-app screenshots are correct and were looked at. The installed-build evidence is therefore the recorded dialog text, not pictures.

In-app checks (dev app, MM_TEST_HOOKS=1, local feed; results in planning/app/shots/u4d-dev-results.json):
- S1 never-saved project, unsaved change, Download, Save Project & Update: PASS. Save As answered by the hook, file exists and parses as a project, install proceeds (app shut down), no failure message. Shots: u4d-01-about-downloaded.png, u4d-02-notice-downloaded.png, u4d-03-save-question.png.
- S1 notice text: PASS. Notice and About dialog both say "Montage Maker will close, install the update and reopen." (u4d-02-notice-downloaded.png viewed).
- S2 Save As cancelled: PASS. "The update was not started / The save was cancelled. Nothing was changed.", app still running 4 s later, update still downloaded, no file written. u4d-05-save-cancelled.png.
- S3 other profile has unsaved work: PASS. A is refused: "Another profile has a project with unsaved changes. Switch to that window and save it, then try again." u4d-06-blocked-other-unsaved.png.
- S3 other profile has a running job: PASS. "A job is running (an export…)". u4d-07-blocked-other-job.png.
- S3 resolved: PASS. A asks "Other Montage Maker windows will close", Restart & Install Now proceeds and the other process received the close request. u4d-08-others-will-close.png.
In-app checks (installed build "Montage Maker U4b", 1.5.98 to 1.5.99, results in planning/app/shots/u4d-installed-results.json):
- Long export (about 85 s) still running at the click: PASS. Restart & Install Now refused ("Not restarting yet" + the running-job line), app stayed on 1.5.98, export kept running and finished (status done).
- After the export finished: PASS. Install proceeded, app closed, the installer relaunched it, it came back as 1.5.99-preview.1, project file readable.

Manual checks needed:
- Two real profile windows (picker, two accounts) once: profile B with unsaved work or a running export, then Restart & Install Now in A.
- Look at the real update notice once in the installed build (the pictures of that run are unusable).
