# UX-combined-mixer-and-footer
Agent: Claude
Result: done

## What
Combined bottom region per CombinedV5: the mixer drawer (56 px cards) now lists Song mix (music master), each song audio/bus track, Video audio and Master, using the same commands as the Music mixer (`musicCommand` setMaster/setTrack) and the Video drawer (`editMix`). The summary bar keeps the real Master/Limiter/Loudness text and carries Height S/M/L, More and Zoom -/+ on the right (Arrangement portals them into `combined-bar-slot`; the ruler corner no longer holds them).
Touched: MixerDrawer.tsx, AdvancedView.tsx, music/Arrangement.tsx, styles.css, planning/app/checks/ux-combined-fidelity-shot.mjs.

## Evidence
- typecheck ok; npm test: 2868 tests, 2867 pass, 0 fail, 1 skipped (first run failed the raw-controls allowlist, fixed by using shared Button); build ok.
- Harness ux-combined-fidelity-shot.mjs: 6 PASS incl. "combined mixer drawer: song strips + bar controls" (strips Song mix, Drum Bus, Kick, Snare, Bass, Guitar, Vox, Video audio, Voiceover, Music, Effects, Master).
- Shot: planning/reports/fidelity/combined.png (board left, app right).

## Not done (MISSING, no backing feature, hidden)
- "Snap: Bar", "Suggested cuts", "Coverage" in the bar.
- Meters on song strips (engine reports only output peak).
- Drawer stays closed until opened (remembered per profile); board shows it open.
- Strip cards clip their meter row at 56 px for tracks with a mute button.

Deviations: none. Follow-ups: none.
