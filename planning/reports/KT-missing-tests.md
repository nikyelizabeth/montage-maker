Task: KT-missing-tests · Result: done

Changes:
- `src/shared/montage/migrate.ts`: `KNOWN_FEATURES` = notes, markers, keyframes, speed (was empty). New `deriveRequires` / `withRequires` (the features a project really uses). New `normalizeSpeeds` (clamps clip speed to 0.25..4, drops junk or a value that rounds to 1), called from `normalizeProject`.
- `src/main/index.ts` (`writeProjectTo`): every save now stamps `requires` via `withRequires`. Before this, nothing wrote `requires`, so a 1.6.2 build would have re-saved a 1.6.3 file and silently dropped notes/markers/keyframes/speed (gap 4 was real). A project using none of the four gets no stamp and stays editable by older builds.
- `src/renderer/src/components/MarkersPanel.tsx`: confirm before saving the marker list as CSV/TXT when the project is protected (gap 7). Notes already confirmed, in `NotesPanel.tsx`, so nothing changed there.
- `test/sceneFixture.ts`: `scenePlans` takes an optional `decorate` callback.
- `test/release163Gaps.test.ts` (new): golden parity (gap 1), protected-on-disk (gap 3), feature stamp (gap 4).
- `test/kfSpike.test.ts` (was an empty untracked stub, now committed with real content): `visualAt` against `kfExpr`, and `remapTime` against the export frame mapping (gap 2).
- `test/tmpDebugSpeed.test.ts` (was an empty tracked stub): speed clamp in migrate (gap 5).

Commits: a3741c1 Tests: close 1.6.3 QA gaps (golden parity, preview/export, protected files, feature stamp, speed clamp)

Checks: `npm run typecheck` clean. Full `npm test`: 1766 tests, 1765 pass, 0 fail, 1 skipped (the skip was already there). `npm run build` OK.

Agent findings: none consulted.

Deviations / open questions:
- Gap 6: the shell refused `git rm` and `rm` (unattended mode), so I completed the two stubs with real tests instead of deleting them. Their names (`kfSpike`, `tmpDebugSpeed`) now fit the content loosely; rename them later if you like.
- Gap 3: `storage.ts` imports electron, so tests can't call the real `writeSession` or `backupProjectFile`. The test uses the same `sealProject` serialisations and `writeAtomic` to a temp folder, and a raw file copy for the backup (that is what `backupProjectFile` does with a protected envelope). It checks that none of the notes, marker name, clip id, `kf`, `speed` or feature names appear in the file, the autosave or the backup, and that the envelope opens back to the exact project.
- Gap 2, `remapTime`: the test skips exact half-frame ties, where the export's rounding can go either way.
- Gap 4: the stamp lives inside the sealed payload for protected projects, so the envelope shows nothing. A 1.6.2 build refuses to save only if its `newerFileReason` handles `requires`, as its code comment says. I did not run a 1.6.2 build; the test models it as "knows none of the four".
- Existing 1.6.3 files saved before this change have no stamp until they are saved again.

In-app checks: none (the only UI change is a `window.confirm`, which the unattended harness can't drive).

Manual checks needed: open a protected project, open Markers and press Save list (CSV or TXT). A confirm should appear, and Cancel should write nothing.
