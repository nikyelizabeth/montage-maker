# UX-combined-shell-transport
Agent: Claude
Result: done

## What
Combined Studio studio bar now carries the transport. `Header.tsx` renders an empty `studio-bar-transport` slot (`data-testid="studio-transport-slot"`) only when the studio is `combined`. `PreviewPlayer.tsx` finds the slot and portals its `TransportBar` and the TIMECODE and BAR | BEAT | TICK counters into it; without a slot (Video Studio, pop-outs) everything stays inline as before. `styles.css`: docked counters in Share Tech Mono blocks, pink round play button.

## Not done (no backing feature, hidden rather than faked)
- Record, loop, TEMPO · KEY counter, Share preview: the video preview has none of them.
- Aspect chips 16:9 / 9:16 / 1:1 in the preview row: no such control exists in the preview; not invented.
- Scrubber, quality, zoom, capture stay in the preview row (no feature removed).

## Checks
- typecheck: clean.
- npm test: tests 2865, pass 2864, fail 0.
- build: ok.
- Harness `ux-combined-fidelity-shot.mjs`: 3 PASS. Shot planning/reports/fidelity/combined-fixture-app.png; side-by-side planning/reports/fidelity/combined.png.
