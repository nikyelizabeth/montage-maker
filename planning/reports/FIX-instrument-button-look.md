# FIX-instrument-button-look
Agent: Claude
Result: done

## What
`TrackInstrumentButton` (Arrange track header + inspector) now uses the shared Button `secondary` kind (bordered, not ghost) with a track-icon glyph (🎹 keys / 🥁 drums from `TRACK_ICONS`), the instrument name, and a ▾ caret. Hover border = `--accent`, `:focus-visible` outline = `--accent`; tooltip starts "Choose instrument / sampler". Only existing tokens; no theme/token edits. Max width 6.5rem so the header height and track name are unchanged (long names ellipsize: "Drum..." at 1366; full name in tooltip/aria-label).

Files: `src/renderer/src/components/music/TrackInstrumentButton.tsx`, `trackInstrument.css`.

## Checks (real output)
- `npm run typecheck`: clean.
- `test/trackInstrumentButtonDom.test.tsx`: 2 pass, 0 fail.
- Required UI set (qaUi, shortcutSnapshot, automation*, uiSecurity*, trackInstrumentButtonDom): 115 tests, 115 pass, 0 fail.
- `npm run build` then harness `instrument-button-shots.mjs`: all PASS at 1920x1080 and 1366x768 (buttons 85x24, in view, popover open/close ok).

## Self-review (shots read)
Shots: planning/app/shots/instrument-button-headers-{mirage,light}-{1920x1080,1366x768}.png (and popover shots re-taken).
| element | before | after |
|---|---|---|
| Keys / Drum Rack on header | plain grey text | bordered chip, icon + name + caret |
| header height / track name | ok | unchanged, name not truncated |
| 1366 | - | name ellipsizes ("Drum..."), still a clear button |
First attempt (uncapped width, 125px) wrapped the Drums row volume; fixed with the max-width cap and re-shot. Mirage 1366 and Light 1920 read in full after the final build; Light 1366 / Mirage 1920 use the same CSS and passed the in-view checks but were not re-read individually.

## Not done
Other themes (Studio, Hardware, Gray, Pink, High contrast) not shot (task scope Mirage + Light); the chip uses only the shared Button border/tokens.
