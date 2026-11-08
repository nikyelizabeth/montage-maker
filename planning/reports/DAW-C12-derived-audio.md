Task: DAW-C12-derived-audio · Result: partial

Changes:
- `src/shared/music/derivedAudio.ts` (new, pure): `planDerived` (selection rules, span, the render section: reverse and consolidate render neutral track, bounce renders through the track's gain/pan/polarity/inserts, master neutral), `derivedCommands` (ONE `batch` = one undo step; reverse replaces the clip and swaps its fades, consolidate replaces the chosen clips with one, bounce adds a NEW track and keeps the originals), `reverseWav`. Reverse is limited to 5 minutes per clip (held in memory).
- `src/main/derivedAudio.ts` (new): `deriveAudio` runs the plan through `AudioRenderJobs` (DAW-B8, 32-bit float, no dither) and writes a new WAV source with content hash. `plainDest` for unprotected profiles; `encryptedDest` (MMENC2 via `encryptedSink`, key asked for at open time, refused when locked) for protected ones. Reverse holds the render in memory and opens the destination only after the render finished, so no plaintext and no partial file reach the disk (C9 rule).
- `test/derivedAudio.test.ts` (new, 5 tests).

Commits:
- `bd9e20f` 1.6.6 DAW: DAW-C12-derived-audio (partial) ...

Checks:
- `npm run typecheck`: pass.
- `test/derivedAudio.test.ts`: 5 pass, 0 fail (fake render service).
- `npm run test:native`: 39 pass, 0 fail.
- Full `npm test` / `npm run build`: not run (partial task).

Agent findings: none consulted.

Deviations / open questions:
- NOT DONE: IPC handler that builds `prepare` from `k.s.sync(plan.renderSection, refs)`, picks `plainDest`/`encryptedDest`, and returns the batch; Music Studio buttons with undo. Nothing calls `deriveAudio` yet.
- NOT DONE against the real native engine (fake service in tests); `audioRenderNative.test.ts` is not in `test:native` and was not run.
- Open: whether the playback pump reads `.mmenc` music sources for protected profiles (ref form unconfirmed).
- Bounce = new track, originals kept. Consolidate leaves track gain/pan/inserts to apply afterwards.
- HANDOFF/CHECKLIST not updated. Pre-existing uncommitted `styles.css` and `.vscode/` left alone.

In-app checks: none (no UI yet).

Manual checks needed: none yet.
