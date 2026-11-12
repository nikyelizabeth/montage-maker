# DAW-D17d report (Agent: Claude)

Result: done

## Journey status
Music Studio > File > Export > Mix as audio file: stems (one file per track) and a single mix both work in WAV, AIFF, FLAC and MP3 in the real app; no journey regressed.

## What was done
| # | Checkpoint | Evidence |
|---|---|---|
| 1 | Native null test | `test/native/audioStemsNative.test.ts` (added to `npm run test:native`): two audio tracks + one aux return fed by two sends (post and pre fader), 24-bit, no dither. `stems null test: max |sum(stems) - mix| = 1 LSB (24-bit), mix peak 4691284`. Native suite 70/70 pass. |
| 2 | Protected scan | Same file: a stems batch through `AudioRenderJobs.addBatch` + `encryptedSink`. Only `Mix - 01 Low.wav.mmenc` and `Mix - 02 High.wav.mmenc` (+ their `.part` while writing) ever appeared; both start `MMENC2`, contain no `RIFF`, decrypt with the domain key to exactly the plain stem; a different key throws. |
| 3 | Harness | `planning/app/checks/daw-d17d-stems.mjs` run through `hw.ps1 check`: `passAll: true`, 12/12 (see below). |

Decision (cp1): solo keeps buses and aux returns audible because `sectionToGraph` resolves solo itself (only audio tracks follow solo; buses/returns follow mute). The null test confirms it, so `stemSection` is unchanged.

Harness (real app, isolated data; two MIDI instrument tracks Lead/Bass): per format one real stem export to `MM_TEST_STEMS_DIR` and one real mix export, probed with the bundled ffmpeg.
- wav: 2 stems `Mix - 01 Lead.wav`, `Mix - 02 Bass.wav`, 4 s, 2 ch; mix 4 s.
- aiff: 4 s, 2 ch, title tag `D17d check` on stems and mix.
- flac: 3.93 s measured by decoding, stereo, title tag present.
- mp3: 4.03 s, stereo, title tag present.
- Dialog: Export as = Stems, count `2 files`, help is behind the "?" popover (not in the form), Format select shows each of wav24, aiff24, flac24, mp324.
- Shots (Read): `planning/app/shots/daw-d17d-stems-{mirage,light}-{1366x768,1440x900}.png`. Help image: `docs/help/music/images/export-stems-dialog.png`, embedded in `docs/help/music/export-wav.md`.

## Bugs found and fixed
- RenderMixDialog: the MP3 Format option had value `mp3_24` but the select value is `mp324`, so choosing MP3 left the control showing the wrong entry. Option value is now `mp324`; the harness checks every format shows.
- `test/audioEncode.test.ts` "stem batch" failed (`['a.wav']` left): `cancelBatch` removes finished stems with a fire-and-forget `rm`, so `idle()` can return first. The test now waits for the delete to settle. Production behaviour (eventual delete) is unchanged.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/audioEncode.test.ts test/audioStems.test.ts test/audioRender.test.ts`: 19/19.
- `npm run test:native` (with the new file): new tests 2/2; earlier native run 70/70.
- `npm test`: tests 3073, pass 3072, fail 0, skipped 1.
- `npm run build`: OK.

## Notes and follow-ups
- FLAC files written by the app report `Duration: N/A` in the header (streamed encode): players decode fine (3.93 s measured vs 4.00 s for WAV; the 0.07 s difference is the last decoded frame as ffmpeg reports it, not verified further). Not in this task's scope; candidate for a small follow-up (patch STREAMINFO total samples).
- WAV has no title tag (WAV writer adds no metadata chunks by design); the check does not require one.
- No UI layout change (only an option value), so no `3459c1-UIREVIEW-DAW-D17d` file was queued; the visual re-review 3459c1 already covers the dialog.
- Manager: delete: none.
