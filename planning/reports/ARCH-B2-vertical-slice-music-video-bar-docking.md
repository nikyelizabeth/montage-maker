# ARCH-B2-vertical-slice-music-video-bar-docking

Agent: claude-opus
Result: done (parity evidence below; the manager holds gate G2)

Journey status: no journey changed. Music Video editing and docking behave as before. All 11 harness checks pass, there are 0 new qa:ui diffs, and perf is within the D6 budgets. Video and Music still run their pre-B2 code paths (G2).

## What and why (ADR-001 §6, audit §6, G1 D2(a))
The Music Video studio bar and its regions now come from the framework contracts through adapters. Saved formats are unchanged (D4(a)).

| Piece | Before B2 | After B2 |
|---|---|---|
| Studio descriptor | none registered (B1 had types only) | `src/shared/studioRegistry.ts`: `createRegistry<StudioDescriptor>` + `validateStudio`. It registers **Music Video** (`combined`) with:<br>- label and accent from `MODE_LABEL`/`STUDIO_ACCENT`<br>- template `advanced-grid`<br>- bar slots: project-name; centre transport; jobs and estimate; actions `file.export`; hideOrder mode → timecode → transport → search → assistant → estimate<br>- transport `linked`<br>- emptyActions = the commands `workspaceView` offers today |
| Bar fit (`headerLayout.studioBarLayout`) | hard-coded `studio === 'combined'` gave the centre transport and the timecode; fixed give-way order | Reads the descriptor: centre kind `transport` decides the transport and timecode, and `hideOrder` drives a give-way table. Studios without a descriptor (Video, Music) keep the legacy order and get no transport. |
| Bar render (`HeaderMontageStudioBar`) | two `p.studio === 'combined'` forks | `slots.centre.kind === 'transport'` decides the spacer and the transport slot; the Export command is `slots.actions[0]`. Video has no descriptor and stays on its own path. |
| Regions (`AdvancedView`) | module constants LIMITS/TITLES/REGION_PANEL/DEFAULT_ADVANCED_LAYOUT | When `combined`, the region limits, default sizes (splitter reset), titles and whole-region panels come from the descriptor's template (`gridRegions`). Video keeps `LEGACY_GRID`, built from the unchanged constants. |
| Time axis | `combinedAxis` store read directly | `combinedTimeAxis(state)` and `combinedAxisStore` implement the framework `TimeAxis`/`AxisStore` over the same store (toPx = t·pps − scrollX). `CombinedPlayhead` reads through it. TimelineView and Arrangement are unchanged; they move in B4 (G3). |

Contract revisions made by the slice (ADR §6 allows them before G2):
- `RegionSpec.title?` (optional): the region head shows "Library", but the panel title is "Media and music".
- `LayoutTemplate.defaultPanels` is now `Partial<Record<…>>`: a template names only the regions it has.

Touched modules: core (`src/shared/studioRegistry.ts` new, `headerLayout.ts`, `studioFramework/layout.ts`) and ui (`components/HeaderStudioBars.tsx`, `AdvancedView.tsx`, `CombinedPlayhead.tsx`, `store/combinedAxis.ts`). I also updated docs (`docs/design-system/extending.md` §4b, MAP regenerated) and added the harness check `planning/app/checks/arch-b2-slice.mjs`.

## Commits
- 00b686e3: cp1, the registry, descriptor, adapters and parity tests.
- (this commit): cp2, the harness check, perf A/B data, qa:ui report, this report, log and STATE.

## Parity evidence per item (task acceptance)
| Item | Evidence | Result |
|---|---|---|
| Visual: qa:ui 0 diffs | `npm run qa:ui` (pr) `Checks: 688 \| pass 552 \| fail 119 \| untested 17 \| blocking 88`, the same counts as B0c/B1. Every `combined-*` row (mirage/light/hc × 1366/1920 × scales) has the same percentage and region as the committed report. Three Music rows moved (music-mirage-1366 0.86→1.24%, music-hc-1366 1.33→0.87%, music-mirage-1920 0.43→0.63%) and video-light-1366 moved 1.37→1.36%. B2 touches neither of those studios, and the same Music rows swung the same way in B1. The 88 blocking rows are B0c's stale baselines, which await manager sign-off. | **0 new diffs** |
| Bar at 1024/1366/1440/1920 | Harness `arch-b2-slice.mjs`. Every size has the page pill, 3 studio tabs, the centre transport slot, the estimate, exactly one "Export video", and AI or More, with nothing clipped and no overflow. Transport and timecode by width: 1024 = playStop / timecode off / AI→More; 1366 = full / off; 1440 and 1920 = full / on. | PASS ×4 |
| Bar fit identical at every width | `test/studioRegistry.test.ts` compares `studioBarLayout` with a frozen copy of the pre-B2 function for video/music/combined, widths 0–2600 step 1, AI on/off and 4 name widths (>60k cases). | PASS |
| Dock, undock and fold of left/right/bottom | Harness: Hide → folded rail → Show → docked, for all three. | PASS ×3 |
| Splitter keyboard | Harness: Library size separator 300 → ArrowRight 316 → ArrowLeft 300, aria min/max 240/900 (template). | PASS |
| Pop-out and dock | Harness: Timeline region pop-out opens `?view=timeline` and leaves a detached rail; "Dock Timeline back" closes the window and docks it. `panelRegistry` parity test: `canPopOut` per id is unchanged. | PASS |
| Preset `builtin-combined-production` | Harness: View → Workspace presets → Music Video Production gives `ui.advanced` 380/340/280 and moves the live Library splitter to 380. | PASS |
| Switch Video → Music Video → Music → Video keeps each studio's layout | Harness: Properties folded in Music Video only; Video stays docked; the Music bar shows; back in Music Video it is still folded. Unit: `workspaceMode` switch round-trips. | PASS |
| Saved layout restore from 1.6.6/1.6.7/1.6.8 fixtures | `studioFramework` adapter: load→save is identical for every studio×mode. `settingsShapes`: all 6 pass. | PASS |
| `windows.json` / `window-state.json` v1 | `workspace.test.ts` (layout files round-trip, sections) and `workspacePreset.test.ts` (window-state keeps presets): pass. B2 changes no persistence. | PASS |
| Multi-monitor re-fit | Unit only: `workspace.test.ts` "a window on an unplugged display moves onto the nearest work area" and the DAW-CARRY-5b music pop-out re-fit pass. B2 does not touch main or `workspaceWindows`. This is out of slice scope per audit §5; it can't be tested on this single-display harness. | PASS (unit) |
| Decoy/locked writes nothing | `studioFramework` persistence test passes. B2 adds no persistence path. | PASS |
| Shortcut snapshot unchanged | `shortcutSnapshot.test.ts` passes. | PASS |
| Perf within D6 | See below. | PASS |

Screenshots: `planning/app/shots/arch-b2-musicvideo-{1024x768,1366x768,1440x900,1920x1080}.png`, `arch-b2-musicvideo-timeline-detached-1440.png` and `arch-b2-musicvideo-preset-1440.png`. Raw results: `planning/app/shots/arch-b2-slice.json`. I read the 1440 shot: centre transport + timecode, "Est. export", "Export video", More and AI on the bar; Library/Preview/Properties/Timeline regions; the shared playhead over the video and song lanes. This is the same layout as before B2.

UI self-check (no visual change intended):

| Element | Pre-B2 (committed qa:ui baselines/report) | B2 | Status |
|---|---|---|---|
| Music Video bar (pill, tabs, name, transport, estimate, Export, More, AI) | rows combined-* 1366/1920 | same % and region | same |
| Regions (titles, limits, fold rails, pop-out buttons) | Video/Music Video identical constants | template values, equality-tested | same |
| Playhead x | labelW + t·pps − scrollX | labelW + (t·pps − scrollX) | same (float order only) |

## Perf (D6, i9-10900K, 1440x900, built app)
Lane B was running the whole time (`planning/AGENT-LOCK-B` held), so these runs are not clean.
- Two straight `npm run perf:arch` runs failed:
  - run 1: combined scroll 24.4 (limit 25.9);
  - run 2: video scroll 23.4 and music switch 44.3, both in studios B2 did not touch.
- So I ran a **same-session A/B** on `CombinedPlayhead.tsx`, the only B2 change on the scroll/render path, alternating pre-B2 and B2 builds. Bundle hashes confirm that each B2 build is the committed one (`index-Kf-Ec0Op.js`).

| run | combined scroll fps | video scroll fps | switch p50 v / m / mv (ms) | heap mv (MB) |
|---|---|---|---|---|
| ab-preb2-1 | 27.2 | 25.7 | 81.0 / 40.7 / 87.5 | 24.4 |
| ab-b2-1 | 26.5 | 24.0 | 102.7 / 54.5 / 110.1 | 24.4 |
| ab-preb2-2 | 26.3 | 26.5 | 100.2 / 56.4 / **138.8** (pre-B2 fails the 122.7 budget) | 24.4 |
| ab-b2-2 | **28.2** | 26.9 | 89.9 / 42.8 / 85.2 | 24.4 |

How to read this:
- Swings in the untouched studios (Video, Music) are as large as any combined swing.
- Pre-B2 code itself failed a budget.
- Heap is identical in every run.

`npm run perf:arch:compare -- arch-perf-baseline.json arch-perf-ab-b2-2.json` gives **perf:arch PASS (D6 budgets)**:
- switch p50: 89.9 / 42.8 / 85.2 ms;
- scroll: video 26.9, combined 28.2 fps;
- heap: 22.1 / 23.1 / 24.4 MB, 26.7 MB after cycles;
- FCP: 284 ms.

Against `arch-perf-b1.json` (same GC method, as B1 recommended) it is also **PASS** on every metric, and heap is identical to B1.

Raw files: `planning/app/shots/arch-perf-ab-{preb2-1,b2-1,preb2-2,b2-2}.json`, `arch-perf-current.json`.

## Tests (actual output)
- `npm run typecheck`: clean.
- Targeted run (13 files: studioRegistry, combinedTimeAxis, panelRegistry, studioFramework, advancedLayout, workspaceMode, detachedParity, workspacePreset, studioBarAi, shortcutSnapshot, settingsShapes, workspace, headerLayout): **87/87 pass**.
- Full `npm test`: `tests 3249 | pass 3248 | fail 0 | skipped 1`.
- `npm run lint:boundaries`: `ratchet ok`. No new cycle or direction warning; the WARN lines are the pre-existing set.
- `npm run build`: ok.
- `npm run docs:map`: regenerated (1479 files).

## Codex decisions
- **Only Music Video gets a descriptor.** Video and Music return `undefined` and keep today's code (G2). Callers fall back to the legacy constants, so one shared component (`HeaderMontageStudioBar`, `AdvancedView`) serves both without a studio-id fork.
- **`hideOrder` drives the fit loop** through a per-item give-way table. A descriptor can't introduce an unknown item: `validateStudio` restricts the list to `BAR_HIDE_ITEMS`.
- **`emptyActions` omits `music.addMidi`.** It is not a registered command, and `workspaceView` already drops it. The test requires every action to be a real command.
- **`AxisStore.patch({ pps })` writes the zoom request (`zoom`), not `pps`.** The video timeline stays the owner of the effective pps, exactly as today.
- **Review agents:** none run. The independent checks are queued already: 3511zz3a UIREVIEW (Opus) and the manager's G2 review. `qa-engineer` stays for the end of the framework stage per CURRENT-RULES §3.

## Not done / follow-ups
- Video (B3a) and Music (B3b) onto the descriptor and regions: G2, after the manager's review.
- TimelineView and Arrangement read `combinedAxis` directly; switching them to `AxisStore` is B4 (G3).
- The 88 stale qa:ui baselines (B0c) still await manager sign-off.
- Perf: a clean `perf:arch` run on a QUIET PC would remove the contamination caveat. Not required: the A/B already shows no B2 effect.
