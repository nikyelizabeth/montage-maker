# Task

Status: queued
Model: haiku
Id: UX-rename-baseline-signoff
Release: 1.6.9
Lane: A
Size: medium
Depends: UX-rename-combined-to-music-video-b (partial, checkpoints 1, 2, 4, 5 committed)
Owns: test/ui/baselines (1366x768@100 PR rows only, after sign-off), planning/reports/UX-rename-combined-to-music-video.md, planning/reports/fidelity/UX-rename-*.png, planning/CODEX-LOG.md (one line)
Must-not-touch: src/ (no product change), internal ids ('combined', settings, project fields, IPC, CSS classes), music-* and library-* baselines (not rename-caused; music belongs to the music-studio-bar fidelity task), docs/help/video/export-estimate-and-assistant.md (belongs to 3495bb)

# Goal
Bring the 1366x768@100 PR baselines in line with the current 1.6.9 chrome, so qa:ui stops failing on rows whose only real change is the menu row, the top-bar page selector and the Music Video label. This is NOT a rename-only refresh: the rename-only proof failed (see the report, Session 5).

## Background (proven in UX-rename-combined-to-music-video, session 5)
- dialog-command-search-mirage baseline vs current shot differs in: menu row (baseline "File Edit View Media Browser Player AI Tools Security Window Help"; now "File Edit View Media AI Tools Window Help", owner 2026-11-08 15:45 PT), top-bar page selector (now Home, Library, Player, Browser, Split, Convert, Jobs; commit 386377e3), search placeholder (narrower "Search proje..."), command list (Import MIDI added), status-bar studio name "Combined Studio" -> "Music Video Studio".
- The same top bar and menu row appear in every 1366x768 row, so video/combined/convert/split/jobs/browser/home/profile/player diffs have the same non-rename causes plus the label.
- The status-bar CPU and Disk values are masked in the harness (commit 73e870c0). Two runs gave identical per-row numbers.
- library-mirage is not reachable in run 1 (untested) and 4.84% in run 2: flaky reachability, not rename.

## Checkpoints
1. Sign-off first: confirm in the report that the current chrome (menu row, page selector, command list) is the target for these boards. Check planning/reports/fidelity/SIGNOFF.md and planning/roadmap/FIDELITY-GATE.md. If there is no sign-off for the menu row and page selector, write "needs owner" in the report, refresh NOTHING, and stop this task at checkpoint 1 with Result: blocked.
2. Re-run `npm run qa:ui -- --matrix=pr --only=1366x768@100` twice and quote per-row diffs. Done when the two runs agree on every row except library (explain any difference).
3. Refresh only the rows whose diff is explained by the chrome/label change (video, combined, convert, split, jobs, browser, home, dialog-command-search, profile, player; x3 themes): `npm run qa:ui -- --matrix=pr --only=1366x768@100 --update-baselines`, commit only those rows, then `node planning/app/restore-baselines.mjs`. Done when `git status test/ui/baselines` lists only the committed rows and the report lists each one with its cause.
4. Shoot the Music Video studio bar at 1366x768 and 1440x900 (planning/app/checks/UX-rename-combined-to-music-video-shots.mjs) if the shots are still missing, and retake the Music Video chip shot for docs only when 3495bb is done (not here).
5. Full `npm test` and `npm run build` once before the last commit. Quote the summary lines.
6. Commit each checkpoint (subject ends `(Claude)`). Report, one CODEX-LOG line.

## Manager decisions
- Do not refresh a row whose diff is not explained by the rename. Music and library rows are out of scope.
- Keep the 'combined' id and all saved data.
- Onboarding tile shots: 1440x900 walk passed (planning/app/shots/onboarding-1440x900/onboarding-step2-what-to-make.png shows "Music Video"); the copy into planning/reports/fidelity is not done because help:shot only writes under docs/help. Copy them in this task with a tool that is allowed, or log it as a gap.
