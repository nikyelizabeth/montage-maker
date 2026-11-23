# MX-clip-launcher-playback

Agent: Claude
Result: partial (checkpoint 1 done; checkpoint 2 live launch queued as 2300a13c)

## What
- `withLauncherClips(section, placements, sourceOf)` in `src/shared/audioGraph.ts`: adds `launchPlacements(...)` output as extra
  clips on a `MusicSectionInput`'s tracks. Pure, never touches the arrangement, dangling clips are skipped, ids are
  `launch:<track>:<clip>:<startSample>` so equal plans give equal graph text.
- Test `test/clip-launcher.test.ts` "export: launched scene ... equals the same clips placed by hand (tempo ramp too)": the graph
  description (the exact text the engine renders from) of a launched scene equals the hand-placed one, on a fixed tempo and on a
  100->140 bpm ramp. Description equality is the proof; there is no separate TS sample renderer.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/clip-launcher.test.ts`: 11 pass, 0 fail.
- `npm run typecheck`: clean.
- UI gate set (audioGraph, clip-launcher-ui, qaUi, shortcutSnapshot, automation*, uiSecurity*): 122 pass, 0 fail.
- Full `npm test` / build not run (not the last commit of the task). MAP not regenerated (no new module, one exported function).
- Harness paused (NO-APP-HARNESS); no native/hw run.

## Not done (honest)
- Checkpoint 2: live launch (`LauncherSnapshot`, Launch/Stop scene control, native scheduling, hw.ps1 fixture). Needs native
  changes and a hardware run; not attempted.
- `withLauncherClips` is not yet called from the real export path: no launcher session (actions) is stored in a project, so the
  export entry needs an "export this scene / these actions" input. Included in the follow-up.

## Codex decision
Smallest safe step: pure adapter + exactness test first, wiring and native later.

Follow-up: planning/queue/2300a13c-MX-clip-launcher-playback-live.md
