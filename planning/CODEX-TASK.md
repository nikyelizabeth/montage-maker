## STATE (updated 2026-11-07 by claude)
Last commit: f0ed8b90 UX: Music Studio fidelity screenshot (cp1 commit follows)
Done: cp0 (planning/reports/fidelity/music.png), cp1 (TrackStrip split: StripName/StripTools/StripRecord/StripSummaryRows; health:check no TrackStrip line; musicMixer+mixerIdentity+uiReachability 18/18)
cp2 done: record-arm R button in arrangement header (arr-arm, from stripArm/useRecStrips); automation lane MISSING (model.automation curves have no per-track lane renderer/editor; follow-up 3444c9e).
Next action: cp3 multi-scale screenshots, cp4 help page, cp5 full npm test + build (see follow-up 3444c9e).
Failing: none known
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-fidelity-music-c
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-fidelity-music-b (cp1 meter bridge, cp2 tint+dB, cp3 mixer rows, cp4 velocity lane committed)
Owns: src/renderer (Music Studio arrangement, transport, mixer, piano roll visuals), planning/reports/fidelity
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: finish Music Studio fidelity (target planning/designs/concept/Main.png)

## Manager decisions (already made)
- Features that do not exist stay hidden or marked MISSING with a backing task id; never faked (Linked video, Chords, Lyrics, Sampler tab, LUFS, overview strip, per-track meters need engine/model work).
- Mixer summary rows (Input/Effects/EQ/Dyn/Sends/Pan/Out) use real insert/send data (`stripSummary` in shared/mixerView.ts). Velocity lane is real note data, one `velocity` command per gesture.
- Health check (`npm run health:check`) failed at the end of UX-fidelity-music-b: `Mixer.tsx::TrackStrip` is a NEW high-complexity function (51, threshold 40). Split TrackStrip into sub-components (header, tools, summary rows, record) without changing behaviour; the other FAILs listed are older growth from other tasks.

## Manager corrections (23:43 PT)
- The shared OverviewStrip (3444c0) and the shared Meter (used in the Video mixer drawer, 3444c7) already exist: overview strip and per-track meters are NOT "engine work" â€” use them in Music.
- Do the screenshot FIRST (CP0) so the manager can see the gap and split the remaining work by region.

## Checkpoints
0. FIRST: harness screenshot of Music Studio at 1440x900 (mixer open, a track selected), compose planning/reports/fidelity/music.png (app left, Main.png right), `git add -f` it, commit. Then continue with the checkpoints below.
1. Split `TrackStrip` (Mixer.tsx) so health:check no longer reports it as new high-complexity. Done when: `npm run health:check` has no TrackStrip line, musicMixer + mixerIdentity + uiReachability pass.
2. Arrangement remainder: record-arm button and automation lane under the track in the header/lane (only where the model has the data; else MISSING with task id). Done when: arrangement tests + uiReachability pass.
3. Harness screenshots of Music Studio (default, 150%, Light, High contrast; 1366x768 and 2560x1440) via planning/hw.ps1 check; side-by-side with Main.png in planning/reports/fidelity/; entry in SIGNOFF.md requested. Done when: PNGs exist and every difference is listed as fixed or MISSING.
4. Docs/help page for the velocity lane and mixer rows (docs/help, screenshot via `npm run help:shot`).
5. Run the full `npm test` and read the whole result (summary line); fix or report each failure verbatim. Then `npm run build`. Report planning/reports/UX-fidelity-music.md updated.
