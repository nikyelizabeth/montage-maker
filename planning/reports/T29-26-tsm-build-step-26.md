Task: T29-26-tsm-build-step-26 (plan task 26 = E4, project duplicate scan) · Result: done

Changes:
- `src/shared/mediaDuplicates.ts` (new): pure grouping by normalised path, `assetId`, size + hash; reasons ranked; protected and plain entries never linked by content/path.
- `src/main/mediaDuplicates.ts` (new): `scanMediaDuplicates` with injected deps: size pre-filter, one hash at a time, reuses recorded hashes, progress, cancel (returns `[]`), protected items use only the Library's recorded hash.
- `src/main/metaCache.ts`: `MetaEntry.sha256`, `getMetaHash`, `setMetaHash` (existing probe entries only; protected paths never).
- `src/main/library/service.ts`: `libraryHashes(assetIds)` (reads recorded hashes from open indexes only).
- `src/main/index.ts`, `src/preload/index.ts`: IPC `media:findDuplicates`, `media:cancelDuplicates`, `media:dupProgress`; `library.findMediaDuplicates/cancelMediaDuplicates/onMediaDuplicateProgress`.
- `test/media-duplicates.test.ts` (new, 5 tests).
- HANDOFF, CHECKLIST, plan ("Changes during build").

Commits: fb81b26 TSM: plan task 26: project duplicate scan (E4)

Checks: `npm run typecheck` clean. `media-duplicates.test.ts` 5/5 pass. Full `npm test`/build not run (not the last task of the stage; E6 does it).

Agent findings: none consulted.

Deviations / open questions:
- Scan is sequential (one hash at a time) but not wired into the job queue's priority scheme.
- Hash is persisted only if a probe entry already exists for the file; otherwise it is kept for that scan only.
- No UI or merge (E5).

In-app checks: none (no UI in this task).

Manual checks needed: none yet; E6 covers the dialog and merge.
