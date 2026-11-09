# UX-estimate-chip-combined-shot (1.6.9)

Agent: claude
Result: blocked
Lane: A (montage-maker-dev, develop)
Depends: UX-estimate-chip-video-shots (commit 805bc4c0, done)

## What was run

Checkpoint 1: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-estimate-ai-shots.mjs`

Output (verbatim):

```
PASS Video advanced: estimate chip in the studio bar, before Export {"bar":true,"chip":true,"chipText":"Est. export: up to 3 sExport time up to 3 sRough estimate · ","chipBeforeExport":true,"ai":true,"order":["studio-estimate","export-tab"],"studioTabs":["Video","Music","Music Video","estimate-video","Est. export: up to 3 s","Edit","Export","Quick"]}
PASS Video advanced: AI button shown when the assistant is available {"ai":true}
PASS Combined: estimate chip in the studio bar, before Export {"bar":true,"chip":true,"chipText":"Est. export: up to 3 sExport time up to 3 sRough estimate · ","chipBeforeExport":true,"ai":true,"order":["studio-estimate","export-tab"],"studioTabs":["Video","Music","Music Video","estimate-video","Est. export: up to 3 s","Edit","Export","Quick"]}
PASS Music bar rendered {"est":false,"ai":false}
{"pass":true}
```

## Why this is blocked (checkpoint 1 is NOT met)

1. **The "Combined" PASS is a false pass.** The check clicks the studio tab by the text `Combined`
   (`planning/app/checks/ux-estimate-ai-shots.mjs:18,47`). The app now labels that tab `Music Video`
   (`studioTabs` in the output above lists "Music Video" and no "Combined"). The click finds nothing and
   silently does nothing, so the "Combined" state is actually the Video studio (`estimate-video` project).
2. **The label check fails.** Viewing `planning/app/shots/estimate-ai-combined-mirage-1440x900.png` shows the
   Video tab selected and the status bar reading "Video Studio · estimate-video". It does not read
   "Music Video studio", as the done-when requires.
3. **Side effect: stored shots overwritten.** The run overwrote the tracked estimate shots in
   `planning/app/shots/` with these Video-studio captures. Modified (uncommitted) files:
   `estimate-ai-combined-{mirage,light,hc}-1440x900.png`, `estimate-ai-home-{mirage,light,hc}-1440x900.png`,
   `estimate-ai-music-mirage-1440x900.png`, `estimate-ai-video-advanced-{light,hc}-1440x900.png`
   (and `estimate-ai-video-advanced-mirage-1440x900.png`). HEAD is intact. Restoring with
   `git checkout -- <file>` was refused by the permission layer, so the working tree still has the overwritten
   images. **Needs owner or manager action:** `git checkout -- planning/app/shots/estimate-ai-*-1440x900.png`
   (or accept the new Video captures if that is wanted).

## Fix needed (outside this task's Owns)

`planning/app/checks/ux-estimate-ai-shots.mjs` is not in `Owns:` for this task, so it was not edited. The fix:

- change `clickByText('Combined')` to `clickByText('Music Video')` (line 47), and make `clickByText`
  report whether it found the button so a missing tab fails the check;
- keep the output file name `estimate-ai-combined-<theme>-1440x900.png` or rename it to
  `estimate-ai-music-video-...`; the task text names `estimate-ai-combined-mirage-1440x900.png`.

Then re-run checkpoint 1 through `planning/hw.ps1`. Checkpoint 2 (copy shots and update
`docs/help/video/export-estimate-and-assistant.md`) was not started, because it needs a correct Music Video shot.

## Not done

- Checkpoint 1: blocked (see above).
- Checkpoint 2: not started (depends on checkpoint 1).
- No commit made for this task. The working tree already had many unrelated modified planning files and deleted queue files
  (runner-owned), so nothing was committed to avoid mixing them in.

## Follow-ups

- Fix the check's tab label (see "Fix needed"), re-run checkpoint 1, then checkpoint 2.
- Restore the overwritten estimate shots from HEAD (see item 3).
