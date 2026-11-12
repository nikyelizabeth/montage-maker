# FIX-UIREVIEW-UX-export-several-versions (3514nbb1a)

Agent: claude-opus
Result: done

## Journey status
Video export journey (one Export → main + 720p copy + vertical crop): passes end to end on this PC with the graphics card (NVENC, one after another) and with Settings › Performance › CPU (x264, made together); every file decodes at its own size (1920x1080 / 1280x720 / 608x1080, 90 frames). No passing stage regressed.

## What / why (review items)
| # | Review item | Fix |
|---|---|---|
| 1 (medium) | Normal summary said "graphics card" while the estimate used CPU (x264) | `withEstimate` (src/shared/exportGoals.ts) takes the estimate's encoder (`SummaryEstimate.encoder`, filled by `estimateParts` from `est.encoderLabel`) and puts it in the line's last part. One source: the main-process estimate, which follows Settings › Performance. Before the first estimate arrives, the line keeps its own guess. |
| 2 (medium) | "Video length" claimed 1920×1080 for all 3 files | `versionRows` now records each version row's picture size (`BatchEstimate.dims`); `estimateSizesText` lists every size once: "3 videos · 0:03 each · 1920×1080, 1280×720, 608×1080 · 30 fps · …". |
| 3 (low) | "≈ 3.1 MB" not said to be the total | `estimateParts` adds "for N files" when the estimate covers several files (footer and summary line): "≈ 3.1 MB for 3 files". |
| 5 (low) | "Also make" vanished for Part / Each panel | `resolveExport` returns `versionOffer` (what the whole montage could have) and `versionsOff` (why the chosen part can't). The group stays, `<fieldset disabled>`, ticks kept but not requested; its "i" gives the reason. Still hidden for several videos / multi-scene projects (unchanged). |

Codex decision: the summary shows the estimate's full encoder label ("NVIDIA NVENC on NVIDIA GeForce RTX 4080", "CPU (x264)"), the same text as the estimate row, rather than a shortened word, so the two can never disagree. It makes the line longer on GPU machines; noted as polish below.

## Touched modules
- ui: src/renderer/src/components/ExportSetup.tsx, ExportEstimate.tsx, src/renderer/src/store/exportRequest.ts
- shared: src/shared/estimate.ts (`BatchEstimate.dims`, `estimateSizesText`), src/shared/exportGoals.ts (`SummaryEstimate.encoder`, `withEstimate`)
- tests: test/exportVersions.test.ts; harness planning/app/checks/ux-export-versions.mjs; help docs/help/video/export-estimate-and-assistant.md + 3 images

Deviation: src/shared/exportGoals.ts was not in Owns. The summary line is built there (`withEstimate`), so the single-source fix needs a 6-line change in it; no lane B change to it is unmerged (`git diff develop...lane-b` empty). No CSS changed.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/exportVersions.test.ts test/exportNormalView.test.tsx`: tests 15, pass 15, fail 0 (new: "estimate "Video length" names every file size once…", "summary line names the estimate encoder, not its own guess").
- `npm run typecheck`: clean.
- `npm run build`: ok.
- `npm test` (full): tests 3889, pass 3886, fail 0, skipped 3.

## In-app checks
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-versions.mjs <size>`:
- 1366x768: `{"size":"1366x768","shots":7,"pass":true}` (32 checks)
- 1440x900: `{"size":"1440x900","shots":7,"pass":true}` (32 checks)
New checks: Part and Each panel → group shown, disabled, both ticks kept + disabled, "i" = "Other versions are made only when the whole montage is exported as one file. Your ticks are kept…", button "Export" (not 3 files); GPU and CPU runs → summary ends with the estimate's encoder ("NVIDIA NVENC on NVIDIA GeForce RTX 4080" / "CPU (x264)"), "Video length" lists 1920×1080, 1280×720, 608×1080, footer + summary "≈ 3.1 MB for 3 files"; CPU run summary never says "graphics card".
Shots: planning/app/shots/ux-export-versions-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png.

## Self-check against the board (read ExportV2.png + mirage-1366, light-1440, hc-1366 myself)
| Element | Board (ExportV2) | App now | Status |
|---|---|---|---|
| Encoder named once, consistently | "GPU (NVENC)" in Encoder field | Summary and Video length both "CPU (x264)" (CPU run) / "NVIDIA NVENC on …" (GPU run) | fixed (item 1) |
| Per-output shape | each card shows its own shape | "1920×1080, 1280×720, 608×1080" in Video length | fixed (item 2) |
| Size total | "Estimated size 1.2 GB" | "≈ 3.1 MB for 3 files" in footer + summary | fixed (item 3) |
| Part / Each panel | — | group stays greyed, reason in "i" | fixed (item 5, check JSON; not shot) |
| Thumbnail cards "Export several at once" | cards | compact "Also make" row | accepted by reviewer (item 4) |
| Repeated "Made together" reasons | — | three identical "i" | not in this fix (manager decision, item 6) → queue-hold |
| Theme sameness | — | unchanged | not in this fix (item 7) |
mirage / light / hc: text readable, ticks and pink primary visible, hc borders present, footer fits at 1366x768.

## Follow-ups
- planning/queue-hold/3514nbb1b-POLISH-export-versions.md (review-loop cap: no further UIREVIEW): items 6 + 7, a disabled-state shot, and shortening the long GPU encoder label in the summary.

## Not committed (dirty on entry, not mine)
docs/MAP.md (only line endings vs HEAD on entry; `npm run docs:map:check` reports stale because of test-file counts on disk 619→617, unrelated to this change; `git checkout` of it was refused, left for the runner's MAP regeneration), native/audio-service/src/Main.cpp, planning/* files listed in git status at entry.
