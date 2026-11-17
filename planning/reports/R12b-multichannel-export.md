# R12b-multichannel-export — multichannel WAV/RF64 export with channel masks + layout metadata

Agent: claude-opus
Result: done
Release: 1.6.12 (lane A)

## What and why
The mix WAV writer could only write classic RIFF (refused past 4 GB, limits register L-20) and had no channel mask (L-31): a
render with more than two channels would have been a plain PCM WAV whose speakers no app could know.

- `src/shared/channelMask.ts` (new, pure):
  - `WAV_SPEAKER_BITS`: role -> WAVEFORMATEXTENSIBLE bit (L R C LFE, Lrs/Rrs = back, Ls/Rs/Lss/Rss = side, Ltf/Rtf/Ltb/Rtb = top).
  - `wavChannelPlan(layout)` / `wavChannelPlanFor(channels, masterFormat?)`: mask + file channel order (ascending bit order) +
    channel names. 5.1 = 0x60F identity order; 7.1 = 0x63F with the back pair before the side pair (render order L R C LFE Lss Rss
    Lrs Rrs -> file L R C LFE Lrs Rrs Lss Rss); 7.1.4 = 0x2D63F; LCR 0x7. Layouts with a role that has no position (Lw/Rw, Lsx/Rsx,
    Ltm/Rtm, Lts/Rts) and discrete layouts: mask 0, own order. A channel count not matching the master format: discrete.
  - `reorderInterleaved`: whole-sample permutation per frame; identity returns the same buffer (stereo path unchanged).
  - `exportWavHeader`: mono/stereo without RF64 need = exactly `wavHeader` (byte-identical, tested). Otherwise
    WAVE_FORMAT_EXTENSIBLE (fmt 40, valid bits, mask, PCM/float sub-format GUID), `fact`, INFO, layout chunk `mmcl`, `data`; RF64
    (`RF64` + `ds64` 64-bit riff/data/sample counts, 32-bit fields 0xFFFFFFFF) only when the data passes the 4 GB margin.
  - Layout chunk `mmcl`: UTF-8 JSON `{schema:"montage-mirage.channel-layout", version:1, layout, mask, channels}`.
    **Object fields reserved (cp2):** the module comment documents `objects` as reserved for object-based audio, never written, no
    authoring UI; `parseLayoutChunk` ignores `objects` and every other unknown key, reads later versions' known fields, refuses
    foreign/malformed chunks.
  - `exportWavSizeProblem` (RF64 cap 1 TiB) / `needsRf64`.
- `src/main/audioRender.ts`: offline WAV renders use `exportWavHeader` + reorder per pulled chunk; `RenderJobParams.masterFormat`
  (layout hint for a wide engine render); the 4 GB check now applies only to AIFF, the FLAC/MP3 encoder stream and real-time
  bounces (offline WAV may go RF64). FLAC/MP3 streams keep the bare classic header.
- `src/main/audioPlaybackIpc.ts`: same container-aware size check before queueing; mix and stem jobs pass `master.format`.
- Help: `docs/help/music/export-wav.md` "Long WAV files and channel layout" (RF64, masks/order, unassigned channels, layout note;
  states honestly that the mix itself is still folded to stereo). Offline help regenerated (`npm run help:offline:gen`, 119 pages).

Decision (recorded): Owns lists `src/main/**/export*`, but the WAV writer lives in `src/main/audioRender.ts` and the size gate in
`src/main/audioPlaybackIpc.ts`; I made the minimal wiring edits there (header call, chunk reorder, size gate, `masterFormat` field)
because a writer that nothing calls would be a mock. `src/shared/audioRender.ts` (`wavHeader`, `wavSizeProblem`) is unchanged, so
recordings, stretch, derived audio and real-time bounces keep classic RIFF.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/multichannelExport.test.ts`: tests 8, pass 8, fail 0. Covers masks/orders per layout,
  mono/stereo byte-identity, reorder, extensible header fields + GUID, RF64 ds64 fields (4 h 7.1 float and stereo), layout chunk
  reserved/unknown keys, **FFmpeg fixtures** (5.1 24-bit, 7.1 16-bit, 7.1.4 float, 7.1 RF64): ffprobe channel count + layout name
  ("5.1(side)", "7.1", "7.1.4") and `pan=mono|c0=<speaker>` finds every speaker's DC value where the render put it; **render jobs**:
  an 8-channel engine reply with `masterFormat '7.1'` is written as 7.1 with every speaker correct; a stereo job's header equals
  `wavHeader` byte for byte.
- Related: `audioRender`, `exportAudioFormats`, `audioEncode`, `derivedAudio`: tests 32, pass 32, fail 0.
- Full `npm test` (once, before the final commit): tests 5584, pass 5576, fail 0, cancelled 0, skipped 8 (exit 0).
- `npm run build`: ok (electron-vite, main/preload/renderer built). No native/ change, so no test:native.

## UI self-review
No UI changed (no dialog control added; the dialog already shows the size refusal). Help page text only; no new screenshots needed.

## Follow-ups (for the manager; this task's Must-not-touch forbids planning/queue*)
1. Native: an offline render of a surround master in the master's channels (engine currently folds to stereo inside each mix call;
   `renderOffline` would need a `wide` flag and the reply's channel count must equal the format's; engine reply cap is 8 channels,
   so 7.1.4 = 12 needs the cap raised). The writer side (`masterFormat` -> mask/order) is ready and tested. Then the export dialog
   gets a "Channels: Surround (5.1/7.1/7.1.4)" choice and the surround help page drops "no 5.1 export file".
2. docs/spec/2026-11-05-limits-register.md L-20 / L-31: update to "RF64 for offline WAV (R12b)" and "mask + mmcl layout chunk".
   (Outside this task's Owns.)
3. FLAC/MP3 above 4 GB uncompressed would need the encoder stream header to go RF64 (FFmpeg reads RF64 on a pipe); left at 4 GB.

## Manager: delete
None.
