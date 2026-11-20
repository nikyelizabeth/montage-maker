# MX2j-afl-pfl-solo-playback-wiring report

Agent: claude-opus
Result: done

## Journey status
Music Studio mixing journey: a creator can now pick how a track's Solo is heard while playing (In place / AFL / PFL) from the Monitoring panel or Ctrl K. Before this task the engine's AFL/PFL solo tap existed, but nothing in the app could select it. No earlier journey stage got worse: In place stays the default and works as before, and exports and renders still use the in-place solo rule.

## What / why
- cp1 (7d2cff72): main's MonitorControl now holds `soloMode` ('in-place' by default, 'afl' or 'pfl') and a `soloExclusive` flag. These are window settings and are not saved in the project. They can be changed through `audio:monitor:set`.
- cp2 (0743b618): live playback wiring. With AFL or PFL selected, the live main mix ignores track solo (mute still applies). Soloed tracks get engine tap 1 (AFL) or 2 (PFL), and folders pass the tap to their members. Only tap changes are sent to the engine; un-soloing a track sends tap 0. The speakers follow the solo bus only while a tap is on.
- cp3 (this commit): the UI and help.
  - The Speakers box in `MonitorPanel.tsx` has a new **Solo mode** control (`SegmentedControl showLabel`: In place / AFL / PFL, each with a tooltip). The existing "Speakers play the solo bus" line already appears while a tap is on.
  - New Ctrl K command `music.soloMode` "Solo mode: In place / AFL / PFL" cycles the three modes. It has no default key. It runs through `musicMonitor.cycleSoloMode` → `audio:monitor:set`.
  - The "Solo mode" section is back in `docs/help/music/monitoring.md`, and the command map row is updated.
  - The renderer state type now carries `soloMode` and `soloExclusive`.
  - Fixed a misplaced doc comment in `musicMonitor.ts` that the previous session left.

Touched modules: renderer music monitoring (MonitorPanel, store/musicMonitor, store/musicShortcuts), shared command registry (music.soloMode only), help/spec docs, tests and fixtures. The engine side (native/) and the render/export path (`audioRender.ts`) are unchanged.

## Tests (actual output)
- `node --import ./test/ts-hooks.mjs --test test/monitorSoloMode.test.ts test/studioNav.test.ts test/monitorControl.test.ts`: tests 24, pass 24, fail 0. `test/monitorSoloMode.test.ts` is new: the cycle wraps; the command is registered with no shortcut in scope music; the panel has the three test ids and the "Solo mode" label.
- `npm run typecheck`: pass (no output).
- Full suite (dot reporter, same files and flags as `npm test`), first run: 2 failed.
  - `test/uiReachability.test.ts` "inventory: no registered command is missing from the fixture": `[ 'music.soloMode' ]`. Fixed by running `npm run ui:inventory` ("inventory complete: no missing menu items or shortcuts").
  - `test/homeProjectsPerf.test.ts`: "expected <50ms for 200 iterations, got 61.68ms". This is a timing bound that failed while the machine was loaded; this task does not touch that code.
  - Rerun of both files: 9 tests, all pass.
- `npm run build`: ok (main, preload and renderer built).
- `npm run docs:map:check`: stale, so I ran `npm run docs:map` (1952 files) and the map is committed.

## In-app check
`planning/hw.ps1 check planning/app/checks/mx2i-monitor-panel.mjs`: pass.
- `soloMode`: { before: "in-place", afl: "afl", aflPressed: "true", label: "Solo mode", pfl: "pfl", final: "afl" }, with the three tooltips present.
- `ctrlK.soloMode`: ["Solo mode: In place / AFL / PFLPlayback"].
- The earlier MX2i checks still pass: dim, cue output and limiter, talkback blur, tooltips. No horizontal overflow at 1440x900 or at 150%.
- Shots: planning/app/shots/mx2j-monitor-solo-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png. I read mirage, light and hc: the control is readable, the selected pill shows the accent fill, and nothing is clipped. The panel at 1366x768 is now 658 px tall (was 613); it scrolls inside the Tools panel as before.

## Board self-check
No concept board shows a monitoring section (the UIREVIEW-MX2i report says the same; the nearest is MixerV2.png). I judged the panel on consistency instead:

| element | board | app | status |
|---|---|---|---|
| Solo mode control | none | shared SegmentedControl with a caption, same style as Speakers Main/Alt | fixed (consistent) |
| Solo bus status line | none | "Speakers play the solo bus" while a tap is on | already present |

## Decisions (Claude decisions)
- The control sits at the end of the Speakers box, after the switches. Solo mode is a speakers setting (the solo bus goes to the main monitor bus only, as the manager decided).
- `soloExclusive` is carried in the state type but has no UI yet: exclusive solo is a later refinement and has no visible control, so nothing fake is shown.
- I accepted the larger inventory fixture (`test/fixtures/ui-feature-inventory.json`, `planning/reports/UI-FEATURE-INVENTORY.md`) as an outside-Owns change. It is regenerated output that the new command requires.

## Follow-ups
- Queued `planning/queue/3586b4ea1-UIREVIEW-MX2j.md` (independent UI review).
- homeProjectsPerf timing flake: one failure under load; it passed on rerun. Noted here; it belongs in docs/FLAKY.md at the next QA run.

## Deviations
- Outside Owns (regenerated output only): test/fixtures/ui-feature-inventory.json, planning/reports/UI-FEATURE-INVENTORY.md, docs/MAP.md.

## Runner autocheck fix (2026-11-13, Agent: claude-opus)
- The runner autocheck after 0743b61..4f4f5e7 failed typecheck: `test/web-quickflow.test.ts(61,39): error TS2307: Cannot find module 'playwright-core'` (+ 4 implicit-any errors that followed from it). Cause: lane B (9e489c6a, 3700b0) added the devDependency `playwright-core` to package.json/package-lock.json, but this worktree's node_modules had never been installed with it. Nothing in MX2j caused it.
- Fix: `npm install` (output: "added 4 packages, and audited 413 packages"). package.json and package-lock.json are unchanged (`git status --short -- package.json package-lock.json` prints nothing), so there is no code to commit.
- `npm run typecheck` -> `tsc --noEmit` exits clean with no errors.
- npm reports 6 moderate vulnerabilities (as before, from existing deps). Not addressed here; the weekly MAINT pipeline covers them.

## Re-promotion check (2026-11-20, Agent: claude-opus)
The task was promoted again after it was finished. cp1 7d2cff728, cp2 0743b6189 and cp3 4f4f5e700 are on HEAD (`git merge-base --is-ancestor 0743b618 HEAD`, exit 0); UIREVIEW 395075e06 PASS. Re-ran the covering tests:
```
node --import ./test/ts-hooks.mjs --test test/audioPlaybackSoloTap.test.ts test/monitorControl.test.ts test/monitorSoloMode.test.ts
ℹ tests 15
ℹ pass 15
ℹ fail 0
```
`npm run typecheck` (`tsc --noEmit`) is clean. No code change. Result: done.
