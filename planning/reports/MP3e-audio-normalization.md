Task: MP3e-audio-normalization · Result: done

Changes: see commit 00c8399 (shared/player.ts normalizeGain + gainText; commands.ts player.normalize on Shift+N; main/playerWindow.ts playerLoudness/cancelLoudness with in-memory cache; IPC player:loudness + player:loudnessCancel; renderer playerNormalize.ts Web Audio chain gain + limiter; MediaPlayer.tsx Norm toggle and readout; command-map doc; test/playerNormalize.test.ts).

Commits: 00c8399 Player 1.6.4: MP3e-audio-normalization optional volume normalization

Checks: typecheck clean; full npm test 1796 tests, 1795 pass, 0 fail; build OK.

Deviations / open questions:
- Measures only the first 60 s (cheaper than deferring around exports).
- Protected items are not measured (plays unchanged, nothing cached).
- Toggle is a control-bar button next to volume, not in the Actions menu; key is Shift+N (N = next).
- Measures the first audio stream even when another track is chosen.

In-app checks: 164-mp3e-run.mjs 5/5 pass (off by default; quiet +12.0 dB; loud −11.1 dB with previous context closed; off restores; closing the player closes all AudioContexts). Shots: planning/app/shots/164-mp3e-quiet.png, 164-mp3e-loud.png.

Manual checks needed: listen to quiet vs loud with Norm on; detached window; Norm with a chosen second audio track.
