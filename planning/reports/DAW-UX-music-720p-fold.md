Task: DAW-UX-music-720p-fold · Result: done

Changes:
- src/renderer/src/styles.css: new `@media (max-height: 800px)` block: `.arr-scroll` max-height 19vh (min 88px), Mixer fader height 56px, tighter `.mixer`/`.mx-strip` padding. Windows taller than 800px are unchanged.

Commits: none (TASK.md did not ask for a commit)

Checks:
- `npm run typecheck`: passed (CSS-only change).
- `npm run build`: ok. Full `npm test` not run (CSS-only change, no commit in this task).

Deviations / open questions: none. The Inspector stays as is; the Mixer and Arrangement were shortened instead.

In-app checks (`node planning/app/checks/b9e-run.mjs`, after build):
- 1280x720 DPR 1: transport, arrangement (y212 h178), mixer (y390 h193) and inspector (y583..703) all `inView: true`. Play, workspace switch and keep-work checks still pass. PASS.
- 1920x1080 DPR 1: unchanged from before (arrangement h306, mixer y518 h235, inspector y753); all `inView: true`. PASS.
- 1280x720 DPR 1.5: all four `inView: true` (inspector ends at 698 of 723). PASS.
- Screenshots: planning/app/shots/165-b9-1280x720-dpr1.png, 165-b9-1920x1080-dpr1.png, 165-b9-1280x720-dpr1.5.png.

Manual checks needed: Look at the 1280x720 layout to confirm the shorter Mixer faders and Arrangement still feel usable. Only 4px of spare room remains on the Inspector at 720p, so adding rows to it later could push it back below the fold.
