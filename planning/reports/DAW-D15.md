# DAW-D15 Standard MIDI import/export — Agent: claude
Result: partial (codec done and tested; product wiring is DAW-D15b)

## What
New pure module `src/shared/music/smf.ts` (`parseSmf`, `writeSmf`, `SmfError`, `SMF_CAPS`) and `test/smf.test.ts`. Touched modules: `src/shared/music` only (imports caps from `midi.ts`, `timebase.ts`; no change to them). `docs/MAP.md` regenerated.
- Formats 0/1; RMID wrapper accepted. Format 2 and SMPTE division refused with explicit messages.
- Ticks rescaled to 480 PPQ. Tempo map (bpm rounded to 4 decimals), time signatures (converted to bars; mid-bar change snapped to next bar with a warning), track names, CC / pitch bend / program / pressures / SysEx preserved; running status and note-on velocity 0 handled.
- Nothing dropped silently: unsupported meta, multi-packet SysEx, orphan note-offs, unreleased notes, truncated tracks, unknown chunks all produce warnings.
- Hostile input bounded: 16 MB, 256 tracks, MIDI_DATA_CAPS event/note/SysEx caps, 4-byte varlen, tick range.
- Writer: format 1, track 0 = tempo/signature map; tempo ramps written as steps with a warning; same-tick order off, control, on.

## Evidence
- `node --import ./test/ts-hooks.mjs --test test/smf.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: clean.
- Full npm test/build not run (final checkpoint belongs to D15b).

## Not done (D15b, queue 3450b)
Project mapping, file dialogs/jobs/protected-import policy, UI commands, help page, harness screenshot. Encrypted-scan check applies there (no file IO in this module). No UI exposed, so nothing user-visible yet; feature matrix not marked complete.
