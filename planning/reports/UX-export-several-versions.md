# UX-export-several-versions (3514nbb) — report

Agent: claude-opus
Result: done
Release: 1.6.11 · Lane A

## Journey status
Video export journey gains a step: from one Export, the creator gets the main video plus a smaller 720p copy and/or a vertical 9:16 crop next to it. No passing journey stage changed: without "Also make" ticked the request, job and render path are exactly as before (versions are omitted from the request).

## What and why
3514nb built the engine (shared compose of versions); nothing could request versions. Now the Export window can, and the job system runs, records, resumes and estimates them.

Touched modules: src/shared/exportFormats.ts, src/shared/jobs.ts, src/shared/estimate.ts, src/main/jobs.ts, src/main/estimate.ts, src/main/render.ts (hooks only), src/main/index.ts (IPC request cleaning), src/renderer/src/store/exportRequest.ts, src/renderer/src/components/ExportSetup.tsx, src/renderer/src/styles.css, docs/help/video/export-estimate-and-assistant.md (+3 images), docs/MAP.md.

### Checkpoint 1 — request + job plumbing
- `ExportRequest.versions?: DeliverableVariant[]`; `VERSION_720P`, `VERSION_VERTICAL`, `versionSuffix` (" (720p)", " (vertical)"), `cleanVersions` (IPC: known kinds only, no main, no repeats, ≤4), `versionsProblem` (whole montage, one video, one scene — else plain reason), `variantProblem` (720p only for videos taller than 720; vertical only for videos wider than 9:16).
- Target names: `exportSuffixes` adds the version suffixes after the main file; collision rules unchanged (number or replace per file, as today).
- `renderSnapshot` refuses with the plain reason, else one batch from `versionsBatch` (main + one `RenderVersion { out, variant, status }` each). Title "Montage video · N versions".
- `RenderBatch.versions` + `mainDone`; `batchOutputs` includes versions; new `batchDoneFiles` / `batchPendingFiles` used by job summary (files counted one by one), reserved outputs, recorded outputs (delete outputs), `renderOutputs`; move-folder moves unfinished versions only and keeps a finished main file.
- Wipe index: `onMain` and `onVersion` each add their file at once (like `onPart`).
- Resume (`versionsResume`): only unfinished versions; finished main skipped via the new smallest render option `BatchHooks.skipMain` (+ `onMain`). In render.ts: `shared()` writes only the version parts when `skipMain` (one left → no shared pass), compose returns before the main file, main chapters/rename skipped. Fallback (one after another) path unchanged. A finished file that is gone on resume is made again; a job stopped right after its last version is marked done without work.
- Protected projects: versions are written to the same output folder (same protected staging/Library rules: `jobLibraryOutputs` uses `batchOutputs`, so versions go into the Library with the main file; render.ts marks every version folder as an output folder).

### Checkpoint 2 — estimate
`versionRows` (shared/estimate.ts): one row per version after the main row ("720p copy", "Vertical 9:16"), sizes from `variantSize` (video bytes × pixel ratio + same audio), time = one more encoder when together, about another compose otherwise; strategy from `sharedStrategy` with free memory from the hardware info (`getHardware().freeRamBytes`); graphics-card encoder → "The graphics card encoder makes one version at a time." (matches render.ts). When shared, the main row is "Made together" too (render tries shared first). Version files count on the output drive (space items), in `durations` and `outputs`; queued-ahead space/time and live ETA include the version rows (`estimateRows`).

### Checkpoint 3 — UI
"Also make" group (fieldset, shared `Checkbox` + `InfoTip`, tokens only) under **What to export** in Normal and in Advanced › Range and parts (one element, both views). Shown only when allowed (`resolveExport().versionChoices`); hidden for Part / Each panel / several videos / multi-scene. No explanation paragraph: the reason is behind the "i". Export button says "Export 3 files".

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/exportVersions.test.ts`: tests 6, pass 6, fail 0 (targets, refusal, cleaning, outputs, resume, estimate shared vs low memory vs GPU).
- `npm run typecheck`: ok.
- Full `npm test`: tests 3779, pass 3776, fail 0, cancelled 0, skipped 3.
- `npm run build`: ok. `npm run docs:map`: Generated docs/MAP.md (1670 inventoried files). `npm run lint:boundaries`: same 2 pre-existing warnings, ratchet ok.

## In-app check
`planning/app/checks/ux-export-versions.mjs` (isolated data, project is a temp copy, 1920x1080 1-panel photo + music), via planning/hw.ps1:
- 1366x768: 21/21 PASS. 1440x900: 21/21 PASS.
- Group shown for Whole with both choices; hidden for Part; in view at both sizes.
- This PC's default encoder is the graphics card: estimate rows "Video: Rendered · 720p copy: Rendered · Vertical 9:16: Rendered", version reasons "The graphics card encoder makes one version at a time." Export → 3 files, 1920x1080 / 1280x720 / 608x1080, 90 frames each, every frame decodes.
- Settings › Performance custom CPU encoder: every row "Made together", reason "3 versions are made from one pass over the panels."; export → same 3 files, sizes and frames.
- Shots (all 7 themes, both sizes): planning/app/shots/ux-export-versions-<mirage|studio|hardware|light|gray|pink|hc>-<1366x768|1440x900>.png; results JSON ux-export-versions-<size>.json. Looked at mirage 1366, light 1440, hc 1366: readable, aligned with the segmented control, checkboxes and "i" visible.
- Help: docs/help/video/export-estimate-and-assistant.md "Also make: a smaller copy and a vertical version", images export-versions-{mirage,light,hc}.png.
- UI inventory: planning/reports/UI-FEATURE-INVENTORY.md export window line.

## Mockup self-check
No board shows "Also make" (planning/designs/concept export boards predate it); placement follows the existing What-to-export column and ux-guidelines (secondary tier, tick boxes, help behind "i"). The independent review is 3514nbb1-UIREVIEW-UX-export-several-versions.md (already queued).

## Decisions (Codex decision)
- Owns did not list src/main/index.ts, src/renderer/src/store/exportRequest.ts or styles.css: each needed a minimal edit (IPC request cleaning, draft field + allowed choices, one small token-only rule). Without them the feature can't work.
- Only 720p and vertical offered (the task's two choices); the variant union stays open (captioned later).
- Reopening a project file starts the Export window from its defaults (existing draft behaviour), so ticks are not remembered across reopen; left as is.
- Estimate row time for versions is a rough factor (no measurements of version encodes yet); sizes are pixel-proportional.

## Observations (not changed)
- The Normal goal summary still says "graphics card" after switching Performance to custom CPU (the estimate line says CPU (x264)). Pre-existing, outside this task; noted for the reviewer.

## Not done / follow-ups
None in scope. Review: planning/queue/3514nbb1-UIREVIEW-UX-export-several-versions.md.

## Commits
- ee372d68 cp1+cp2
- (cp3+cp4 commit: see CODEX-LOG line)
