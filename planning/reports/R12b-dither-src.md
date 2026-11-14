# R12b-dither-src — export sample-rate conversion + final-stage dither

Agent: claude-opus | Result: done | Release 1.6.12 | Lane A

Journey status: Music Studio "Mix as audio file" journey stage is intact (the default choices send the same render request as before), and it can now also write another sample rate or mono. A real in-app render made a 44.1 kHz mono 16-bit WAV from a 48 kHz project.

## What / why
- **Choice (cp1):** we wrote our own SRC and did not add a library. `src/main/exportResample.ts` is a rational L/M polyphase Kaiser-windowed sinc (64 zero crossings, beta 10, cutoff 0.95 of the lower Nyquist). Its integer phase arithmetic makes the output independent of how the input is split into chunks. Mono fold-down is the channel average. The quantiser copies the audio service's `OfflineRender.h put()` exactly: xorshift32 TPDF, the same seed and the same rounding and clamping. Licence: no third-party code, so no obligation. libsamplerate (BSD-2), soxr (LGPL-2.1) and speexdsp (BSD-3) were considered; any of them would mean a new dependency, and our own code gives identical output on every platform. Rows were added to docs/DEPENDENCIES.md and docs/CODEC-LICENSING.md.
- **Codex decision (architecture):** conversion runs on the control side, not in the native service. The engine still renders at the project rate. When the file needs another rate or mono, the job asks the engine for exact float32 with no dither, then folds down, resamples and quantises, so dither is truly the last step. Renders at the project rate in stereo are unchanged: the engine quantises and dithers as before, bit for bit. Native code is untouched, so no test:native or RT soak was needed. The RT path is unchanged.
- **Request contract:** `RenderRequest.sampleRate?` (44100/48000/88200/96000/176400/192000) and `channels?: 'mono'`. MP3 is refused above 48 kHz. `renderOutput()` gives the file's rate, channel count and frame count (ceil(in*to/from)). The size and free-space checks use the output shape. Real-time bounces refuse conversion.
- **Export controls (cp2):** the Advanced Audio group has **Sample rate** and **Channels** selects. The old "Sample rate: 48 kHz (project)" hint line was removed (help text stays behind "?"). The footer summary reads e.g. "WAV 16-bit 44.1 kHz mono · whole song". Choosing MP3 while a rate above 48 kHz is selected falls back to the project rate. Goal picks reset rate and mono, so the Normal view never shows a converted choice as a goal (it reads as Custom).
- **Help:** docs/help/music/export-wav.md has a new "Sample rate, mono and dither" section and step 4, uses a real screenshot images/export-rate-mono.png, and the stems text was corrected. The UI-FEATURE-INVENTORY hand-maintained section was updated.

Touched modules: src/main (exportResample new, audioRender job, audioPlaybackIpc size check), src/shared (audioRender request contract, exportGoals MixChoices), src/renderer RenderMixDialog, docs/help/music, docs rows, MAP regenerated.
Owns deviation (Codex decision): src/shared/audioRender.ts, src/shared/exportGoals.ts, src/main/audioRender.ts, src/main/audioPlaybackIpc.ts and RenderMixDialog.tsx sit outside the literal Owns globs. They ARE the "SR/bit-depth path" and the "export controls" named in the checkpoints, and only those symbols were edited. The UIREVIEW file was written to planning/queue even though Must-not-touch lists planning/queue: the owner's UI reviewer rule (medium UI task => UIREVIEW) is more specific. If the manager disagrees, move it to queue-hold.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/srcExport.test.ts`: tests 10, pass 10, fail 0. Fixture tolerances: 1 kHz tone error > 90 dB below signal for 6 rate pairs; passband within 0.05 dB up to 18 kHz; alias < -90 dB (96->48 @30 kHz, 48->44.1 @25 kHz, 192->44.1 @40 kHz); identical output for chunk sizes 1/64/4097/8192; quantiser equals the native formula at 16/24 bit with and without TPDF; -100 dBFS tone survives 16-bit only with dither; converter SHA-256 stable across chunking.
- srcRenderJob + audioRender + audioRenderInstruments + audioEncode + realtimeBounce: 32/32 pass. This includes the **WAV bit-depth x sample-rate x channels matrix** (16/24/32 x project/44.1/96 x stereo/mono): headers, data length and frame count are correct, and the engine is asked for float with no dither only when converting.
- srcRenderJob + exportMusicRoute + exportGoals: 20/20 pass.
- `npm run typecheck`: clean. `npm run docs:map` regenerated; `npm run lint:boundaries`: warnings only, all pre-existing, none in touched files.
- Full `npm test`: tests 4935, pass 4928, fail 0, skipped 7.
- `npm run build`: ok.

## In-app check
`planning/hw.ps1 check planning/app/checks/r12b-dither-src.mjs`: passAll true on the second run. The first run failed only on my own regex: ffmpeg prints "1 channels", not "mono", and the file was already correct. Probed stream: `pcm_s16le, 44100 Hz, 1 channels, s16`, 4 s; job done; footer "WAV 16-bit 44.1 kHz mono · whole song".
Shots (read): planning/app/shots/r12b-dither-src-mirage-1366x768.png, r12b-dither-src-light-1366x768.png. Both themes are readable, and the new selects match Format and Export as.

Self-check (no board exists for this dialog's Advanced audio group):
| element | expected | app | status |
|---|---|---|---|
| Sample rate select | same Select component as Format | same | ok |
| Channels select | same Select | same | ok |
| "?" popover | kept, help behind it | alone on its row under Channels | ok (UIREVIEW may judge placement) |
| footer summary | names rate + mono | "WAV 16-bit 44.1 kHz mono · whole song" | ok |
| light theme | readable | readable | ok |

## Follow-ups
- planning/queue/3711c1-UIREVIEW-R12b-dither-src.md (independent UI review, medium task).
- Not done / ideas (not required by this task): a dither option at 24-bit in the UI (the request already allows it); a CD goal that writes 44.1 kHz on its own (this would change goal behaviour, so it needs an owner/manager decision); RF64 for >4 GB stays a later release.

## Commits
- c56355b92 cp1 (SRC + dither + request + job + licence rows)
- cp2 commit: see CODEX-LOG line
