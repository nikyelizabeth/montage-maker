# AU-montage-UI — Auto Montage dialog in Music Video

Agent: Claude
Result: done (harness paused: no open → run → timeline → undo screenshots; judged from code, tests and typecheck; see Not done)

## What
- `src/renderer/src/components/musicVideo/AutoMontageHost.tsx` (new), mounted next to `MusicVideoAssists` in the Music Video studio (`App.tsx`).
- Command `combined.autoMontage` "Auto Montage…" (category Tools, `studio:combined`, `project-writable`), registered once in `src/shared/commands.ts`, bound through `useMvCommands`, organised as `secondary` in `commandOrganisation.ts`. Held from automation (`HELD_ID` in `automation/commandMeta.ts`); not in `exposed-commands.json`.
- Flow: choose a length (15 s .. 2 min, or the song's length) → "Make montage" plans from the Library's video/pictures with the pure core (`planAutoMontage`, beats from the Music Video tempo map; even cuts without a song) → list of cuts, each with its reasons, Keep / Leave out per shot, Shuffle (new seed) → "Add to timeline" applies the core's ordinary `scene.add` / `clip.add` batches through `applyProjectOps` under one `group`, so Ctrl+Z undoes all of it as one step.
- States: Library unavailable, no footage, only protected items (all refused, message), plan error (ErrorNotice), planning (button disabled), result note.
- Protected / encrypted / domain Library items are passed as `protectedAssets` and never used; the plan is memory-only until Add to timeline.
- Styles in `musicVideoAssists.css` (tokens only; no styles.css change). Shared components only (Button, Dialog, Select, Badge, ErrorNotice).
- Registry housekeeping: shortcut fixture row, `docs/spec/2026-11-03-ui-command-map.md` entry, `docs/MAP.md` regenerated, UI inventory regenerated (no diff needed beyond the fixture).

## Checks (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts test/automationControl.test.ts test/uiSecurity.test.ts test/autoMontage.test.ts`: tests 59, pass 59, fail 0.
- `test/commands.test.ts` + `test/studioNav.test.ts` together: tests 42, pass 41, fail 1 (command map doc missing `combined.autoMontage`); fixed the doc, re-ran `commands.test.ts`: tests 29, pass 29. studioNav had no failure.
- Full `npm test` / build not run (CSS in a feature file only, no tokens/styles.css touched).
- Harness paused (planning/NO-APP-HARNESS). No screenshots.

## Acceptance
| Item | Status |
| --- | --- |
| Discoverable from Music Video | Ctrl K and Tools command only; no bar button yet |
| Protected/decoy refuse honestly | yes (message), unit-checked in core; UI path unrun |
| One undo per applied plan | by shared `group` coalesce (same mechanism as guided montage); not harness-proven |
| Themes/scales/taskbar-safe | token CSS only; not screenshotted |
| Harness open → run → timeline → undo | NOT DONE (paused) |

## Not done / decisions
- Source in-point (`EdlEntry.sourceStart`) is still advisory: `clip.add` cannot set it (core limitation).
- Montage state (keep/exclude/seed) is session-only, not persisted in the project (no format change without a gate).
- Footage = all Library video/pictures (no per-dialog drop zone); decision: safest, reuses the Library.
- No bar button in the assists bar (that file is crowded; Ctrl K + Tools first). Follow-up if the UIREVIEW wants one.
- Old NF1 timeline UI / K7 leftovers: not touched.
- Existing queue-hold file `2200b20-UIREVIEW-AU-montage-UI-waiting.md` is the review; manager to move it.
