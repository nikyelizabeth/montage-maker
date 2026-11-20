# SEC-scratch-intermediates-j2k-wav (Agent: Claude)

Result: partial (cp1 code + tests done; cp1 in-app check, cp2, cp3 queued as 3706h)

## What / why
A JPEG 2000 master of protected content wrote its lossless FFV1 intermediate (`j2k-intermediate.mov`) as a plain file in the private work folder. It is now an MMENC2 sealed scratch file.
- `src/main/scratch.ts`: `scratchReadable` (loopback reader over `ProtectedStreamRegistry(openScratch)`, revoked first in `destroyScratch`), `scratchRouting` (routes the one intermediate to `scratchFfmpegWrite`, drops `faststart`, long filter graphs via a script file, reads via `scratchReadable`).
- `src/main/render.ts`: `scratchJ2k = j2k && (hooks.privateDir || readsProtectedContent(project0))`; `part` is a scratch path, `ff`/`readFile` use the scratch route, `finishJ2kMaster` reads through `readable`, `scratchRemove(part)` in the final `finally`.
- `src/main/mmencOutput.ts`: `runFfmpegSealedSeekable` now resolves protected inputs with `localArgs` (key fds 3.., output key fd last, whitelist adds http/tcp only for loopback streams). Found while reviewing: without this a sealed run would have lost protected overlay inputs.
- `docs/SECURITY.md` and `docs/MAP.md` updated.

## Review
senior-engineer consulted once before implementing (verdict: proceed with changes). Accepted: gate on privateDir/readsProtectedContent; keep the intermediate as fragmented MOV; scratchRemove on every exit path; non-protected j2k keeps the plain intermediate. Deferred risks: loopback token appears in the FFmpeg command line (an `mmenc:` input is stronger: cp3); `stats.workBytes` under-reports the sealed intermediate (cosmetic); an interrupted job cannot resume its intermediate after a lock; final audio mix still plain in the private work folder (cp2). Reviewer blocker "final master is plaintext": the master goes where the user chose (unchanged policy, j2k is excluded from `sealing`; protected destinations use restricted staging then seal on add).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/scratch.test.ts test/scratchFfmpeg.test.ts test/mmencOutput.test.ts test/jpeg2000Export.test.ts` -> tests 23, pass 23, fail 0.
- New: scratchFfmpeg "scratchRouting" (sealed on disk, no `.part`, loopback frames equal to the plain source, destroy mid-read rejects); jpeg2000Export "real: protected content" (master from sealed intermediate frame-exact equal to master from plain intermediate; work folder empty; scratch folder holds only the sealed `.mov`).
- `test/privateRender.test.ts test/segmentContainer.test.ts test/sealedWiring.test.ts` -> 18 pass.
- `npm run typecheck` clean. `npm run docs:map` regenerated; `lint:boundaries` shows only pre-existing warnings.
- Not run: full `npm test`/build (not the last commit of the task); in-app protected J2K export (needs hw.ps1 + build; queued).

## Commits
ce0acdc4f (cp1), 898e99e09 (cp1b mmencOutput inputs).

## Not done / follow-ups
Queue file planning/queue/3706h-SEC-scratch-intermediates-j2k-wav-cp2.md: in-app check, per-track WAV (concat needs one `-i` per entry or one sealed NUT + `-stream_loop`), segments/composites.

## Stale re-promotion closed (2026-11-20, Agent: Claude)
Re-promoted although all checkpoints already shipped on develop: cp1 JPEG 2000 sealed (ce0acdc4f, 898e99e09, ae7a2b336), cp2 per-track WAV sealed (ffb79361c), cp3 segments/composites (53d1cdd51, 8f95a13d7, 55b10f4ce; exceptions in docs/SECURITY.md). Remaining privateJobDir users: estimate, extract, jobs, library/access, privateRender. Re-run: renderAudioSealed + jpeg2000Export + laneSealed 15/15 pass, 0 fail. No code changed. Result: done

## Dirty on entry (not mine, not committed)
test/j2kProbe.scratch.test.ts (empty stub), test/tmpMeasureFrameDrift.test.ts (untracked), many planning/ files.
Manager: delete test/j2kProbe.scratch.test.ts (empty probe stub), test/tmpMeasureFrameDrift.test.ts if unused.
