# Task

Status: queued
Model: haiku
Id: UX-rename-combined-to-music-video-b
Release: 1.6.9
Lane: A
Size: small
Depends: UX-rename-combined-to-music-video (partial, committed harness fix)
Owns: planning/app/checks/qa-ui-harness.mjs (STATUS BAR MASK only), test/ui/baselines (rename rows listed below only), test/ (onboarding label test), docs/help (studio names, if any still say Combined), planning/reports/UX-rename-combined-to-music-video.md, planning/reports/fidelity/UX-rename-*.png
Must-not-touch: internal ids ('combined' studio id, settings keys, project fields, IPC names, CSS classes, file names); music-* and library-* baselines (not rename-caused, see Manager decisions)

# Goal
Finish the rename task's remainder: (a) mask run-dependent status-bar values in the qa:ui harness, (b) refresh the baselines of rows whose ONLY change is the studio label, (c) shoot the Onboarding studio tiles, (d) full test + build, commit.

## Background (from UX-rename-combined-to-music-video, session 4)
- The harness studio-switch matched menu items by regex: `/Video/` and `/Music/` matched "Music Video Studio", so the Video and Music rows were driven into the Music Video studio. Fixed in planning/app/checks/qa-ui-harness.mjs SURFACES (anchored `^Video Studio$`, `^Music Studio$`, `^Music Video Studio$`), commit of session 4.
- After that fix, qa:ui 1366x768@100: pass 168, fail 34, untested 5 (was 158/34/7).
- Still failing for a NON-rename reason: music-mirage 8.1%, music-light 5.2%, music-hc 8.2% (the Music studio now shows the transport bar and the "Audio: unavailable" line from commit eaa344bd; baselines are stale). library-mirage 4.8%, library-light 4.1%, library-hc 5.0% (cause not yet proven).
- Status bar CPU and Disk values differ on every run (video-mirage: CPU 15% vs 67%, Disk 110 vs 115 GB). This noise is inside the rename rows, so a refresh would bake volatile values into baselines. Mask them first.

## Checkpoints
1. Harness: mask the status bar CPU and Disk text the same way STABILIZE masks "Est. export" (replace the value text with a fixed string, keep the element). Done when: two consecutive `npm run qa:ui -- --matrix=pr --only=1366x768@100` runs show identical status-bar text, and the output is quoted in the report.
2. Investigate dialog-command-search-mirage-1366x768@100 (2.99%, high) and home/player rows: check whether the diff is only the "Music Video" label. Done when: each row has a stated cause in the report (text-only or not).
3. Refresh ONLY rename-caused rows with `npm run qa:ui -- --matrix=pr --only=1366x768@100 --update-baselines`, commit only these baselines: video-{mirage,light,hc}, combined-{mirage,light,hc}, convert, split, jobs, browser, home, dialog-command-search, profile, player (x3 themes each) IF their cause is confirmed as the rename in checkpoint 2. Then `node planning/app/restore-baselines.mjs`. Done when: `git status test/ui/baselines` shows only the committed rows, and the report lists each refreshed row with cause "rename Combined -> Music Video".
4. Onboarding studio tiles: shoot at 1366x768 and 1440x900 (`npm run help:shot` for docs images); add or confirm one test that the setup tile label is "Music Video" and the id is 'combined' (src/shared/setup.ts). Done when: the test output is quoted and the shots are in planning/reports/fidelity/.
5. Full `npm test` and `npm run build` once before the final commit. Done when: outputs quoted in the report.
6. Commit each checkpoint (subject ends `(Claude)`), report to planning/reports/UX-rename-combined-to-music-video.md (append Session 5), log one CODEX-LOG line.

## Manager decisions
- Library and music baselines are NOT rename-caused: do not refresh them here. Log them as follow-ups in the report (music rows belong to the music-studio-bar fidelity task).
- No baseline refresh if the cause is not proven text-only (rule: never refresh to make an unexplained diff pass).
- Keep the 'combined' id and all saved data. Search keeps "combined" as a keyword (already done in 3a7e18ad).
