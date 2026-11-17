# SEC-scratch-intermediates-j2k-wav-cp2 (Agent: Claude)

Result: done (cp1 in-app check, cp2 sealed music mix tracks, cp3 documented exceptions); follow-up 3706hb for sealing the rest

## What / why
- cp1 in-app check: `planning/app/checks/sec-sealed-j2k-intermediate.mjs` (protected Library folder, protected clip from a convert job, J2K master export, poller over `staging/` and `scratch/`). Output: 8/8 passed. A sealed `s-*.mov` scratch file was seen (MMENC2 header), `j2k-intermediate.mov` never appeared. Plain files seen: only `staging/jobs/job-*/cache/*.mp4` and `render-*/lane_0_0.mp4` (cp3 scope). Note: the app runs `out/`, so the check needs a fresh `npm run build` (an older build showed the plain intermediate: 6/7).
- cp2: the legacy music mix of a protected export no longer writes `track_<i>.wav` / `audio.txt`. `src/main/renderAudio.ts` (moved out of render.ts so it can be tested; `sec`/`listLine` moved with it): per-track PCM into sealed NUT (`scratchFfmpegWrite`), tracks joined once into one sealed NUT with the new `scratchFfmpegTransform` (`src/main/scratch.ts`; sealed inputs via `inputLeases` in `runFfmpegSealedSeekable`, `src/main/mmencOutput.ts`), loop by `-stream_loop` on one `mmenc:` input via `scratchFfmpegRead`. Gate: `hooks.privateDir || readsProtectedContent(project0)` and `mmencWriteUsable(FFMPEG)` (else the old plain path). Final mix stays a plain file in the private work folder (SECURITY.md says so).
- cp3: documented exception. SECURITY.md lists the three `privateJobDir` callers (jobs.ts runRender, estimate.ts sample, extract.ts keepFile) and what stays plain in them; sealing is queued as 3706hb.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/renderAudioSealed.test.ts`: 2 pass, 0 fail (sealed mix md5 equals plain mix for a 3-entry loop and for a single track with a range; no `track_*`/`audio.txt` in work; scratch folder empty after; destroyScratch 150 ms into a 900 s mix rejects and leaves nothing).
- `scratchFfmpeg + mmencOutput + scratch + jpeg2000Export`: 23 pass, 0 fail.
- `npm run typecheck`: clean. `npm run lint:boundaries`: only pre-existing WARNs. `npm run docs:map` regenerated.
- Full `npm test`: tests 5214, pass 5206, fail 0, skipped 8.

## Commits
ae7a2b336 (cp1 check), ffb79361c (cp2), plus the cp3/report commit.

## Deferred risks / notes
- Not re-run in-app with music: the in-app check has no music track; cp2 is covered by the real-FFmpeg test.
- `renderAudio` sealed path uses one `-i` per audio entry in the join step (key pipe per entry); a project with a very large number of music entries would hit the fd/arg limits (unusual for the legacy mix).
- Untracked `test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts` were present on entry and are not mine; not committed.
- Manager: delete: none.

## Follow-ups
planning/queue/3706hb-SEC-scratch-intermediates-sealed-segments.md (mix.ts group files, final audio mix as sealed compose input, segments/composites/lanes).
