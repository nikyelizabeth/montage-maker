# UX-music-mixer-dock-a
Agent: Claude
Result: done

- Cause: in the docked mixer (flex-wrap) the Master strip wrapped under "Add group/Add return", below the visible area.
- Fix: styles.css `.mixer.docked` block: explicit `order` (view 0, strips 1, master 2, add 3, tools 4); Master `flex: none`, stretched. Touched module: music/Mixer styling only (no TSX change).
- Evidence: `npm run typecheck` clean; `npm run build` ok; harness `ux-music-fidelity-shot.mjs` PASS (mixer open, side-by-side written); planning/reports/fidelity/music-app.png shows Master (fader, meter, dB, Pan law select) at the right of the docked strips at 1440x900.
- Tests: musicMixer, uiReachability, appearance: 29 pass, 0 fail.
- Note: Pan law select is narrow at 52 px (shows a truncated value); it stays a native select, still reachable via testid `mixer-pan-law` and Command Search.
- Not done: moving Pan law into a menu (manager decision allowed it only if it did not fit; it fits as a select).
