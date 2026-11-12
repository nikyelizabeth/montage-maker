# FIX-UX-jpeg2000-master-export-review (3514mb1a)

Agent: claude-opus
Result: done
Follow-up: review `planning/queue/3514mb1b-UIREVIEW-FIX-UX-jpeg2000-master-export-review.md` (last review; review-loop cap).

## Journey status
Video journey, Export stage (private build): Export video › Advanced › JPEG 2000 master › options › Export › Done works end to end from the dialog's own Export button (image sequence and MXF, real files in the run's temp folder). No journey stage regressed (full npm test green).

## What changed and why (all 9 review rows)
| # | Review finding | Fix |
|---|---|---|
| 1 | Labels wrap, selects start at different x | `.j2k-options` is one grid (`max-content` label column + control column); every row uses `grid-template-columns: subgrid`, labels `white-space: nowrap`. Scoped under `.export-dialog` because that dialog makes `.field` a flex row. All five controls start at x = 412 at 1366 and 1440 (harness). |
| 2 | Locked selects look enabled | `.j2k-options select:disabled` uses the design-system token `--state-disabled-opacity` (0.4) + `cursor: not-allowed`; selects carry `disabled` and `aria-disabled`. Colour stays at opacity 1. Checked in mirage, light, hc. |
| 3 | Segmented controls unlabelled | Rows "Quality" (Lossless / Visually lossless) and "Save as" (Image sequence / MXF file), same label style as the selects; still the shared SegmentedControl, aria-label = visible label. |
| 4 | Estimate ignores options | `src/main/estimate.ts` scales the picture part of the J2K size by `j2kSizeRatio(cleanJ2k(request.j2k))` (`scaleJ2kSize`, sound and container overhead unchanged). Visually lossless ratio 0.58 from the cp3 measurements (103–105 MB vs 181 MB); bit depth linear; X′Y′Z′ = 12-bit. `j2kFrameBytes` uses the same ratio (was 0.30/0.45 = 0.67). Chip: 88.2 MB → 51.3 MB (visually lossless) → 58.9 MB (8-bit). |
| 5 | Result message + Audio PCM line unshot | Shot both. The Done dialog cut the path short ("C:\Users\nickh\AppData\Local\..."), so the `_j2k` folder name was not visible, and it offered Play / Play in player / Split for a folder of pictures. Fix (J2K-scoped, `RenderDialog.tsx` + `j2kResultLine` in `src/shared/jpeg2000.ts`): a line names "Folder <name>_j2k (one picture file per frame, plus <name>.wav when the montage has sound)" or "MXF file <name>.mxf (…)"; for a sequence the Play button becomes "Open folder" (same `openPath` call) and Play in player / Open in Split / Trim are hidden. No new buttons or IPC calls (the UI-layer ratchet and raw-control allowlist stay as they were). |
| 6 | Two-sentence reason | `j2kProblem` returns one sentence: "Cinema colour (X′Y′Z′) always uses 12-bit .j2c files (a .jp2 header would label it RGB)." (MXF: "… is always 12-bit."). The view shows it once. |
| 7 | Optional 2-column grid | Done as part of #1 (segmented pair and selects share the grid). |
| 8 | Keyboard walk | Real Tab presses (DevTools input): radio → Quality → Save as → Bit depth → Colour → Picture files → Show technical summary → Estimate details → Cancel → Export; 2 px focus outline on every J2K stop, mirage and hc. |
| 9 | Format row rhythm | No change (review: fine). |

Also: tooltip and help say "about 40% smaller" for visually lossless (measured) instead of "about a third".

## Self-check: difference table (reference `ux-export-video-advanced-mirage-1366x768.png` vs `j2k-master-mirage-1366x768.png`, `j2k-master-xyz-1366x768.png`, `j2k-master-xyz-light-1440x900.png`, `j2k-master-xyz-hc-1440x900.png`, `j2k-result-sequence-1366x768.png`; all Read)
| Element | Reference | App | Status |
|---|---|---|---|
| Option labels | "Quality" on one line, control right after it | Quality / Save as / Bit depth / Colour / Picture files each on one line | fixed |
| Control start x | Quality select at ≈ 385 px (label hugs its text) | all five at 412 px (column = longest label "Picture files") | fixed; 27 px right of the reference because the longest label sets the column (Flexible tier: alignment between rows wins over matching another format's single row) |
| Control width | full-width select | selects full width; segmented controls their natural width, left-aligned | same pattern as reference |
| Locked selects (X′Y′Z′) | (no reference) ux-guidelines: visibly disabled | dimmed to 0.4, not-allowed cursor, readable in mirage, light, hc | fixed |
| Reason line | one line | one sentence, one line at 1366 and 1440 | fixed |
| Segmented controls | every option has a label | "Quality", "Save as" | fixed |
| Estimate chip | follows the choices | 88.2 / 51.3 / 58.9 MB for lossless / visually lossless / 8-bit | fixed |
| Footer, menu row, AI button, Normal/Advanced switch | present | present, unchanged | same |
| Done dialog | names what was made | names folder (+ WAV) or .mxf in a line below the path; sequence: Open folder / Show in folder | fixed |
| Notification card | n/a | "Export finished · Montage video" (job title, every format) | not J2K-scoped: follow-up below |

## Tests and checks (verbatim results)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/jpeg2000.test.ts test/jpeg2000Export.test.ts test/estimate.test.ts …`: 33/33 pass (cp2); `test/jpeg2000Export.test.ts` 8/8 (cp3); `test/architectureScaffolding.test.ts test/ui/qaUi.test.ts test/jpeg2000Export.test.ts` 27/27 after the RenderDialog rework.
- Full suite (spec reporter to a temp file): `ℹ tests 3925 · ℹ pass 3922 · ℹ fail 0 · ℹ skipped 3`. The first full run had 2 failures caused by this task (`repository UI layer allowlist is current`: RenderDialog.tsx IPC calls 11 > allowed 9; `controls: … allowlist is not exceeded`: RenderDialog.tsx 20 raw controls > 18). Fixed by reusing the existing buttons instead of adding new ones; no allowlist change.
- `npm run build`: ok (electron-vite).
- `npm run docs:map:check` was stale → `npm run docs:map` (3 lines).
- Harness `planning/app/checks/j2k-master-export.mjs` 1366x768 and 1440x900: all PASS (labels/aria, one x, estimate changes and returns, 7 themes visible, X′Y′Z′ one-sentence reason, locked look).
- Harness `planning/app/checks/j2k-result.mjs` (new) 1366x768 and 1440x900: all PASS (Tab walk mirage + hc, Audio PCM line sequence + MXF, real sequence + MXF exports from the dialog into the run folder, Done dialog names + buttons).

## Touched modules
src/renderer/src/components/ExportSetup.tsx (J2kFields only), src/renderer/src/styles.css (J2K-scoped block), src/renderer/src/components/RenderDialog.tsx (J2K result only), src/shared/jpeg2000.ts, src/main/estimate.ts (J2K size only), test/jpeg2000*.test.ts, docs/help/video/jpeg2000-masters.md + 3 images, docs/MAP.md (regenerated), planning/app/checks/j2k-*.mjs.

## Deviations (Codex decision)
- `src/renderer/src/styles.css` and `src/renderer/src/components/RenderDialog.tsx` are not in Owns. The task asks for J2K-scoped classes (#1/#2) and a J2K-scoped fix of the result message (#5); both edits are J2K-only (`.j2k-options …` selectors; `j2kResultLine`-gated branches). No shared `.field`/SegmentedControl style changed.
- `src/shared/jpeg2000.ts` `j2kFrameBytes` now uses the measured 0.58 ratio (was 0.67), which also changes the renderer-side `estimateOutputBytes` for J2K only.
- cp1 and cp2 were committed together (shared files: jpeg2000.ts and the check script).

## Follow-ups (not in this task's scope)
- Notification-centre "Export finished" cards show only the job title ("Montage video") for every format; naming the output there is a general change to `src/shared/notifications.ts`, not J2K-scoped.
- During development one harness run wrote a sequence export to the dev identity's default output folder `C:\Users\nickh\Videos\Montage Maker Dev\Montage_2026-11-11_20-31-15_j2k` (not the stable folder) before the script isolated its output folder (now it sets the setting, restarts and verifies).

## Manager: delete
- `C:\Users\nickh\Videos\Montage Maker Dev\Montage_2026-11-11_20-31-15_j2k` (stray test export, 50 .jp2 frames).
- `planning/app/shots/j2k-result-after-export-1366x768.png` and `planning/app/shots/j2k-result-jobs-1366x768.png` (stale shots from an early script run, committed in a26e6431 because unstaging was refused; not referenced).

## Commits
- 4e490dba cp1+cp2
- a26e6431 cp3
- (this commit) cp4+cp5: help page, RenderDialog rework, MAP, report, review queued
