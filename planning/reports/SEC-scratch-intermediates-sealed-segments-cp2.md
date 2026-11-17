# SEC-scratch-intermediates-sealed-segments cp2 (final audio mix)
Agent: Claude
Result: partial (cp2 done for lossless audio; lossy audio and cp3 queued as 3706hb)

## What
- `src/main/protectedPaths.ts`: `registerScratchInputs`; `localArgs` resolves a sealed scratch file named as `-i` into an `mmenc:` input with its key pipe. Every launcher that uses `localArgs` (`runFfmpeg`, `runFfmpegSealedSeekable`, `runSealedTo`) therefore reads it sealed. No per-call-site wrapper was needed for the ~10 compose invocations.
- `src/main/scratch.ts`: registers the resolver (`s-<hex>` files in the scratch folder), `sealedAudioExt`, `sealedAudioArgs`, shared `scratchLease`.
- `src/main/mix.ts` (`encodeMix`) and `src/main/renderAudio.ts`: for PCM/FLAC the final mix is a sealed NUT (`scratchFfmpegTransform`), no `audio.*` in work. `render.ts` removes it on every exit path.
- `docs/SECURITY.md`: new bullet, exception for AAC/MP3/Opus.

## Codex decision (measured)
A sealed AAC mix (fragmented MOV or NUT, sequential) copied into the video decodes to 1,351,680 bytes against 1,344,000 for today's `audio.m4a` (1920 extra samples: encoder delay/tail padding live in an edit list a never-seeking container cannot hold; `-use_editlist 1` made no difference). Not provably equal, so lossy codecs keep the plain `audio.*` (their inputs stay sealed), as the task allows. Never changed the user's output format.

## Tests (real output)
- `test/mixSealed.test.ts` + `test/renderAudioSealed.test.ts`: 4/4 pass (sealed hash equals plain; FLAC and PCM muxed from the sealed input into MKV/MOV equal the plain mux; AAC stays in work; no scratch left; lock mid-run leaves nothing).
- scratch/mmencOutput/jpeg2000Export set: 21/21 pass. `npm run typecheck` clean.
- Full `npm test`: tests 5216, pass 5208, fail 0, skipped 8.

## Not done / follow-up
- Lossy final mix and cp3 (segments/composites/lanes): `planning/queue/3706hb-SEC-scratch-intermediates-sealed-audio-segments.md` (updated with options).
- No in-app harness run this session.
