# ADR: time-stretch / pitch shift backend and render path (DAW-E9)

Date: 2026-11-12. Status: accepted (inside the existing architecture; owner decision 2026-11-06 §3 followed).

## Decision
1. **Replaceable backend.** `StretchBackend` (`src/shared/music/stretchDsp.ts`) is the one interface: `create(input) -> StretchJob` with stepwise work. Backends register by id; project data stores only ratio, semitones, quality and warp markers, never a backend id. Default `mirage` = own code (WSOLA for Draft/Normal, phase vocoder with identity phase locking for High). Slots: `signalsmith` (MIT, candidate), `rubberband` (GPL/commercial, never bundled without a bought licence).
2. **Non-destructive, offline-rendered.** A stretched clip plays a DERIVED music source rendered once from the original audio range (same path as Reverse, DAW-C12): the original file is never opened for writing; the clip records the original range and the settings, so changing settings re-renders from the original (never stretch-of-stretch) and undo restores the earlier clip exactly. The derived source carries a stretch key (hash of original source + range + settings); a source with the same key is reused (cache), any parameter change gives a new key and a new render.
3. **One configuration for playback and export.** The real-time engine and the offline export both play the same rendered file, so they agree sample for sample; the audio thread never runs the stretcher. Difference: none (documented in docs/spec/time-stretch-comparison.md).
4. **Protected profiles.** The original range is rendered into memory, stretched in memory and written once through the DAW-C9 `encryptedDest` (MMENC2, registered before the file exists). No plaintext temp media. Input capped (`MAX_STRETCH_INPUT_SECONDS`) because the work is in memory.
5. **No event-loop stall.** The main process runs the job in steps and yields between them.

## Rejected
- Live (unrendered) stretching in the native engine: needs RT-safe DSP in C++ and a second implementation for export; deferred until a backend is measured in native code.
- SoundTouch (LGPL): dynamic-linking packaging cost with no measured quality gain over MIT/own options.
- Rubber Band (GPL): not shippable without a commercial licence.
