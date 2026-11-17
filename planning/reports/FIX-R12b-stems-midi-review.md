# FIX-R12b-stems-midi-review — Music "Mix as audio file", "Also save as" review fixes

Agent: claude-opus
Result: done

Journey status: Music → Mix as audio file (Normal + Advanced, several formats at once) — no regression; the Normal goal journey now works again after extras were ticked in Advanced.

## What / why
Fixes from planning/reports/UIREVIEW-R12b-stems-midi.md.

- **H1** `audioRecipeChoices` (src/shared/exportGoals.ts) now returns `also: []`: a goal pick (and **Reset to recommended**, which goes through the same `apply`) gives exactly that goal's recipe, so Normal leaves "Custom settings" and no hidden extra files are rendered. `recognizeAudioGoal` still returns null while extras exist (manager decision).
- **L1** `mixSummary` (and the unused-in-UI `audioSummary` goal helper, same file) say `kbps`, matching the MP3 quality control and Activity ("Mix as MP3 192 kbps").
- **M1** Disabled "Also save as" boxes: box at opacity 0.4 + label in `--muted`, `cursor: not-allowed` (render-mix-also rules in styles.css; the shared `.ui-check` has no disabled style, but changing it would restyle every disabled checkbox app-wide and touch baselines, so it is scoped to `render-mix-*` per the task's Owns). High contrast: box keeps full opacity with a dashed `--text` outline, label stays `--text` (no colour-only signal, text contrast unchanged).
- **M2** Disabled boxes get a `title`: at the cap "Up to 3 extra formats. Untick one to choose another."; MP3 above 48 kHz "MP3 is written at 48 kHz or lower." (label suffix kept). No inline text added.

Touched modules: shared export goals (src/shared/exportGoals.ts), Music render dialog (RenderMixDialog.tsx, render-mix-* CSS), help (docs/help/music/export-wav.md + export-also-save-as.png, offline help regenerated), harness planning/app/checks/r12b-stems-midi.mjs.

## Commits
- a0292c56f cp1: H1 + L1 + unit tests
- d093abf9e cp2: M1 + M2 + harness criteria + re-shot images
- (this commit) cp3: help page, offline help, report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/exportMusicRoute.test.ts test/stemVariants.test.ts test/exportGoals.test.ts`: tests 24, pass 24, fail 0. New cases: "a goal pick (and Reset) clears "Also save as" extras, so the pick is recognised instead of staying Custom"; "MP3 quality reads in kbps everywhere". (The first run failed on my own wrong expectation `quality: 'balanced'`; the master's recommended quality is `best`, the assertion now uses the recipe's own quality.)
- `npm run typecheck`: clean.
- Full `npm test`: tests 5412, pass 5404, fail 0, cancelled 0, skipped 8.
- `npm run build`: ok (before cp2 harness and again before this commit).

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-stems-midi.mjs` → `passAll: true`. New criteria all true: `goalLeavesCustom` (normalBefore.custom true → normalAfterGoal.custom false, summary "MP3 320 kbps · whole song", selected export-goal-audio), `capTitles` (4 disabled boxes, all with the cap title), `capDimmed` (disabled opacity 0.4, label rgb(156,162,178) vs enabled rgb(230,232,238), enabled opacity 1), `mp3At96Title` (disabled, title "MP3 is written at 48 kHz or lower."). Footer summary "WAV 24-bit + FLAC 16-bit + MP3 192 kbps · whole song".

Shots (planning/app/shots/): r12b-stems-midi-review-cap-{mirage,light,hc}-1366x768.png, r12b-stems-midi-review-normal-after-goal-mirage-1366x768.png, r12b-stems-midi-also-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, review-mp3-96k, review-focus-*.

## Difference table (re-shot vs previous review shots, images read)
| Element | Before (review shots) | After | Status |
|---|---|---|---|
| Disabled extras, Mirage (cap) | identical to enabled boxes, label full white | box dimmed, label muted grey; ticked ones bright | fixed |
| Disabled extras, Light (cap) | only the box border faded, label normal | box faint, label grey | fixed (box faint but clearly unlike the enabled "Add dither" box) |
| Disabled extras, HC (cap) | identical to enabled | dashed outline around each disabled box, label full contrast | fixed |
| Reason at disabled box | no title | title with the cap / MP3 rate reason | fixed |
| Normal after goal pick with extras | "Custom settings" chip stays, no goal selected | Audio only selected, Best, no Custom chip, "MP3 320 kbps · whole song" | fixed |
| Footer MP3 unit | "MP3 192 kb/s" | "MP3 192 kbps" (same as control + Activity) | fixed |
| also-hc / also-mirage (no box disabled) | — | unchanged apart from the kbps footer | unchanged |

Self-review (review-loop cap, no second UIREVIEW): no blocking/major defect remains. Minor note: in Light the dimmed disabled box is quite faint; the label colour change carries the state as well. Not queued (minor polish).

## Deviations
- L1 also applied to `audioSummary` in exportGoals.ts (same unit, not shown in the Music dialog) for one wording.
- `src/shared/offlineHelpPages.generated.ts` regenerated (`npm run help:offline:gen`) so the in-app help shows the updated page; the regeneration also picks up other pages that were already out of date on develop.
- Help image docs/help/music/images/export-also-save-as.png refreshed from r12b-stems-midi-also-mirage-1366x768.png (footer now says kbps).

## Follow-ups
None.
