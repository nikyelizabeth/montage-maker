# FIX-R14-fit-to-length-ui-review

Agent: claude-opus
Result: done
Release: 1.6.16 · Lane A · fixes `planning/reports/UIREVIEW-R14-fit-to-length-ui.md` (review-loop cap: no second UIREVIEW; manager signs off from these shots).

## Journey status
Music Studio clip → Fit to length → Find → pick → keep part (mouse or keyboard) → Play/Stop → Apply (one undo) and Video → Ctrl K "Fit music to video…" → Find → Cancel: both pass in the real app in all 7 themes + mirage 150 % (harness 24/24 each). No journey stage regressed.

## Touched modules
- `src/renderer/src/store/fitToLength.ts`: new `fitVariationDetail(plan)` (wording only; the plan and the planner rules are unchanged, PATENT E).
- `src/renderer/src/components/music/FitToLengthDialog.tsx` + `.css`: card detail, keyboard bar strip, target row, nudge buttons, card grid.
- `test/fitToLengthDialog.test.tsx`: 2 new tests.
- `planning/app/checks/claude-fit-to-length.mjs`: new states.
- `docs/help/music/fit-to-length.md` + 2 images; `src/shared/offlineHelpPages.generated.ts` (regenerated, 2 lines, this page only); `docs/MAP.md` (regenerated, 1 line).

## Findings
| # | finding | result | how |
|---|---|---|---|
| M1 | card length disagreed with the target | fixed | Exact "0:40 · Ends exactly"; fade "0:32 · Fades out (song 0:40)"; silence "0:24 · 8.0 s silence". `fitVariationDetail` in the store. |
| M2 | kept-part strip unlabelled and pointer-only | fixed | Ruler above the strip: bar number + time every 4 bars ("5 · 0:10"). Each join's range from `seam.out` to `seam.in` (source time) is hatched "Left out" (a loop's range is striped "Played twice"). The strip is a `listbox` (multi-select) of bar cells with roving focus: Left/Right/Home/End move, Shift extends, Enter/Space keep or un-keep, Delete removes, Esc drops the extension. Each cell's aria-label: "Bar 17, 0:34 to 0:36, kept". Pointer drag stays; click on a kept bar removes it. No clip edge-drag, no sliders. |
| M3 | busy, error, disabled-entry, kept, nudge-edge and Play→Stop states not shot | fixed | Harness shoots all of them (list below). |
| L1 | segmented control ~9 px above the field | fixed | SegmentedControl `showLabel` ("Target" caption above the pills, same size as "Target length"); every cell in the row has a label line (an empty one for Find / "Video length"), row aligned to the top. At 150 % the first fix (bottom alignment) still left the labels 16 px apart; the top-aligned version shows them on one line at 100 % and 150 %. |
| L2 | duplicate "Target 0:40" next to Play | fixed | Removed. A note appears only when the field no longer matches the listed variations ("These variations are for 0:40. Press Find again for the new length."). |
| L3 | ghost "◀ beat" / "beat ▶" looked like text | fixed | Secondary Buttons (bordered) in every theme; the disabled one is visibly dimmed (nudge-edge shot). |
| L4 | video path selects "8 s silence" first | not changed (manager decision) | Planner order; PATENT E forbids UI scoring. M1's wording now says "0:24 · 8.0 s silence" against "0:32 · Fades out (song 0:40)", so the choice is clear. |
| L5 | cards left the right quarter empty | fixed | Grid `auto-fit` instead of `auto-fill`: 3 cards share the full row. |
| L6 | clip menu holds only "Fit to length…" | out of scope (manager decision) | — |

Codex decision: the keyboard cells are local to the dialog (manager decision allowed this); no new library control.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/fitToLengthDialog.test.tsx test/fitToLengthApply.test.ts`: `tests 11 · pass 11 · fail 0`. New: "card wording states the result at the target (exact, fade with song length, silence)" and "dialog: the bar strip is keyboard-usable (move, Shift-extend, Enter keeps, Delete removes) and shows bar labels + join ranges" (keyboard only: adds bars 3-5, Find again sends that pin, Delete removes it, Space keeps/un-keeps one bar).
- `npm run typecheck`: clean.
- Full `npm test`: `tests 6115 · pass 6105 · fail 0 · skipped 10`.
- `npm run build`: built (main, preload, renderer).
- `npm run docs:map:check` was stale → `npm run docs:map` (1 line).

## In-app checks
`planning/hw.ps1 check planning/app/checks/claude-fit-to-length.mjs <theme> [dpr]`: **24/24** in mirage, studio, hardware, light, gray, pink, hc at 1366x768 and mirage 150 %. Results: `planning/app/shots/fit-to-length-results-<tag>.json`.
Info: the plan nudged to the edge (join 0:39.5 → 0:47.5) applies fine; the harness undoes it and then applies the planner's own first variation.

Shots I Read (`planning/app/shots/`):
- `fit-to-length-kept-{mirage,light,hc,pink,mirage-150}-1366x768.png`: kept part bars 17-20, hatched join range, ruler, legend, focus ring on the cursor bar.
- `fit-to-length-video-{mirage,gray,mirage-150}-1366x768.png`: cards "0:24 · 8.0 s silence", "0:32 · Fades out (song 0:40)", "0:32 · Fades out (song 0:48)".
- `fit-to-length-{studio,hardware}-1366x768.png`: labels on one row, cards fill the row, bordered nudges.
- `fit-to-length-busy-mirage-1366x768.png`: "Analysing the song…", Find with its spinner, Apply disabled.
- `fit-to-length-error-hc-1366x768.png`: "7:00:00", field error "Type a length like 2:05 (0.5 s to 6 h).", Find disabled.
- `fit-to-length-disabled-light-1366x768.png`: the clip menu entry is disabled for a song that is not in the Library, with the tooltip "Fit to length needs a clip whose sound comes from your Library. Import the song into the Library first."
- `fit-to-length-nudge-edge-hc-1366x768.png`: "beat ▶" disabled at the edge.
- `fit-to-length-playing-mirage-150-1366x768.png`: Play → **Stop** (pressed) while the transport runs.
All states were shot in mirage, light, hc and mirage 150 % (and in the other 4 themes).

Help: `docs/help/music/fit-to-length.md` (card wording, ruler/legend, keyboard use, Stop, stale-target note) with `images/fit-to-length.png` (re-copied) and the new `images/fit-to-length-kept.png`; offline help regenerated.

## Not done / follow-ups
- Disabled-entry shot covers the Music Studio case (song not in the Library). The Quick montage "several songs" refusal shares the same tooltip mechanism and is covered by the store test; not shot.
- L4/L6 per manager decisions. No follow-up task needed.
