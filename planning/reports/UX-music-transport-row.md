# UX-music-transport-row
Agent: claude
Result: done (transport region only; arrangement and mixer are separate tasks)

## What
Music transport row rebuilt with shared IconButtons: to-start, stop, pink round play, red record, loop toggle, Mirage counter (bars|beats, time), START/END/LENGTH, BPM, More popover (loop in/out, fold to scale). Commit 999fc5a3 plus the follow-up commit with the CSS token fix and gate/STATE.

## Fix this session
`npm test` first showed 1 failure: appearance "token coverage" (hard-coded `#e5484d` and `#fff` fallbacks in `.transport-keys` rules). Replaced with `var(--danger)` and `var(--accent-fg)` (`--on-accent` does not exist).

## Evidence
- Harness `ux-music-fidelity-shot.mjs` at 1440x900: PASS mixer open, PASS side-by-side. First run used a stale build (old row); after `npm run build` the new row shows. Shot: planning/reports/fidelity/music.png.
- typecheck: clean.
- Full `npm test` final: tests 2864, pass 2863, fail 0 (1 skipped).
- `npm run build`: ok. qa:ui not run.

## Missing vs board (recorded in FIDELITY-GATE)
Key in BPM block, level-history bars, edit tools row (Grid/Slip/Shuffle/Smart tool), loudness readout, transport is below the status line rather than beside it, thin output meter. Manager sign-off pending.
