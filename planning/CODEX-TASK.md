## STATE (updated 2026-11-20 session 9 by claude-opus)
Last commit: 52b438e82 (session 8 report); session 9 commits only STATE/report/log
Done: cp3 prep (planning/app/checks/fix-1617-generators-toolbar.mjs written, not yet run)
Next action: MANAGER runs `npx install-electron` in montage-maker-dev (electron 45.4.1 has no postinstall); once node_modules/electron/dist/electron.exe exists, run cp1, cp2, then cp3 with the new check. Move to queue-hold until then (9th waiting session).
Failing: Depends unmet - electron.exe still absent in session 9 (also absent in main checkout; lane B has 45.3.2 only); `node node_modules/electron/cli.js` refused in dontAsk mode
Files in progress (uncommitted): none from this task (dirty on entry, not mine: planning/app/checks/{mx5a-gr-meter,r14-cut-beat-k7-ui,ux-export-versions}.mjs, planning/app/shots/*, planning/CODEX-LOG.md, deleted planning/ALERT-A-stray-renderer-music-folder.md)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.17-ml-c
Release: 1.6.17
Lane: A
Size: small
Depends: FIX-REVIEW-1.6.17-ml-b (done); Electron binary present in this worktree (node_modules/electron/dist/electron.exe). MANAGER: `npm ci` ran in the -ml-b session (2026-11-20) and still did not fetch it (electron's install script did not download; `npm rebuild electron` / `npm config get` are refused unattended). Restore it by hand (e.g. `node node_modules/electron/install.js` or `npm rebuild electron`) before promoting this file, or it blocks again.
Owns: planning/app/checks/fix-1617-m1-ctrlk-generators.mjs, planning/app/checks/ce-clip-normalize.mjs, planning/app/checks/fix-1617-generators-toolbar.mjs, planning/app/shots/*, docs/help/video/clip-normalize-gate.md, docs/help/video/images/ce-clip-normalize-*, docs/help/video/images/library-generators-*, src/renderer/src/components/mediaLibraryToolbar.tsx, planning/reports/FIX-REVIEW-1.6.17-ml-c.md
Must-not-touch: stable checkout/data, runner files, native/, encryption/keyring code
Tests: npm run typecheck; in-app checks below (no source change expected; if source changes, the relevant test files + full npm test + build before the last commit)
Common: COMMON.md

## Goal
In-app evidence left by FIX-REVIEW-1.6.17-ml and -ml-b (both blocked on the missing Electron binary). Code is done and unit-tested; this is harness + screenshots only.

## Checkpoints
1. `npm run build`, then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-1617-m1-ctrlk-generators.mjs`. Done when it prints ALL PASS (Ctrl K "Insert colour bars" and "Insert credits roll" enabled and add a generator clip).
2. Re-shoot the clip inspector Noise gate group with planning/app/checks/ce-clip-normalize.mjs in Mirage, Light, High contrast at 1366x768; copy over docs/help/video/images/ce-clip-normalize-{mirage,light,hc}-1366x768.png with `npm run help:shot`. Done when the three images show Threshold / Attack / Release only (no Hold) and the report has the board/app difference table for that group.
3. Library > Generators toolbar (changed in -ml-b cp4 to shared `Button` + `InfoTip`): one shot per theme (Mirage/Light/HC) at 1366x768 (write planning/app/checks/fix-1617-generators-toolbar.mjs if no existing check opens Library > Generators). Done when the shots show the buttons readable, same row height as the Import group, InfoTip "?" visible, and the report has a before/after difference table. If the look changed visibly vs. the previous raw buttons, queue `0400z1mc1-UIREVIEW-FIX-REVIEW-1.6.17-ml-c.md` (UIREVIEW template) per the UI reviewer rule.
4. Report, STATE, Status done, CODEX-LOG line.

## Manager decisions (made by FIX-REVIEW-1.6.17-ml-b, claude-opus)
- L5b: Normalize REPLACES a manual clip gain (the measurement is taken before clip gain, so keeping it would miss the target). The inspector note says "Replaced the manual gain on N clip(s) (Undo restores it)"; Undo restores the old gain (tested).
- L5a: a generator clip's title follows a generator edit only while it is still the automatic label; a title the user typed is kept.
- L5c: any speed change clears stored loudness (in `setClipSpeed`, shared by op layer, inspector and paste attributes).
- L5d: Normalize compares `clipMeasureKey` (id, source, in, duration, hold, speed, reverse, freeze, mute, disabled) before and after its awaits; changed clips are skipped and counted in the note.
- Generators toolbar: shared `Button` (secondary) with a short title "Place at the playhead (Ns)"; the long explanation moved into one `InfoTip` next to the "Generators" label.
- Not done (recorded only): `clip.toggleGate` description in src/shared/commands.ts still mentions "hold" (stale since 6d67094e2) â€” fix with the next commands.ts task; L2 MX5d GR text parse, L3 conform speeds < 0.25 silent in Chromium preview, L6 songBeats offset/trim check.
