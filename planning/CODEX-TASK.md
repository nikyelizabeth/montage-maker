## STATE (updated 2026-11-09 by claude-opus)
Last commit: 84b84d8a 1.6.9 FIX-UIREVIEW-DAW-D17 Mix-as dialog fixes
Output: 84b84d8a
Done: 1, 2, 3, 4, 5, 6, 7
Next action: none; task done. 3459c takes the D17d shots, 3459c1 re-reviews.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-DAW-D17-export-dialog
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: UIREVIEW-DAW-D17-export-dialog
Owns: src/renderer/src/components/music/RenderMixDialog.tsx, src/shared/commands.ts (music.exportWav label/description only), src/renderer/src/components/music/MusicToolbarEstimate.tsx (labels only), src/renderer/src/styles.css (dialog rules only), docs/help/music/export-wav.md, test/commands.test.ts, planning/reports/
Must-not-touch: native audio callback code, src/main/, src/shared/audioRender.ts, stable data, any qa:ui baseline

## Goal
Fix the medium findings of planning/reports/UIREVIEW-DAW-D17-export-dialog.md in the Mix-as dialog (RenderMixDialog). Read that report first. Board: planning/designs/concept/ExportV2.png (Presets > Audio, Stems tab intent).

## Platform fit
Reuses: shared `Dialog`, `Button` and the shared select/field/checkbox components from `src/renderer/src/ui` (docs/design-system/). Registers: nothing new; renames the existing `music.exportWav` command text. Specialised: none. Tests: test/commands.test.ts, qaUi raw-control count. New shared pattern: no.

## Checkpoints
1. Field order: `Files` (rename label to "Export as") first, then Format (+ MP3 quality), then What to render + Tail, then Title tag, then the checkboxes. Done when: typecheck clean and the order in the JSX matches.
2. Help text out of the way (owner rule 2026-11-08 02:29): remove the two top paragraphs and the sample-rate sentence from the form; put them behind a small "?" popover (same pattern as the piano roll "?") and keep them in docs/help/music/export-wav.md. Sample rate may stay as a short read-only line ("Sample rate: 48 kHz (project)"). Done when: no `<p className="muted">` explanation paragraph remains in the form.
3. Shared controls: replace the raw `<select>`/`<input>` with the shared library components (add the missing one to the library first if needed). Done when: the qaUi raw-control test passes for RenderMixDialog.tsx (was "6 raw controls, allowed 4"); quote its output.
4. Stem count: when Export as is a stems mode, show "N files" (tracks or groups that will be rendered, + 1 if "Also save the full mix") next to the selector, from the existing pure stem plan in src/shared (read-only import). Title-tag hint: one short label suffix saying stems get "<title> â€“ <track>" only if that is what main writes (check `stemSection`/render naming; otherwise say what it does). Done when: typecheck clean; a cheap unit test if the count is new pure logic.
5. Discoverability: `music.exportWav` label "Mix as audio fileâ€¦" (WAV, AIFF, FLAC, MP3 or stems in the description so Ctrl K finds "mp3", "flac", "stems"); the estimate chip text "Open Mix as audio file". Keep the command id. Done when: test/commands.test.ts passes (update a snapshot only for this label) and help page names match.
6. Keyboard: after Export as changes, the primary button's new text is announced (aria-live polite on a visually hidden line or on the button container). Done when: code present; typecheck clean.
7. Self-check: the D17d harness (queued 3459c) takes the shots after this task; do NOT build a harness here. Write planning/reports/FIX-UIREVIEW-DAW-D17-export-dialog.md with a table finding | fixed/not + reason; commit (git add -f for reports).

Tests: `npm run typecheck`, `node --import ./test/ts-hooks.mjs --test test/commands.test.ts`, the qaUi raw-control test file; full `npm test` + `npm run build` before the last commit.

A new review `planning/queue/3459c1-UIREVIEW-DAW-D17d-export-dialog.md` already follows this task (after 3459c takes the shots); do not create another.

## Manager decisions (from the review)
- Keep the honest primary-button wording "Choose file and renderâ€¦" / "Choose folder and renderâ€¦" (a save dialog follows), not the board's "Export now".
- The unified full-page Export screen is out of scope (MISSING, not queued by the review).
- MP3 default stays 192 kbps (no change to export defaults without the owner).
- Low findings (#6-#9 of the review) are optional.
