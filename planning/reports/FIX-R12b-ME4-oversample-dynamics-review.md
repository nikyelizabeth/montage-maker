# FIX-R12b-ME4-oversample-dynamics-review — Oversampling tooltips, all-themes evidence, compressor row

Agent: claude-opus
Result: done

## What and why
Fixes the medium findings (1, 2) and the cheap low finding (3) of planning/reports/UIREVIEW-R12b-ME4-oversample-dynamics.md for the
Oversampling 1x / 2x / 4x / 8x choice of the compressor, limiter and saturation editors (Music > Mixer > "Effects on <track>").

1. **Tooltip per factor** (finding 1). `ParamSpec.stepTitles` (optional, same order as `steps`) in src/shared/audioInserts.ts;
   `oversampleParam(def, exactLatency)` fills it; InsertEditor's segmented branch passes it as `TabItem.title`.
   - 1x: "No oversampling: no added latency"
   - Saturation / compressor 2x/4x/8x: "Less aliasing; adds 43 / 50 / 53 samples of latency and about 2x / 4x / 8x the CPU"
     (numbers from `OVERSAMPLE_LATENCY_FRAMES`, which is exactly the latency those two report).
   - Limiter 2x/4x/8x: "Less aliasing; adds latency and about Nx the CPU" — no number, because its extra latency also depends on
     the sample rate and Peak mode (`limiterLatencyFrames`), so a fixed number could be wrong.
   - `OVERSAMPLE_LATENCY_FRAMES` moved above `oversampleParam` (same value, same export) so the table is initialised before
     `INSERT_PARAMS` is built. No stored data or protocol changes; `stepTitles` is display-only.
2. **All-themes + keyboard evidence** (finding 2). planning/app/checks/me4-oversample-dynamics.mjs: 7 themes (Mirage, Studio,
   Hardware, Light, Gray, Pink, High contrast) for compressor + limiter at 1366x768 and 1440x900; per theme it asserts the
   selected pill's colours differ from an unselected one; asserts every pill's `title` names latency; one shot after a real
   keyboard Tab (DevTools `Input.dispatchKeyEvent`) from Dry/wet into the group + Right arrow, asserting `:focus-visible` and a
   visible outline.
3. **Compressor row** (finding 3). InsertEditor renders Dry/wet just before the Oversampling choice (when the effect has one), so
   Dry/wet stays with the knob rows and Oversampling ends the grid on its own row; no shared grid/ui change. Same order now for
   saturation and limiter.
4. **Help**: docs/help/music/effects.md Oversampling bullet already explains the latency and CPU cost; wording unchanged, so no
   md edit and no offline-help regeneration.

## Commits
- 86ac34d7a cp1 tooltips + unit test
- 4dfa2628c cp2+cp3 Dry/wet order, 7-theme / 2-size / focus check, 30 shots
- (this commit) report, log, task status

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx test/audioInserts.test.ts test/stripStereoMode.test.ts`:
  tests 36, pass 36, fail 0 (incl. new "every Oversampling pill names its latency cost in a tooltip (saturation, compressor,
  limiter)", which also asserts Dry/wet then Oversampling end the grid).
- `npm run typecheck`: clean (after cp1 and after cp2+cp3).
- `npm run build`: ok.
- Harness `planning/hw.ps1 check planning/app/checks/me4-oversample-dynamics.mjs 1366x768`: 25 PASS, passAll true.
  Same at 1440x900: 25 PASS, passAll true. Focus result both sizes:
  `{"inGroup":true,"text":"1x","focusVisible":true,"outline":"solid 2px rgb(255, 143, 192)"}`.
- Full `npm test` (once, before this commit): tests 5528, pass 5520, fail 0, cancelled 0, skipped 8.

## Shots (all Read)
planning/app/shots/me4-os-{compressor,limiter}-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png and
me4-os-compressor-focus-{1366x768,1440x900}.png.

| Theme | Label readable | Selected pill distinct | Focus ring | Clipped |
|---|---|---|---|---|
| Mirage | yes | yes (pink fill, dark text) | yes (focus shots are Mirage: 2px pink outline on 1x) | no |
| Studio | yes | yes | — (same component/token as Mirage) | no |
| Hardware | yes | yes | — | no |
| Light | yes | yes (deep pink fill, white text) | — | no |
| Gray | yes | yes | — | no |
| Pink | yes | yes (pink on plum panel) | — | no |
| High contrast | yes | yes (group gets a white border) | — | no |

Tooltip: Electron native `title` tooltips are not normally in page screenshots; the 1440x900 focus shot nevertheless shows
"No oversampling: no added latency" under the focused 1x pill. The check asserts the title of every pill in both editors.

## UI self-review (difference table)
| Finding | Before | After | Status |
|---|---|---|---|
| 1 Oversampling cost cue | Plain 1x/2x/4x/8x, no tooltip | Per-pill tooltip: latency (samples where exact) + CPU factor; same on saturation | fixed |
| 2 All-themes evidence | Mirage + Light at 1366x768 | 7 themes x 2 sizes + keyboard focus shot, contrast asserted per theme | fixed |
| 3 Compressor row at 1366x768 | Dry/wet knob beside the pills, value cut by the scroll edge | Dry/wet sits beside Stereo mode; Oversampling alone on the last row, fully visible | fixed |
| 4 Empty right column | — | unchanged (manager: polish backlog) | out of scope |
| 6 Duplicate `ui-tab-*` ids | — | unchanged (shared ui/, manager: polish backlog) | out of scope |

Observation (not a finding of this task): in the shots Studio and Hardware look almost the same as Mirage inside this dialog
(only slight text-colour differences), so those skins don't change the effect editor much. This is how the skin tokens already
are, not something this change caused.

## Follow-ups
None queued (review-loop cap; findings 4 and 6 remain backlog per the manager decisions).

## Re-promotion note (2026-11-20, Agent: claude-opus)
Task re-promoted after completion. `git merge-base --is-ancestor 4dfa2628c HEAD` exit 0; `stepTitles` present in
src/shared/audioInserts.ts:38/90 and used in InsertEditor.tsx:166. Re-ran
`node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx test/audioInserts.test.ts`: tests 32, pass 32, fail 0
(incl. "every Oversampling pill names its latency cost in a tooltip"); `npm run typecheck` clean. No product change. Result: done.

## Notes
- Owns: src/shared/audioInserts.ts was limited to "labels/tooltips only"; the change there is the tooltip field, its text, and
  moving `OVERSAMPLE_LATENCY_FRAMES` a few lines up (needed so the tooltip can read it). Values and exports are unchanged.
- No automation command ids added.
