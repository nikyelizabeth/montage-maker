# MX-clip-launcher-playback-live
Agent: Claude
Result: partial

## Done
- cp1 export wiring: `withSessionActions(section, map, launcher, actions, {horizonTick, quant})` in `src/shared/music/clipLauncher.ts`. It takes the section's own clips for length and source, then calls `planSession` + `launchPlacements` + `withLauncherClips`. No actions returns the input unchanged; the arrangement is never written.
- Test `test/clip-launcher.test.ts`: the graph from a scene plus tick list deep-equals the hand-placed graph (constant tempo and ramp); input section not mutated.
- Tests: `npm run typecheck` clean; `node --import ./test/ts-hooks.mjs --test test/clip-launcher.test.ts` 12 pass, 0 fail.

## Not done
- cp2 live launch (immutable LauncherSnapshot, native scheduling, Session tab Launch/Stop scene): needs the native service and a hw.ps1 check; live app harness is paused (NO-APP-HARNESS). Not attempted, nothing faked. Export-only until it lands, so the Session tab must not claim live launch.
- cp3 qaUi/shortcut/automation/uiSecurity set and MAP regeneration: no UI/command change in this commit, MAP not regenerated (new exported function only; regenerate with cp2).

## Follow-up
- planning/queue/MX-clip-launcher-playback-livea (cp2 + cp3), see file.
