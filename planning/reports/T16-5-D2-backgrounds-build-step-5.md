# Report

Task: T16-5-D2-backgrounds-build-step-5 · Result: done

Plan task 5 = B5, background sound + Backgrounds mixer strip (plan §2.2, §6). It is not the last task (B6–B11 remain), so no QA review and no CHECKLIST tick.

## Changes
- `src/shared/montage/audio.ts`: `backgroundEvents` (called by `audioEvents`, so preview, export, loudness and estimate all use the same list). It produces channel `background`, only for scenes whose background the export draws (`bgCoversScene`) and whose deciding rule has `sound`. It uses video items with sound from `layerMedia`. Source time matches the picture: looping at the file's length, and silence after the file ends for trim and freeze. Item transitions fade like clip joins, scene transitions like panel sound, plus the end fade. A video that continues across a cut is one event. Also new: exported `backgroundSoundOn`, the Backgrounds solo in `anySolo` (counted only while the strip is shown), and `isLegacyMix` returning false when background sound is on.
- `src/shared/types.ts`: `AudioMix` gets optional `bgGain`/`bgMute`/`bgSolo`/`bgEq` (output-only, no format change).
- `src/renderer/src/components/MixerPanel.tsx`: a "Background sound" section with a "Backgrounds" strip (level, M, S, EQ, meter, reset). It only shows when some background plays its sound.
- `src/renderer/src/preview/audio.ts`: the `background` channel is kept and routed into the overlay group, with its own bus for the strip meter. Audio proxies already come from the event list.
- `src/shared/exportFormats.ts`: `panelProject` (per-panel files) mutes background sound, because the background covers the whole frame.
- `test/bgSound.test.ts` (new, 6 tests).
- `docs/HANDOFF.md`: Completed, Verification log, Next steps (B5 done; "Exact next step" is now B6). `docs/spec/2026-11-01-d2-backgrounds-plan.md`: status line (B1–B5) and B5 notes under "Changes during build".

## Commits
- bdc5dcb Phase D: D2 backgrounds part, plan task 5: background sound and mixer strip

## Checks
- `npm run typecheck`: clean.
- `npm test`: 401/401 pass (395 before, plus 6 new).
- `npm run build`: OK.

## Deviations / open questions
- "Muted by default" is implemented as the rule's `sound` being unset, which means silent. The strip itself starts unmuted; its M is an extra group mute.
- A Backgrounds solo left on is ignored once no background has sound (the strip is hidden then), so it can't silently mute the whole mix.
- Item transitions fade each side within its own item, like clip-join audio, rather than across B2's picture handles. This keeps it consistent with existing clip sound.
- Per-panel files: I muted background sound. Their *picture* still gets `render.effects` (so possibly the background), which I didn't look at. Flagged for B11 in the plan.
- In-app setup: passing a project path to `start.ps1` didn't open it; the app reopened its previous session. I opened the test file through Project → recent after a window reload (`t16-5-reload.js`, `t16-5-open.js`).

## In-app checks
- `t16-5-setup.js`: saved `%TEMP%\mm-c\t16-2\t16-5-bgsound.montage.json` (the B2–B4 project with the video background's sound on). Pass. `planning/app/shots/t16-5-setup.png`
- `t16-5-strip.js`: the mixer shows "Background sound" with the Backgrounds strip and its meter. The preview has one `background` event (0–5 s, looping the 4 s file). M removes it and S keeps it. Pass. `planning/app/shots/t16-5-strip.png`. The project has no music, so "solo silences music" is only covered by unit tests.

## Manual checks needed
- Listen in the preview and in an export: the background video's sound is heard, and keeps playing across a scene cut without restarting.
- The Backgrounds meter moves during playback; the level, EQ and mute are audible.
- With music, S on Backgrounds silences the music and the music's S silences the backgrounds.
