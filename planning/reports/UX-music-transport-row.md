# UX-music-transport-row
Agent: claude
Result: partial

Changed: src/renderer/src/components/music/TransportBar.tsx, src/renderer/src/styles.css.
- Transport buttons now shared IconButton (start, stop, pink play, red record, loop toggle); loop in/out and fold-to-scale moved into a "More" Popover (testids kept).
- Added START/END/LENGTH block from the real loop range; 22 px master meter line below the row.
- MISSING (no backing feature, hidden): edit-mode chips Grid/Slip/Shuffle, Smart tool, key readout, spectrum mini meter, LUFS/TP readouts.
Tests: `npm run typecheck` ok; test/uiReachability.test.ts 4 pass 0 fail. `npm run qa:ui` was started and stopped (exceeds session time).
Not done: harness shot at 1440x900 and recomposed fidelity/music.png, FIDELITY-GATE tick, full npm test, build. Task stays Status: ready.
