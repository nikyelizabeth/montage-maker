# R14-music-remix-to-length: "Fit to length" (engine, timeline and Quick montage apply, request path)

Agent: claude-opus
Result: partial. The engine and both apply paths are done and tested. The dialog, commands, help page and screenshots are in the follow-up `planning/queue/0200a6b-R14-fit-to-length-ui.md`, and its UI review is queued as `planning/queue/0200a6b1-UIREVIEW-R14-fit-to-length-ui.md`.
Journey status: no journey stage changed yet. Nothing is visible to users until the follow-up adds the UI. Existing journeys are unchanged: the Quick montage export and preview tests still pass, and pieces without the new field play exactly as before.

## Entry
- Dependencies are met. R14-beats is done through R14-beats-overlay-import (5e68c1845). R14-analysis is done through R14-analysis-NF6-ui. The earlier "waiting" results no longer apply.
- The runner's autocheck failure (`lint:boundaries`) is resolved. The stray `src/renderer/src/musicVideo/` folder is gone, and `npm run lint:boundaries` now passes with only the 2 old warnings.
- The task text had no checkpoints. I defined 5 and recorded them in the CODEX-TASK.md STATE block.

## What was built and why (bounded to PATENT-CHECKLIST section E, "Fit to length")
| cp | Commit | What |
|---|---|---|
| 1 | ab283f311 | `src/shared/music/fitToLength.ts` builds the plan (rules below). It also provides `planClips` (output clips with fades), `nudgeSeam` (moves a cut by whole beats) and `renderFit` (a reference render that uses the engine's own `fadeGainAt` equal-power curve). |
| 2 | f30abd6ef | `src/shared/music/fitToLengthApply.ts`. `fitPlanCommand` replaces a Music Studio clip with its pieces in one `batch` (one undo step, labelled "Fit to length"). The pieces use equal-power seams. It refuses clips with a stretch, offline process or gain envelope. `fitInputForRange` plans a trimmed clip inside its own range. |
| 3 | d36f7e817 | Quick montage "fit music to video". Montage music pieces get `crossfadeShape: 'equalPower'` and `Fade.curve: 'qsin'`, used by the preview `fadeGain` and by the export, which emits `afade … :curve=qsin`. `fadeFilter` moved from `src/main/mix.ts` to `shared/montage/audio.ts` so the preview and export curves are defined in one place. New: `fitMontagePieces`. |
| 4a | b0d15197b | Request path: IPC `library:musicFit` (validated request, same `library:` lock rules), `MusicAnalyser.fit` (detects first if needed, decodes for bar levels), preload `musicFit`, renderer store `fitMusic`. A fit stores and writes nothing; plans are sample positions only. |

Rules as implemented (hard filters, then one ranking number):
- Phrases are 4 or 8 bars long, counted from the detected or corrected bar starts.
- The first and last phrase (intro and outro) are never cut.
- A jump is allowed only between phrase boundaries that have the same chord label and bar levels within 3 dB.
- A skip never crosses a region the user pinned as must-keep.
- Shortening uses 1 or 2 skips. Extending uses one loop repeated (up to 64 times) or 2 loops.
- Variations are ranked only by |length − target|. There is no weighted cost and no DP or shortest-path search.
- Up to 4 distinct variations are returned.
- Endings: within 10 ms of the target counts as exact; a longer plan fades out at the target; a shorter plan is followed by silence.

Lawyer packet: I appended the method, sources with dates, the differences from the Adobe Remix area, and the source files to `planning/legal/LAWYER-PACKET-music-analysis.md`.

## Tests (real output)
- `test/fitToLength.test.ts`: 10/10.
  - Plans are exactly the target length, jump only between same-chord inner boundaries, and keep the intro.
  - Beat continuity: every output beat interval is 1 beat ±2 samples across the seams.
  - No clicks at seams: with seams shifted 0–19 samples, the max sample step stays ≤ 1.5× the source's. The same seams without a crossfade exceed 2×, which shows the detector catches a hard cut.
  - Also covered: loops, pins, the level threshold, fade and silence endings, the unchanged fallback, nudge, and that the render equals the clips × the engine curve and is deterministic.
- `test/fitToLengthApply.test.ts`: 3/3. The Music Studio pieces, rendered through the graph's own `clipSourceFadeFields` + `fadeGainAt`, equal `renderFit` sample for sample, including a trimmed clip. The tests also cover the batch/undo label and the refusals.
- `test/fitToLengthMontage.test.ts`: 4/4.
  - Real vendor FFmpeg (the test ran, it was not skipped): `afade` with our filter text matches the preview gains sample by sample to within 1e-4, for fades in and out.
  - The montage pieces sit exactly where the plan puts them, and the seams give the engine's equal-power gains.
  - Pieces without the new shape still play linear.
- `test/fitToLengthRequest.test.ts`: 3/3. Covers detect-then-plan, reuse of the stored detection, ranges and pins, that a protected item gets no write from a fit, refusals, a locked item, and "no bars".
- Regression runs: mix/export tests (mix, mixSealed, kfExport, clipSpeed, bgSound) 30/30; music analysis tests 19/19.
- `npm run typecheck`: clean before every commit. `npm run lint:boundaries`: unchanged warnings. `npm run docs:map` was regenerated with each commit.
- Full `npm test` before every commit (the manager note requires it): cp1 6047 tests, 6037 pass, 0 fail; cp2 6040 pass, 0 fail; cp3 6044 pass, 0 fail; cp4a 6047 pass, 0 fail.
- `npm run build` was not run because no UI shipped. The follow-up runs it.
- In-app checks: none, because there is no UI yet.

## Deviations / notes
- The cp1 commit also contains 5 screenshots (`planning/app/shots/music-analysis-*.png`) that a previous session had left staged. I tried to unstage them, but the command was refused, so they went into ab283f311. They are harness images from the analysis panel review and contain no code.
- Codex decision: I added the optional field `crossfadeShape` to montage music pieces without a format-version bump. Older builds ignore it and play that crossfade linear, and the project still opens. This is the same additive pattern as `alts` and `game`.
- Codex decision: in Quick montage the end fade (when a variation is longer than the target) uses the piece's existing linear fade-out. The seams are equal power everywhere.
- Codex decision: for now the bar-level pass runs in the main process after decode (about 100 ms for a 10-minute song). The follow-up notes moving it into the worker if it ever stalls.
- No review agent was used. The change adds no new architecture: one `library:` IPC handler in the existing pattern, pure modules, and an additive project field.

## Not done (moved to the follow-up 0200a6b)
- `rescalePlan` for a section whose sample rate differs from the item's.
- The dialog (target, variations, nudge, pins, preview, apply/cancel), the two entry points, and Ctrl K commands.
- The help page, COVERAGE and offline-help rows, harness screenshots in all themes, and the feature-inventory row.

## Dirty paths on entry (not mine, not committed)
`planning/app/checks/ux-export-versions.mjs`, many `planning/app/shots/fx-editors-*.png`, and other runner or lane files that were present before this session.
