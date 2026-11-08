# Task

Status: blocked
Model: sonnet
Id: DAW-B7-audio-tracks-playback

## Goal
Audio tracks that really play: import audio files (WAV, MP3, FLAC, AIFF, M4A/AAC as FFmpeg can decode) as clips on tracks, decode and stream them to the native service, and play them through the graph with sample-accurate positions, loop range, locate and a transport. Includes the waveform cache for display. Protected media never touches disk in plaintext.

## Scope
- Import: drag from Library/Media/OS or "Add audio..." (command from the music empty state) adds media to the project via the existing import handlers (no duplicate copy of the file; Library items by reference) and places a clip on the selected/new audio track at the playhead.
- Decode path: main decodes with FFmpeg (existing helpers) to float PCM at the project sample rate (high-quality resample, documented) and streams it to the service in bounded chunks over IPC (backpressure, preload window ahead of the playhead, cache limits); the service never opens project media files itself. For unprotected local files an optimized path (service reads a cached temp PCM in an app temp folder) is allowed only if the ADR says so and the file is cleaned up; for protected/encrypted media only the in-memory stream is allowed.
- Waveform peak cache: computed in a worker (not the renderer main thread, not the audio thread), stored per media id and sample rate in the existing cache folder, encrypted or kept in memory for protected media (follow how thumbs/proxies are handled for protected libraries); invalidated when the source changes.
- Transport commands over IPC: play, pause, stop, locate (sample), loop on/off + range, playback state events at <= 60 Hz coalesced for the UI playhead; the UI playhead is a display of the service position, never the master clock.
- Clip rendering uses SH3 `waveform canvas` with virtualization (`visibleClips`); fades and clip gain applied in the service from model fields (fade shapes: linear and equal-power).
- Missing/moved source: clip shown as missing, silent, no crash; relink uses the existing relink flow.
- Sample-rate/bit-depth mismatch handled by resampling at decode time; mono files are centred; >2 channels are downmixed with a documented rule (surround is `planned`).
- Edit ops are limited to those from task 3260 (move, trim, remove, gain, fades if added there). Recording, take lanes, comping, split/slip/stretch are 1.6.6 and `planned`.

## Acceptance criteria (copied from the addendum)
- "Audio recording should continue reliably even when renderer UI is busy, docked windows move, a media import runs, or video preview is intensive." (Playback equivalent here: playback keeps running without dropouts while the renderer is blocked for 5 s and while an FFmpeg import runs; xrun count 0 on the headless run, reported for real hardware.)
- "Protect source material, library encryption, per-profile boundaries, and user data across Music Studio, detached windows, rendering, playback, background processing and plugin bridges." / "No leaked plaintext temp media or credentials."
- "Keep Library and comprehensive Media Player as SHARED project-independent services. Users can audition samples ... drag an audio item into the DAW or montage as appropriate." Library audition continues to use the Player, not the DAW engine.
- "Avoid duplicating assets, encrypting the same media unnecessarily."
- "Use commercially redistributable codecs": confirm the FFmpeg build's codec licences already documented; no new GPL/nonfree codecs are added (record in `docs/THIRD-PARTY-AUDIO.md`).
- Owner principle: switching workspace during playback never loses state or position; imports and jobs run unaffected; the music transport state is held in the service and shown the same in every workspace.
- Journey 1 (second part): import audio, press play, hear it (device) and see the moving playhead and meters.

## Tests
- Pure: chunking/preload planner, resample length math, downmix rules, peak-cache keys (`test/audioStream.test.ts`).
- Integration with the headless service and a generated sine/click fixture: output at sample N equals the fixture value (bit-exact for unity gain, same-rate files); looped region repeats exactly; locate during playback; fades match formula; missing media silent.
- Protected-media test: play a clip from an encrypted project/library with a temp-folder scan before/after asserting no plaintext audio file is created (names and content signature), and that the service process never receives a key or a protected path (inspect the spawned arguments/messages).
- Renderer-busy test: block the renderer (test hook busy-loop) while the headless service plays a fixture; output captured equals expected.

## In-app checks
With the dev override: import a WAV, see the waveform (`planning/app/shots/165-b7-*.png`), play, playhead moves, meters respond, loop works, locate by clicking the ruler. Look at screenshots.

## Security notes
This is the encryption-leakage hotspot: it blocks release if any plaintext protected audio can be found on disk or any key reaches the service. Paths sent over IPC for unprotected media are re-validated in main (existing path guards), never taken from the renderer verbatim.

## Rules (every 1.6.5 task)
Full text in `planning/queue/3210-DAW-B0-engine-adr.md`; read it. In short: addendum + workspace principle as acceptance; no mocks; flag off until 3295; video-only unchanged; reuse existing systems; commit `DAW 1.6.5: DAW-B7 audio tracks import and playback`, update matrix rows; never touch master, tags, stable data; write `planning/REPORT.md`.
