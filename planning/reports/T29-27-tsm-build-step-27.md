Task: T29-27-tsm-build-step-27 (plan E5) · Result: done

Changes:
- `src/shared/montage/mediaMerge.ts` (new): `mergeRefusal`, `mergeMedia`, `defaultKeep`, `usedMediaIds`; media-id holder audit in the header.
- `src/shared/oplayer/defs.ts`: op `media.mergeDuplicates` (`keep`, `remove[]`, risk `review`).
- `src/renderer/src/store/mediaMerge.ts` (new): `mergeDuplicatesNow` (editor via ops layer, pop-out via `store.edit`), one undo step.
- `src/renderer/src/components/MediaDuplicatesDialog.tsx` (new): scan with progress/cancel, groups labelled "Same file listed twice" / "Same Library item" / "Identical content", keep radio, per-group Merge, "Remove exact duplicates".
- `src/renderer/src/components/MediaLibrary.tsx`: "Remove duplicates…" button, dialog host, result note.
- `test/media-merge.test.ts` (new, 6 tests); HANDOFF, CHECKLIST, plan ("Changes during build").

Commits: 0f861a3 TSM: plan task 27: remove duplicates dialog and media merge (E5)

Checks: `npm run typecheck` clean. `media-merge.test.ts` 6/6, `oplayer.test.ts` 9/9. Full `npm test`/build not run (not a stage-end task; E6 does it).

Agent findings: none consulted.

Deviations / open questions:
- Op takes one group; the dialog batches groups into one undo step.
- Protected items merge only with protected ones; plain/protected mixes are refused. A same-keyring check is not possible from the project alone.
- An unedited arrangement regenerates from the shorter list, as for any media change.
- `panels` union: a shared (empty) item stays shared.

In-app checks: none (the dialog is not verified in the app; left for E6).

Manual checks needed: open Media tab -> Remove duplicates…, with a project containing the same file twice and a copy; check the groups, keep default, Merge, "Remove exact duplicates", Undo, and that the timeline is unchanged.
