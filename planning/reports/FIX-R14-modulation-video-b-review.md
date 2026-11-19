# FIX-R14-modulation-video-b-review
Journey status: Music Video picture modulation unchanged in behaviour (Preview/export parity code untouched); the "Modulate picture" part of each Modulation card is now a visibly separate group, its states are shot in mirage/light/hc at 100/150 %, Ctrl K lands on the picker.
Agent: claude-opus
Result: done

## What / why
Fixes planning/reports/UIREVIEW-R14-modulation-video-b.md (FAIL: 2 medium, low #3–#5). Touched modules: renderer music components (modulatePicture.tsx, modulation.css, modulationPanel.tsx focus target, Mixer.tsx `music.modulatePicture` handler + its dialog mount), harness r14-modulation-video.mjs, help page music-driven-visuals.md, new test/modulationVideoNames.test.ts. No shared/ or preview/export code changed; no new controls (shared Select/Slider/Button/Notice, tokens only).

## Before / after per finding
| # | Finding | Before | After | Evidence |
|---|---|---|---|---|
| 1 (medium) | Picture group boundary | Picture rows sat right under the audio "Modulate" picker; label "Modulate picture" came after the rows, no divider | `.mod-picture` has a top divider (`--border-thin` `--border`) + `--space-3` padding; heading `<h5>` "Modulate picture" first (group `aria-labelledby` it), then rows, then the picker labelled **Add**. Audio rows / "Modulate" picker unchanged | Harness "picture group: divider, heading first, rows, then Add; no paragraph" PASS (4 cards, border 1 px); shots mirage/light/hc 100 % + 150 % read: heading → rows → Add, divider visible in all three |
| 2 (medium) | State evidence | Only the step card shot | 18 state shots per size: `state-{off,follower,empty}-{mirage,light,hc}[-150]`, each scrolled into view; check per shot: inside its card, inside the list viewport, boxed | All 36 state checks PASS (both sizes). Read all 18 at 1366×768: "Switched off." notice boxed under Picture · Blur in its LFO 1 card; audio follower notice (2 lines) boxed under the heading in its card; empty LFO 2 card shows heading + Add "Choose a picture setting…". All readable in mirage, light and hc at 100 % and 150 % |
| 3 (low) | "Layer p1" | `Layer p1 · Size` | Lane ids (`p<n>`, ScenePanel id) use the timeline label (`timelinePanelLabel`: Main / B-roll / "Panel n - Name"); other ids "Layer <n>" 1-based; never the raw id. Row now reads **Main · Size** | test/modulationVideoNames.test.ts 1/1; harness row-name check PASS; shot re-read |
| 4 (low) | Ctrl K lands unfocused | Same dialog as "Modulation…", nothing focused | `music.modulatePicture` opens the dialog with `focus="picture"` (remounted per run): scrolls to + focuses the first picture picker; with no picker (no modulators / followers only) focuses **Type**. "Modulation…" unchanged | Harness "Ctrl K focuses the first picture picker, scrolled into view" PASS (`activeElement` = m-step `mod-picture-add`); "Modulation… still opens without the picture focus" PASS; shot ctrlk-focus-mirage shows the focus ring on Add |
| 5 (low) | Keyboard / Preview evidence | No Tab walk | Real-key (DevTools Input) Tab walk Depth → Response → Remove | PASS at 1366×768 and 1440×900. Optional Preview fade shot pair not taken (parity test covers values) |

Out of scope per manager decisions: review findings 6–8 (150 % outer body scroll, Studio/Hardware dialog skins, "On" label).

## Codex decision / deviations
- Picker label is the visible word **Add** (the shared Select requires a visible label; Fields.tsx is not in Owns), the group is labelled by the heading via `aria-labelledby` — no duplicated text.
- Mixer.tsx: besides the handler, the dialog mount line gets `key`/`focus` and the close handler resets the focus request (one state line added). Needed so a Ctrl K run re-focuses an already-open dialog and a later "Modulation…" opens plainly.
- Harness fixture gains an empty LFO 2 card (`m-empty`) for the empty state; Labs-off/on count checks now expect 4 cards.
- docs/MAP.md regenerated: the committed map counted 3 lane B test files not on develop (tests 1011 → 1008 tracked files here).

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/modulationVideoNames.test.ts`: 1 pass, 0 fail.
- `npm run build`: built (electron-vite, no errors).
- Harness `planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs 1366x768`: 48/48 PASS, passAll. `1440x900`: 48/48 PASS, passAll.
- `test/modulationVideo.test.ts` 11/11, `test/modulationVideoParity.test.ts` 7/7 (incl. real FFmpeg render).
- Full `npm test` (CSS change rule): tests 6082, pass 6072, fail 0, cancelled 0, skipped 10.

## Screenshots
planning/app/shots/r14-modulation-video-{theme}[-150]-{size}.png (14 per size), r14-modulation-video-state-{off,follower,empty}-{mirage,light,hc}[-150]-{size}.png (18 per size), r14-modulation-video-ctrlk-mirage-{size}.png, r14-modulation-video-ctrlk-focus-mirage-{size}.png. Help: docs/help/music-video/images/music-driven-visuals-{mirage,light,ctrlk-mirage,follower-mirage}-1366x768.png.

## Follow-ups
None new. 0200a4bb (single layers drawn) keeps using `pictureLayerName` for its lane rows.

Manager: SIGNOFF from this report (no second UIREVIEW, review-loop cap).
