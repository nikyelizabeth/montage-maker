# NOTES-contract

Agent: claude
Result: done

## What
Additive, optional project-notes data contract (pure TypeScript, no UI/network/AI). Dependency R-release-mixer-v3 met (release 1.8.7 published, `planning/release-result.md`).

- `src/shared/music/projectNotes.ts` (new): `TrackNote`, `TimelineNote`, `LyricsMeta` types; `cleanTrackNotes`, `cleanTimelineNotes`, `sanitiseNoteText`, `openNoteCount`, `legacyNoteAsTrackNote` (display-only), `musicUsesProjectNotes`, `PROJECT_NOTES_FEATURE = 'project-notes'`.
- `src/shared/music/model.ts`: `MusicTrack.trackNotes?`, `MusicSection.timelineNotes?`; `readMusic` cleans them (unusable entries dropped, empty lists removed; text never reported).
- `src/shared/montage/migrate.ts`: `project-notes` added to `KNOWN_FEATURES`; `deriveRequires` stamps it when any v2 note exists, so older builds open but refuse to save over the file.
- `docs/MAP.md` regenerated. `test/projectNotesContract.test.ts` (10 tests).

## Decisions
- **Field name `trackNotes`, not `notes` (deviation from the concept sketch).** Reserved midi/instrument/drum tracks already keep opaque `notes` data (`test/musicModel.test.ts` "reserved track types ... preserved" failed when I first used `notes`). Safest option: new name, existing data untouched, no false `requires` stamp. UI slices must use `trackNotes`.
- Legacy `MusicTrack.note` untouched (still sanitised to 500 chars as before); never deleted. UI slices show it via `legacyNoteAsTrackNote` when `trackNotes` is absent. A real migration needs its own approved task.
- `timelineNotes` is on the music section (samples). Video timeline notes and `LyricsMeta` attachment to documents are type-only here; the NOTES-timeline / NOTES-lyrics slices add their storage when they build.
- No exposed-commands change, no note text in errors/logs.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/projectNotesContract.test.ts test/musicModel.test.ts test/migrateSpeedClamp.test.ts test/mixerV3.test.ts`: tests 28, pass 28, fail 0.
- `npm run typecheck`: clean.
- `npm run docs:map`: regenerated (check was stale before).
- Full `npm test` not run (small additive pure-TS change; no CSS). Harness paused.

## Follow-ups
None required. Later slices (NOTES-panel, NOTES-track-v2, ...) are proposed in `planning/designs/concept/ProjectNotes-NOTES.md`; they are lane A UI work and not queued by this task.
