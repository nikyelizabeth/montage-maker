# UX-combined-one-axis
Agent: Claude
Result: partial

## What / why
Combined read as two editors. Now one ruler stack sits at the top of the timeline (Overview -> SONG SECTIONS -> bar ruler). `Arrangement` (linked mode) portals its sections row and bar ruler into `combined-ruler-slot`, a new element in `TimelineView` between the overview row and the lanes; the ruler is clipped and translated by the shared scroll. Hover on the ruler shows m:ss. No ruler is left mid-way.

Touched: `TimelineView.tsx` (slot, `songLanes` prop), `Arrangement.tsx` (ruler portal, `data-linked`), `CombinedMusicLanes.tsx` (want-height capped at half the window), `App.tsx` (`songLanes`), `styles.css`.

## Checkpoints
1. Done. Ruler stack on top, video ruler and mid-way ruler gone.
2. Done. `planning/app/checks/ux-combined-one-axis.mjs`, on-screen x of time 0 (ruler / music lane / video label edge minus scroll) at 3 zooms: 151/151/151, -8/-8/-8, -207/-207/-207. 4 PASS.
3. Partly. Music headers: name + type sub-line + M/S, dB and per-lane height button hidden. Not done: fixed 200 px width (the label column is user-resizable, kept), the arm (R) button still shows.
4. Partly. The montage "Music (n)" group is hidden when song lanes exist (view only; clips untouched). Not done: V5 video lane names (Titles / B-roll / Main): the model has Panels / Text groups, no such lanes.
5. Done. Preview 274 / 900 px = 30.4% at 1440x900 (was 164).
6. Shot `planning/reports/fidelity/combined.png` recomposed, gate line added.

## Tests
- `npm run typecheck`: ok.
- `npm test`: tests 2868, pass 2867, fail 0.
- `npm run build`: ok.
- Harness: ux-combined-one-axis.mjs 4 PASS; ux-combined-fidelity-shot.mjs 6 PASS.
- Shots: planning/reports/fidelity/combined-one-axis.png, combined-fixture-app.png, combined.png.

## Not done
- V5 video lane names; 200 px header width; hide arm button; video group is short at 900 px height (it scrolls).
- Per the rules I did not queue a follow-up file (the task said finish all in this session; I ran out of verified scope, not context). Needs a task for these.
