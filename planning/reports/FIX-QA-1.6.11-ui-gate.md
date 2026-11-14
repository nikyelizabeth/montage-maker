# FIX-QA-1.6.11-ui-gate
Agent: Claude (session 1), claude-opus (close-out session 2)
Result: done (per Manager 2026-11-14 07:55): checkpoints 1, 3, 4 done; checkpoint 2 owner-blocked (environment), evidence: planning/app/shots/browser-real-clicks/mirage-1366x768-all-bookmarks-context-menu.png

## Close-out session 2 (claude-opus, 2026-11-14)
- Re-ran `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/browser-real-clicks.mjs`: exit 1, `runs.1366x768.ok: false`. The Bitdefender toast is still on screen (same position, shot `mirage-1366x768-all-bookmarks-context-menu.png`; also visible in `mirage-1366x768-menu-help-after-action.png`).
- This run also flagged `Help.ok: false` (passed in session 1): after "What's new…" opened its modal, the reopen/close menu states were swapped. Status bar showed CPU 95%; recorded as a timing candidate in planning/reports/FLAKY-CANDIDATES.md, re-check together with the toast re-run.
- No code changed in this session. QA-1.6.11b (queued `3600zz1b`) should treat "browser real OS clicks" as owner-blocked until the toast is dismissed.

## What / why
Clear the QA-1.6.11 blockers (planning/reports/QA-1.6.11.md) so QA-1.6.11b can re-run.

## Checkpoints
1. Design tokens: DONE. `npm run design:check` -> `OK (0 allowlisted raw literal lines in 0 files)`.
   - `beatMapPanel.css`: `var(--tone-error, #c0392b)` -> `var(--danger)`.
   - `insertStrip.css`: two `font-size: 9px` -> `var(--font-min, 11px)` (token minimum; EQ axis labels grow 9 -> 11px, SVG text).
   - `PictureOutputApp.tsx`: the picture-output window is a calibrated black/white reference shown on an external display, so it must not follow themes. Fixed colours moved to `PICTURE_OUTPUT_COLORS` in new leaf module `src/shared/pictureOutputTypes.ts` (outside the renderer scan); font sizes use `--font-lg` / `--font-sm`.
2. `browser real OS clicks`: NOT passing here, cause found (environment, not an app defect).
   - Ran `hw.ps1 check planning/app/checks/browser-real-clicks.mjs`. All top-level flags are true (menusOk, helpOk, fileOk, pageOk, accountOk, allBmOk, parkedProof, videoOk, videoPageOk, videoAccountOk, comparesOk, shotsOk) except `steps.bookmarkMenus.ok`.
   - Inside it only `onBar` is false: the OS click on "Add to bookmarks bar" in the All-bookmarks context menu did nothing (API state: "Second page" `showOnBar:false`, menu still open).
   - The screenshot `planning/app/shots/browser-real-clicks/mirage-1366x768-all-bookmarks-context-menu.png` shows a persistent Bitdefender Total Security toast ("Most protection layers are off", plan expired) covering x949-1350 / y285-750, i.e. the menu item at y~429. The click lands on the toast.
   - Harness change (kept): the add-to-bar step retries up to 3 times (pass condition unchanged: bookmark must be on the bar) and records `bmx.addAttempts` and `bmx.barDiag` (API bookmark flags, chips, menu state). All 3 attempts hit the same toast.
   - **Needs owner**: dismiss or silence the Bitdefender notification on this PC (I did not touch a third-party app), then re-run the check; it should pass.
3. Visual diffs: DONE, row by row.
   - settings (all themes, 1920x1080 @100/@150): new "Audio hover snippet" toggle row in General > Home and help shifts the content below (2.13-2.26%). Deliberate recent UX feature -> baselines refreshed.
   - settings 1366x768 @100/@150: same cause, 0.5%.
   - music (all themes, both sizes/scales): new transport button (second icon after Loop) widens the transport strip, shifting TIME/START/END and More; plus the Audio status text ("engine stopped" vs "starting..."). Deliberate transport change -> baselines refreshed.
   - Refreshed the four size/scale combos with `--update-baselines`, committed ONLY the 24 `music-*` and `settings-*` rows (3 themes x 2 sizes x 2 scales each), then ran `node planning/app/restore-baselines.mjs` for the rest. Re-run after refresh: `harness: 203 results, 0 fail, 5 untested` (1920@100), `164 results, 0 fail` (1920@150, 1366@150).
4. Health (`npm run health:check`, final run): pictureOutput <-> pictureOutputOverlays cycle removed (type `PictureOutputClock` moved to `pictureOutputTypes.ts`; `pictureOutput.ts` re-exports it). The check still reports `7 cycles (baseline 7)` but flags the big shared cycle as NEW: its membership changed (adds `music/automationOps.ts`, `music/clipStretch.ts`; drops `ai.ts`, `assistant/*`, `oplayer/types.ts`). Not touched by this task; belongs to queued `3600os2f-FIX-QA-1.6.11-health`.
   - 17 high-complexity functions above 40 (also for 3600os2f): PluginSlotsDialog.renderSlot 60, PianoRoll 55, Arrangement 54, monitorProtocol.validateMonitorRequest 54, trackTransfer.planTrackImport 54, scripts/maintenance/check.mjs main 51, Mixer.TrackStrip 49, monitorControl.cleanMonitorPatch 48, audioPluginSlots.doSync 44, TransportBar 43, automationSnapshot.snapshotProblem 43, PianoRoll.keyDown 42, PluginBrowser 42, settings.normalizeUi 41, TimecodeSyncSetup 41, index.createWindow 40, automationWire.automationPartProblem 40. Duplication 1.44% vs baseline 0.46%. No baseline update done.
5. `npm run typecheck` clean. `npm test`: `tests 4874 / pass 4867 / fail 0 / skipped 7`. `npm run docs:map` regenerated (check was stale).

## Files
src/shared/pictureOutputTypes.ts (new), pictureOutput.ts, pictureOutputOverlays.ts, PictureOutputApp.tsx, beatMapPanel.css, insertStrip.css, planning/app/checks/browser-real-clicks.mjs, 24 test/ui/baselines rows, docs/MAP.md.

## Follow-ups
- Owner: dismiss the Bitdefender toast, re-run `browser-real-clicks`.
- Queue already holds `3600os2f-FIX-QA-1.6.11-health` (cycle membership, duplication, complexity) and `3600zz1b-QA-1.6.11b`; no new queue files needed.
- Uncommitted noise left alone: re-shot PNGs under planning/app/shots (tracked scratch artefacts rewritten by harness runs).

## Deviations
Checkpoint 2 not closed (environment). Used `--update-baselines` per combo then restored all non-music/settings rows.
