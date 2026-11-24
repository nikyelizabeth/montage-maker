# REVIEW-project-notes

Agent: Claude
Result: done

## Scope
Project-notes commits: NOTES-contract, panel, lyrics-follow, track-v2, timeline, all-view, suite-docs, help, the FIX-* rounds and the UIREVIEW reports. Reviewed from code, tests and the existing UIREVIEW reports. Harness paused, so no new app screenshots.

## Security (first)
| Check | Result |
|---|---|
| Note text in logs or errors | None. A grep for console/log calls in `notes*`, `lyrics*` source files found no matches. Store refusals are covered by tests ("refusals never carry note text"). |
| Note text in automation / command descriptors | None. All 9 `notes.*` commands are held, take no arguments, and have no shortcut. Tests assert "no note text in descriptors". `docs/automation/exposed-commands.json` has no notes entries. |
| Main process | `src/main` has no `trackNotes` / `timelineNotes` use, so there is no IPC path for note text. |
| Sealed / protected | Notes documents in a protected project are marked protected (test "protected project: new notes documents are marked protected"). Notes live in the project body, so they are sealed with it. |
| Input hygiene | `sanitiseNoteText` drops control characters and caps at 2000 characters. Lists are capped (200 per track, 1000 per section). Ids are cleaned and deduplicated. |
| Forward compatibility | A project that stores v2 notes is stamped `requires: ['project-notes']`. Old projects load unchanged. |
| Decoy | Not separately exercised. Notes are ordinary project data, and I found no path that bypasses the decoy/sealed project route. Not tested here. |

## Data safety
- The legacy `MusicTrack.note` is never deleted or migrated. It is shown display-only via `legacyNoteAsTrackNote` and its row type/status are disabled. Tests cover this.
- There is no destructive migration.

## UI
- UIREVIEW rounds: panel (FAIL medium, fixed, then -b), lyrics-follow (FAIL medium, fixed, then -b), timeline (FAIL 3 medium, fixed, then -b), track-v2 PASS, all-view PASS, suite-docs PASS (-b).
- The UIREVIEW cap (one review plus one fix round) was respected.
- Remaining items are low only and were recorded by those reviews.

## Tests (actual output)
- `npm run typecheck`: exit 0, no errors.
- `node --import ./test/ts-hooks.mjs --test test/projectNotesContract.test.ts test/notesPanel.test.tsx test/notesTrackV2.test.tsx test/notesLyricsFollow.test.tsx test/notesTimeline.test.tsx test/notesAllView.test.tsx test/documentsWritingMode.test.tsx`: tests 50, pass 50, fail 0, skipped 0.
- I did not run the full suite or the UI gate in this review. The commits report them green. QA-project-notes runs them.

## Findings
Critical/high: 0. Medium: 0. Low: none new. Decoy path is untested here (QA to confirm).

## Decision
No FIX-REVIEW file needed. I removed `FIX-REVIEW-project-notes-ml` from the Depends of `planning/queue/2170z2-QA-project-notes.md`, as the manager rule says.

Follow-ups: QA-project-notes should include a decoy-profile check.
