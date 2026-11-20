# FIX-R12b-formats-review

Agent: claude-opus | Result: done | Release 1.6.12 | Lane A

Journey status: the Music "Mix as audio file" stage still works end to end. The harness rendered a real FLAC with all eight tags, and ffprobe read every tag back. An invalid Year, Track number or ISRC now shows a red message under that field instead of failing silently.

## What changed and why
Touched module: renderer Music export dialog (`src/renderer/src/components/music/RenderMixDialog.tsx`) plus its scoped CSS in `styles.css`. `src/shared/audioRender.ts` was not changed: it already exports `normalizeRenderTags` and `renderTagProblem`, so the dialog calls those per field and the rules stay exactly as in the shared contract.
1. **High (fixed): inline per-tag errors.** Each tag field passes the shared message to the shared `TextField` `error` prop, which adds `is-error`, `aria-invalid` and `aria-describedby`. The message appears when you leave the field (blur) and when you press Render, and it follows your typing until the value is fixed. When you press Render with an invalid tag, every invalid field shows its message, the first one gets focus and is scrolled to the centre, and no job starts. If the dialog was in Normal view, it switches to Advanced for this dialog only; the saved view preference does not change.
2. **Medium (fixed): the general error line.** The engine/limitation error now uses `ui-tone-error` (`--state-error`) plus a dialog-scoped `.render-mix-error` (weight 600), and it scrolls into view when it appears. `.transport-error` is not changed globally.
3. **Medium (fixed): rows.** Artist + Album share one `.render-mix-row`; Year + Track number + ISRC share another. Year and Track use `flex: 0 1 9rem`, and ISRC takes the rest. Title tag, Genre and Comment stay full width. Tag rows use `align-items: flex-start`, so the labels stay level when one field shows an error. Tab order: Title, Artist, Album, Year, Track, ISRC, Genre, Comment (left to right, top to bottom; the harness asserts it).
4. **Low (fixed):** `inputMode="numeric"` on Year and Track number.
5. **Low (Codex decision: keep as is).** "Title tag (optional)" keeps its label. It is the only field whose label also says "same for every stem" in stems mode, and the help page already says that empty fields are not written. Dropping it would change an existing label for no functional gain. All other fields stay unlabelled, as before.

## Commits
- 106ef7888 cp1: dialog and scoped CSS
- b950ed498 cp2: harness and shots
- cp3 (this commit): help page + images

## Tests (real output)
- `npm run typecheck`: clean (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/exportAudioFormats.test.ts`: tests 5, pass 5, fail 0.
- Harness `planning/hw.ps1 check planning/app/checks/r12b-formats.mjs` (after `npm run build`, build ok): `passAll: true` with typed, labels, themeShots, invalidYear, yearFixed, invalidIsrc, tabOrder, jobDone, flac, tagsInFile. Measured:
  - invalidYear: `error "The year must be four digits."`, errorColor rgb(255, 92, 108), visible true, ariaInvalid "true", inputMode "numeric", focused true, generalError null, jobs 0.
  - invalidIsrc (on blur): `"The ISRC must be 12 characters, like GB-ABC-26-00001."`, visible true, ariaInvalid "true", jobs 0.
  - After the fix: the FLAC tags read back by ffprobe are title, artist "Ana Müller", album, date 2026, track 3, genre, comment, and ISRC "GBABC2600001".
- Full `npm test`: the first run exited 1, but its output was truncated, so the failing test was not visible. A rerun with the dot reporter exited 0. A third run with the spec reporter (to `%TEMP%\mm-fix-r12b-test.txt`) gave **tests 5225, pass 5217, fail 0, cancelled 0, skipped 8**. The R12b-formats run before this one had the same pattern (first run exit 1, rerun green), which points to an intermittent test elsewhere in the suite; see Follow-ups.
- `npm run build`: ok (run before the harness; there were no source changes after it).

## Self-check: before/after (I read all 10 new shots)
| element | before (review) | after | status |
|---|---|---|---|
| Invalid Year on Render | the error was added below Comment, outside the view (errTop 650 > viewBottom 642); nothing visible happened | red border on Year, red "The year must be four digits." under it, the field focused and in view (`r12b-formats-invalid-year-mirage-1366x768.png`, `-hc-`) | fixed |
| Invalid ISRC | same silent failure | red message under ISRC on blur (`r12b-formats-invalid-isrc-mirage-1366x768.png`) | fixed |
| Error style | muted grey hint | `--state-error` red (rgb 255,92,108 in Mirage); HC shows a red border and text on black | fixed |
| aria-invalid / describedby | null | "true", with a note linked by describedby | fixed |
| Short fields full width | all 8 fields 850 px wide; the group filled a whole screen | Artist/Album and Year/Track/ISRC rows; the whole Metadata group plus Range now fits in the 1366x768 view in all 7 themes | fixed |
| inputMode | null | numeric (Year, Track) | fixed |
| "(optional)" consistency | only on Title | unchanged (decision above) | kept |
| Themes (mirage, studio, hardware, light, gray, pink, hc) | readable | readable; field edges visible, white in HC; footer and both buttons pinned | ok |
| Minor | n/a | in the narrow Year field (9rem) the year message wraps onto two lines | minor polish only, not queued (review-loop cap: it reads fine) |

## Help
`docs/help/music/export-wav.md` › Metadata tags: added a bullet on the inline errors (red under the field on leave; on Render the dialog moves to the first wrong field and renders nothing). Refreshed `images/export-metadata.png` from the new Mirage shot and added `images/export-metadata-invalid-year.png` (a real harness shot) via `npm run help:shot`.

## Deviations / notes
- None in scope. `src/shared/audioRender.ts` was not touched (no helper was needed).
- Manager: delete: `planning/app/shots/r12b-formats-invalid-year-scrolled-mirage-1366x768.png` (a reviewer shot that the harness no longer produces; it now shows outdated behaviour).
- Not committed (dirty on entry, runner-managed): planning/CODEX-TASK.md (Status + STATE), CODEX-LOG.md, CODEX-REPORT.md.

## Follow-ups
- None queued for this screen (review-loop cap; the minor wrap is acceptable).
- Intermittent full-suite failure (two tasks in a row: first `npm test` exit 1 with truncated output, rerun green). A future QA run should run with `--test-reporter=spec --test-reporter-destination` so the failing test is captured and recorded in docs/FLAKY.md.

## Re-promoted after completion (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was done (log line 2026-11-15). `git merge-base --is-ancestor 142b9a333 HEAD` exited 0, so all three commits (106ef7888, b950ed498, 142b9a333) are on develop HEAD. `RenderMixDialog.tsx` still has the TextField/inputMode/scroll code. I re-ran `node --import ./test/ts-hooks.mjs --test test/exportAudioFormats.test.ts`: tests 5, pass 5, fail 0. No code change and no new task (review-loop cap). Result: done.
