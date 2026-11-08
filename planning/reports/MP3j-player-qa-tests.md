Task: MP3j-player-qa-tests · Result: partial

Changes:
- `test/playerKeys.test.ts` (new, 5 tests): player key uniqueness and no collision with other commands (existing validateCommands skips local commands); every PLAYER_COMMAND_IDS entry has a key, menu entry or UI route; lock/profile isolation source guards; Esc unwind order.
- `MediaPlayer.tsx`: small fix. Esc now closes the queue panel before leaving compare / closing the player.

Commits: 0bca0b4 Player 1.6.4: MP3j player QA coverage

Checks: typecheck clean; playerKeys 5/5; full npm test 1824 tests, 1823 pass, 0 fail. Build not run.

Deviations / open questions: In-app items not done (need ffprobe/ffmpeg, process listing, long multi-window scripts, not allowed unattended): frame-timing vs ffprobe (CFR/VFR), playback during export (hash/size, frame drops), fullscreen with A-B + compare, A-B drift over 20 loops, media-to-project actions with undo/save/reload, protected-item live checks, two-profile live isolation, resource release, live Tab order. Suggest splitting into separate in-app tasks.

In-app checks: none run.

Manual checks needed: the above, plus Esc order in the live player.
