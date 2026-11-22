# TL-jl-dragb — real-app proof of the J/L edge drag
Agent: Claude
Result: done

## What
Wrote `planning/app/checks/TL-jl-drag.mjs`: opens a two-clip project (clips marked as having sound), switches to Advanced, selects clip 2, finds the J/L handle at the sound's end edge with real CDP mouse input (press, 6 moves, release), then drags +60 px.

## Evidence (hw.ps1 check, verbatim)
```
PASS a fresh clip has no J/L cut {"audioIn":0,"audioOut":0,"duration":3,"start":3}
PASS the bottom band at the sound end edge starts a J/L drag {"x":1339,"y":571.609375}
PASS dragging +60 px grows audioOut; the picture duration is unchanged {"audioIn":0,"audioOut":0.303,"duration":3,"start":3}
PASS the J (start) side is untouched {"audioIn":0,"audioOut":0.303,"duration":3,"start":3}
PASS one undo restores the clip (the whole drag is one step) {"audioIn":0,"audioOut":0,"duration":3,"start":3}
```
`node --import ./test/ts-hooks.mjs --test test/jl.test.ts`: 11 pass, 0 fail. `npm run typecheck`: clean.

## Shots (read both)
`planning/app/shots/ce-jl-drag-mirage-1366x768.png`, `ce-jl-drag-light-1366x768.png`. The selected clip ends at the timeline's right edge, so the +0.3 s sound extent shows only as the pink strip under the clip's right end; handle grips are visible at both ends. Adequate for proof; a zoomed shot would show it better (not done).

## Findings
- Not in Quick view: the wizard Preview step does not edit the timeline; the check switches to Advanced (documented in the script).
- No src/ bug found; src untouched.
- Help: the "Not yet" sentence in `docs/help/video/jl-cuts.md` replaced by a "Drag the sound's edge" section; COVERAGE.md line updated. No new help images copied.

## Deviations
HANDOFF/CHECKLIST not edited: neither mentions J/L drag. Debug screenshot `ce-jl-drag-debug.png` was a scratch file, no longer produced.

Commit: see git log (subject "TL-jl-dragb ... (Claude)").
