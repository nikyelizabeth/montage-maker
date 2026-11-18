# FIX-REVIEW-1.6.15-ml — medium and low findings of REVIEW-1.6.15
Agent: claude-opus
Result: done

## Journey status
No journey stage regressed. Music Video (Combined) journey: follower, REC monitor, hits, takes and assists keep working; the assists are now also reachable from Ctrl K.

## What and why
| Item | Fix | Files |
|---|---|---|
| M1 | `TransportFollower` acts on a stopped master once per playing→stopped edge, and once more when the stopped `samplePosition` changes (a locate). The 4 Hz stopped heartbeat (new seq, same position) no longer re-seeks the picture. `stopSeq` → `stopSample`. | `preview/follower.ts` |
| L1 | Pre-roll (master before video time 0): one pause + seek to 0, then `none` each frame; the picture starts when the music reaches video 0. | `preview/follower.ts` |
| L2 | `FollowTarget.userSpeed?()` (engine: reverse, or a rate ≠ 1 that is not the follower's trim). While it is true the follower releases and does nothing; it re-engages at 1× forward. | `preview/followTransport.ts`, `preview/engine.ts` (follow hook only) |
| L3 | A stale gap keeps `masterWasPlaying`, so a picture the person paused is not restarted when fresh reports resume. | `preview/follower.ts` |
| M2 | Main's audio-service `onStatus`: on `restarting` / `unavailable` / `stopped`, if the last rec report said recording, it broadcasts that report with `recording: false`. The window's REC badge and the Music Video locate block clear. | `main/audioIpc.ts` |
| M3 | `applyHitEffects` skips `locked === true` panels; a hit only on locked lanes counts as skipped. | `store/musicVideo/cmWave2.ts` |
| L12 | `HitApplyResult.replaced` counts joins whose own transition override was replaced; the note says "· N transitions replaced". | `cmWave2.ts`, `MusicVideoHits.tsx` |
| L4 | `stackTakes` removes only `kind: 'take'` alternates; hand-stacked ones (even of take media) stay. `switchAngle` picks the synced `kind: 'take'` alternate. | `cmWave2Takes.ts` |
| L5 | `selectKeepingKinds`: after the switch every choice keeps its own kind (the ring rotated labels); the displaced original is `take` only when its media is a take. | `cmWave2Takes.ts` |
| L6 | `buildAngles` refuses (counts skipped) an empty track whose filler carries fields (title, effects…) instead of wiping them. | `cmWave2Takes.ts` |
| L7 | `suggestCuts` guards `beatsPerBar` (finite, ≥ 1, else 4). | `cmWave1.ts` |
| L8 | `peaksOf` rejection handled; the bar note says "Could not read the levels of "<song>"; the energy curve leaves it out." Not cached, so a later change retries. | `MusicVideoAssists.tsx` |
| L9 | `groupValue` skips non-finite driver values and bounds; a NaN centre falls back to the neutral. `groupValue`/`Group` exported for the test. | `shared/music/visualModulation.ts` |
| L10 | Freeze `usedSources` includes insert-named sources (convolution user IR via `sectionIrSources`); master chain for a mix only. | `shared/music/freezeStatus.ts` |
| L11 | Stem scope fingerprints the audible section-level keys too (`other`), so `spaces` etc. make a stem stale (safe direction: may over-invalidate on a mix-only key). | `freezeStatus.ts` |
| L13 | "Combined studio" → "Music Video studio" in burn-audio-cd.md and cd-master.md. | `docs/help/music/*` |
| M4 | 19 registry commands (Tools category, needs `studio:combined`, edits also `project-writable`, no default keys): `combined.assistEnergy|assistCuts|assistCoverage|assistHits` (toggles, `checked`), `combined.assistNext|assistAccept|assistDismiss`, `combined.hitsApply`, `combined.takesSync`, `combined.takesBuildAngles`, `combined.angleOne`…`angleNine`. Bound through `useMvCommands` by the component that owns the state (assists bar; hits toolbar; takes toolbar), running the same functions as the buttons; a missing precondition writes the reason in the bar note. Tiers/surfaces, command map, inventory, shortcut snapshot, help page (Ctrl K table) and README updated. | `shared/commands.ts`, `shared/commandOrganisation.ts`, `components/musicVideo/*` (new `useMvCommands.ts`), `docs/spec/2026-11-03-ui-command-map.md`, `test/fixtures/*`, `docs/help/music-video/*` |

Also regenerated `src/shared/offlineHelpPages.generated.ts` (it was already behind for freeze-status.md and transpose.md) and `docs/MAP.md` (new file).

## Commits
- 5bf4cd58a CP1 follower M1 + L1-L3
- 76715f008 CP2 M2 idle rec status
- f5316a20c CP3 M3 + L12
- b7473b6ce CP5 lows L4-L11, L13
- (final) CP4 M4 Ctrl K commands + report

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output) after every checkpoint.
- previewFollower + previewFollowTransport: tests 27, pass 27 (new: M1 heartbeat, L1 pre-roll, L3 stale gap, L2 shuttle).
- recordVideoMonitor: tests 6, pass 6 (new M2).
- cmWave2: tests 6, pass 6 (new M3, M4); cmWave2Takes: 7/7 (new L4/L5, L6); cmWave1: 6/6 (L7 in the suggestCuts test); modulationVideo: 10/10 (new L9); cacheFreeze: 13/13 (new L10, L11).
- cmWave2 + commands + shortcutSnapshot + uiReachability + automation: tests 68, pass 68, fail 0 (automation allow-list snapshot unchanged: the new ids are not exposed).
- `npm run build`: ok.
- Harness `planning/hw.ps1 check planning/app/checks/fix-review-1615-mv-ctrlk.mjs`: 5/5 PASS — Ctrl K lists all 19 commands; "Switch to angle 3" shows "Not available right now" while Takes is off; Ctrl K "Show song energy" flips the Energy button (true → false → true). Shot `planning/app/shots/fix-review-1615-mv-ctrlk-mirage-1366x768.png`.
- `npm run docs:map:check` was stale → `npm run docs:map` (3 lines).
- Full `npm test`, first run: tests 6004, pass 5992, fail 2, skipped 10. Both were mine: `REACH-29: no energy/cuts/pulse overlay commands in the registry` ("no registry row may advertise energy/cuts/pulse overlay lanes": my energy description said "energy curve") and `uiSecurity: command descriptors carry no ... template holes` (the angle rows were built with template strings). Fixed by rewording the description ("how loud the song is over time") and writing the nine angle rows as static strings; the tests were not changed. Re-run of those + command tests: 80/80.
- Full `npm test`, second run (before the last commit): tests 6004, pass 5994, fail 0, skipped 10, exit 0.

## UI self-review
Only Ctrl K rows and bar note texts are new; no layout, token or control change. The shot shows the four suggestion commands under TOOL with the Tools tag, same styling as other rows. Ctrl K does not draw a checked tick (CommandSearch has no checked rendering); the help says the bar button shows the state.

## Decisions / deviations
- **Ids:** the registry requires letters-only `area.verb` ids, so the review's `combined.assist.energy` / `combined.takes.angle1` became `combined.assistEnergy` / `combined.angleOne` (exported `MV_ANGLE_COMMAND_IDS`). Nine explicit angle commands, not one with a number parameter (registry commands take no params).
- **Not exposed to automation:** category `Tools` (outside the reviewed allow-list) instead of editing `shared/automation/commandMeta.ts` (not in Owns). The M4 test asserts none of the 19 is exposed.
- **No default keys** (collision risk; keys 1–9 stay local to the takes toolbar).
- Commands bound only while their toolbar shows; otherwise Ctrl K shows them as not available (existing `unboundCommandWhy`).
- M2 fixed in main (broadcast) rather than a renderer heuristic; the broadcast keeps the last report's tracks so Music Studio's input counts do not drop to 0.
- L11: chose over-invalidation (safe: a stale stem re-renders; never plays outdated audio).
- New test cases for M4 live in `test/cmWave2.test.ts` (in Owns) rather than a new test file.

## Follow-ups
- M4 adds visible Ctrl K entries: per the task, the manager may queue `3902z1m1-UIREVIEW-FIX-REVIEW-1.6.15-ml`.
- CommandSearch could render `checked` for toggles (affects all toggle commands; out of this task's Owns).
