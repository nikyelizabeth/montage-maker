Task: DAW-B9c-mixer · Result: partial

Changes:
- src/renderer/src/components/music/Mixer.tsx (new): docked mixer. One strip per audio track (Fader, PanKnob, mute, solo, dB readout) and a master strip (Fader + peak-hold meter). Faders and pan are held locally while dragged and committed as ONE `setTrack` / `setMaster` command on pointer-up or key-up, so Undo is one step per gesture. Reuses Strip.tsx primitives.
- MusicWorkspace.tsx: renders `<Mixer>` below the Arrangement; removed the "Mixer arrives in a coming update" sentence.
- src/shared/music/model.ts: new `setMaster` op (range-checked, label "Change master"). There was no way to change the master gain before.
- styles.css: `.mixer` / `.mx-*` rules (theme tokens only).
- test/musicModel.test.ts: setMaster test.

Commits: dadc9f5 DAW 1.6.5: DAW-B9c-mixer ...

Checks: typecheck clean. test/musicModel.test.ts 15/15. Full `npm test`: 1996 pass, 0 fail (the first run failed the CSS token-coverage test on `#444` fallbacks I had added; fixed). `npm run build` OK.

Deviations / open questions:
- Per-track meters are NOT shown. The engine's `audio:meters` message carries only `outputPeak` and `inputPeak`, so a track meter would be invented. The master strip has the real meter with 1.5 s peak hold. Per-track metering needs an engine/protocol change (suggest 1.6.6).
- Docked only, per the 19:30 planner decision: no new registry kinds, pop-outs or IPC.
- Stereo only; no layout-aware strips yet (1.6.6).
- HANDOFF/CHECKLIST not updated (TASK.md did not ask).
- Clip indicator, inserts and sends are not shown (no fakes).

In-app checks: none run (not done in this unattended run). Build passes.

Manual checks needed: open the Music workspace with the musicStudio override. Drag a track fader and a pan slider, then Undo: it should revert in one step. Toggle mute and solo. Play audio and watch the master meter and its peak hold. Check the layout at 1280x720 (the mixer scrolls horizontally with many tracks).
