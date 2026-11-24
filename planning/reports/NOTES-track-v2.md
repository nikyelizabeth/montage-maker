# NOTES-track-v2 — Track notes v2: badges + popover, inspector parity

Agent: claude-opus
Result: done
Journey status: Music Studio "take/edit notes while composing without leaving the studio" — track notes can now be added, typed, marked done and deleted from the track header, the mixer strip and the Inspector (one popover, one undo step per edit). No journey stage regressed (full suite green).

## What / why
- **Store** `src/renderer/src/store/trackNotes.ts` (new): `trackNoteRows`, `trackOpenNotes`, `trackNoteTypesSummary`, pure `applyTrackNotes`, and `addTrackNote` / `updateTrackNote` / `removeTrackNote` — each ONE `store.edit` step, scope `music` (undo names "Add track note", "Edit track note", "Mark track note done", "Reopen track note", "Delete track note"). The list is cleaned with the contract's `cleanTrackNotes`; saving stamps `requires: ['project-notes']` through the existing `musicUsesProjectNotes`. View state (badges on/off in localStorage, popover-open requests) never holds note text.
- **Component** `src/renderer/src/components/notes/TrackNotesButton.tsx` + `trackNotes.css` (new): the badge (open count, `aria-label "N open notes on {track}"`, 24 px hit target, accent dot) and the popover (track name, type chip of the first open note, per note: Type select, Status select, text, Delete; `+ Add note`, `Done`). Shared `Button`, `Select`, `TextArea`, `usePopoverPlace` (window/taskbar-safe placement), `useMenuDismiss` (idle off, so typing never auto-closes). Esc closes and returns focus to the badge; Tab is trapped inside the popover; outside click / Done save any typed text first.
- **Access points (one implementation)**: arrangement track header (`Arrangement.tsx`, after the name), mixer strip (`Mixer.tsx`, after the strip name — the meta row is `aria-hidden`, so the button sits beside it), Inspector track section (`MusicInspector.tsx`, "Notes · N open" / "Notes · add a note", always shown so a track with no notes can get one).
- **Commands** (held, Tools, no arguments, no shortcut, no note text): `notes.trackNotes` "Track notes…" (opens the popover of the selected music track on its header — the header shows it even with 0 notes), `notes.toggleBadges` "Track note badges" (header/mixer badges on/off; Inspector entry stays). Bound in `App.tsx`, listed in `menuItems.ts` App-bound ids, shortcut snapshot rows added, `ui:inventory` regenerated, command map doc row added.

## Codex decisions
1. `src/shared/music/model.ts` is outside Owns, so the write mirrors `applyMusicCommand`'s section write in the renderer store (precedent: `replaceTempoMap` in `musicEdits.ts`) instead of a new `MusicCommand` op. The contract cleaner and the save stamp are reused unchanged.
2. Legacy `MusicTrack.note`: display-only, never migrated or deleted. It is listed as its own row ("Strip note", type Other / status Open, both selects disabled with a truthful tooltip) even when v2 notes exist, so no saved text is ever hidden; its text edits go through the existing `setTrack { note }` command, so the mixer strip menu's Note field and the popover stay one value. It counts in the badge (always open). Deleting it clears `note` via `setTrack` (undoable).
3. Notes are editable on locked tracks (a note does not change audio). Empty text is refused ("A note needs some text. Use Delete to remove it."); a new note stays a local draft until text is typed. Refusal strings never contain note text (tested).
4. Badges are on by default but only drawn when a track has open notes (0 → no badge), so beginner chrome is unchanged; the toggle lives in Command Search (the board's "Badges · on" chip belongs to the Notes panel header, outside this slice).

## Tests (real output)
- `npm run typecheck` → `tsc --noEmit` clean.
- `node --import ./test/ts-hooks.mjs --test test/notesTrackV2.test.tsx` → tests 6, pass 6, fail 0 (pure rows/count/apply; store add/status/text/delete undo steps, legacy kept, no text in refusals; header badge hidden at 0, count + aria label, popover rows, legacy selects disabled, mark done drops count, Esc returns focus; inspector entry + draft + Done; badges toggle + Track notes… request; commands held / not exposed / bound / three access points).
- UI gate (AGENT-PROMPT 8) `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` → 113 dots, 0 failures (after adding the two shortcut-snapshot rows; first run failed only on "command id set changed" for the two new ids).
- Neighbours: notes, notesPanel, notesLyricsFollow, notesTrackV2, projectNotesContract, uiReachability, musicMixer, mixerIdentity, arrangementView, musicInspectorKeys, mixerV3Strip/Sections/Nav/SuiteGaps, mixerStripSections → 112 dots, 0 failures.
- Full suite (`node --test ... "test/*.test.ts" "test/*.test.tsx" "test/ui/*.test.ts"`, same flags as `npm test`, dot reporter): first run 1 failure — `commands.test.ts` "the command map document lists every command id: notes.trackNotes missing from the command map" → fixed by the command-map row; `commands.test.ts` rerun 29/29; full suite rerun exit 0, no failures.
- `npm run build` → ok (main, preload, renderer built). `npm run docs:map` regenerated; `npm run docs:map:check` → "docs/MAP.md is current."

## In-app checks
Harness paused (planning/NO-APP-HARNESS exists): no app screenshots. Behaviour verified by the component tests above (real React render in jsdom).

## Fidelity table (board ProjectNotes-badges.png / ProjectNotes.png vs this build, from code — harness paused)
| Element | Board | App | Status |
|---|---|---|---|
| Header badge | round count dot after track name, hidden for "no notes" | count dot after the name button, hidden at 0 / when badges off | fixed |
| Badge colour | per-track/type colour (orange, blue, purple) | accent fill + accent-fg text in every theme (count first, colour secondary per spec) | deviation: theme-safe single tone; type colour shown on the popover chip |
| Header 2nd line "Audio · Idea + Change" | type summary under the name | header still shows the track type only; `trackNoteTypesSummary` exists | MISSING — header row has no second line at normal height; left for the UIREVIEW / NOTES-timeline header pass |
| Popover title + type chip | "Vox lead" + "Change later" chip | track name + chip of the first open note's type | fixed |
| Type / Status selects | two selects side by side | two labelled selects (labels visually hidden), side by side | fixed |
| Note text box | one textarea | one textarea per note (several notes per track) + Delete per note | fixed (extended for several notes) |
| + Add note / Done | left / right | left / right (primary Done) | fixed |
| Mixer badges | count dot beside strip name | same component beside the strip name | fixed |
| "Click opens the same note popover (inspector too)" | spec note | Inspector "Notes · N open" opens the same popover | fixed |
| "Badges · on" chip | toolbar chip | Command Search `notes.toggleBadges` (toolbar chip is in the Notes panel header slice) | MISSING here — chip belongs to NOTES-timeline (lane/badges chips) |
| NOTES lane, lyrics panel | shown | out of scope (NOTES-timeline, NOTES-lyrics-follow) | n/a |

## Deviations
- Edited `docs/spec/2026-11-03-ui-command-map.md` (one row), `test/fixtures/shortcut-snapshot.json` (two rows), `test/fixtures/ui-feature-inventory.json` + `planning/reports/UI-FEATURE-INVENTORY.md` (regenerated) and `docs/MAP.md` (regenerated): required by the test gates / rules, outside the literal Owns list.
- Pre-existing dirty files in the worktree (styles.css, nodeEdit.ts, test/ui/baselines/*, planning/reports/*, docs/HEALTH.md, …) were not mine and are not committed.

## Follow-ups
- UIREVIEW `2170a04a-UIREVIEW-NOTES-track-v2` is already queued (reviewer: check the header second line and badge tone against the board).
- Help page: covered by queued `2170a08-NOTES-suite-docs` / held `2170b07-NOTES-help`.

## Commits
See Output in planning/CODEX-TASK.md.
