# FIX-UIREVIEW-DAW-D17-export-dialog: Mix-as dialog fixes
Agent: claude-opus
Result: done

## Journey status
Music export journey (arrange, then Mix as audio file / stems) is unchanged in behaviour. Only the dialog layout, its controls and the command wording changed. The render request built by the dialog is byte-for-byte the same shape (same `validateRenderRequest` path, same fields).

## What / why
This fixes the medium findings of planning/reports/UIREVIEW-DAW-D17-export-dialog.md in `src/renderer/src/components/music/RenderMixDialog.tsx`.
Touched modules: renderer music components (RenderMixDialog, MusicToolbarEstimate labels), shared command registry (`music.exportWav` label/description only), styles.css (new `.render-mix-*` dialog rules), help page, command-map doc row, frozen UI inventory fixture (label only).

| # | Finding (review) | Fixed? | How / reason |
|---|---|---|---|
| 2 / order | Stems choice buried 5th | fixed | "Export as" (was "Files") is now the first field, then Format (+ MP3 quality), What to render + Tail, Title tag, then the checkboxes |
| 3 | Explanation paragraphs in the form | fixed | Both top paragraphs and the sample-rate sentence moved behind a "?" button (shared `Popover`, in the Dialog `details` slot) and into docs/help/music/export-wav.md. The form keeps only the short line "Sample rate: 48 kHz (project)". No `<p className="muted">` is left in the form |
| 4 | 6 raw controls, allowed 4 (qaUi red) | fixed | All selects/inputs/checkboxes are the shared `Select`, `TextField`, `Checkbox`. qaUi controls test now passes (output below); 0 raw controls in this file |
| 5 | No stem count | fixed | "N files" (or "Nothing audible") next to Export as for stem modes, from the existing pure `planStems` (read-only import from src/shared/audioRender.ts, same call as main: base "Mix", mode, includeMaster). No new pure logic, so no new unit test |
| 9 | Title tag with stems unclear | fixed | Checked main (`src/main/audioPlaybackIpc.ts` stems branch): `plainRequest` (with `title`) is passed unchanged to every stem, so every stem gets the same title. The label in stems mode reads "Title tag (optional, same for every stem)"; the help page says so |
| usability 1 | Three names for one command; Ctrl K misses mp3/flac/stems | fixed | `music.exportWav` label "Mix as audio file…", description names WAV, AIFF, FLAC, MP3 and stems; estimate chip "Open Mix as audio file"; help page title and steps use the same name. Command id unchanged |
| usability (low) | Button text change not announced | fixed | `sr-only` `aria-live="polite"` line announces "Render button: Choose file/folder and render" when Export as changes |
| 6 | "Export now" wording | not changed | Manager decision: keep honest "Choose file/folder and render…" |
| 7 | MP3 default 192 | not changed | Manager decision: no export-default change without the owner |
| 8 | Sample rate not in option | kept as short read-only line | acceptable per review |
| 1 | Unified Export page | MISSING | out of scope (manager decision) |

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/ui/qaUi.test.ts test/uiReachability.test.ts test/studioNav.test.ts test/menu.test.ts`: first run 47/48, the one failure was `inventory: every entry is reachable from Ctrl K by its label` (`actual: [ 'music.exportWav' ]`) because the frozen fixture still held the old label. Updated only that label in test/fixtures/ui-feature-inventory.json (label + menu path); re-run of uiReachability + commands: `tests 25, pass 25, fail 0`.
- qaUi raw controls: `✔ controls: the scan counts raw controls outside ui/ and the committed allowlist is not exceeded (60.8689ms)` (was "RenderMixDialog.tsx: 6 raw controls, allowed 4").
- Full `npm test`: `tests 3073, pass 3072, fail 0, skipped 1` (the earlier pre-existing RenderMixDialog controls failure is gone).
- `npm run build`: OK (main, preload, renderer built).

## In-app checks
None here by task text: the D17d harness (planning/queue/3459c) takes the shots after this task, and 3459c1 does the visual re-review.

## Deviations
- Edited test/fixtures/ui-feature-inventory.json and docs/spec/2026-11-03-ui-command-map.md (one label each) — outside the Owns list, but required by the label rename (task checkpoint 5: "update a snapshot only for this label"; command map must name the menu text).
- The "?" uses the shared `Popover` (keyboard reachable, Escape closes) rather than the piano roll's title-only span, because the shared component is the library pattern and is accessible.
- scripts/qa-ui/control-allowlist.json still allows 4 for RenderMixDialog.tsx (not in Owns); now 0 used. Lowering it is optional for a later cleanup.

## Follow-ups
None new. `planning/queue/3459c-DAW-D17d-...` (shots) and `planning/queue/3459c1-UIREVIEW-DAW-D17d-export-dialog.md` (re-review) already follow.
