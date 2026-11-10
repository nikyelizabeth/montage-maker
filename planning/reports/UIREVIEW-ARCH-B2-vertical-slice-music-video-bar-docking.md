# UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking

Agent: claude-opus (independent reviewer; I did not build B2)
Result: done
**Verdict: FAIL**: 1 high, 1 medium. Fix task: `planning/queue/3503b-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md`.

Journey status: Music Video editing and docking work. The 11 builder harness checks match what the shots show. But when a project with a song is open at 1440x900, the primary action **"Export video" is clipped off the right edge** of the studio bar, and AI and More are not visible. The B2 evidence missed this because every B2 shot used a project with no music, where the BAR|BEAT|TICK block and the rate buttons are absent.

## What I read (images opened myself)
- Board for intent: `planning/designs/concept/VideoEditorV3.png`.
- B2 shots: `planning/app/shots/arch-b2-musicvideo-{1024x768,1366x768,1440x900,1920x1080}.png`, `arch-b2-musicvideo-timeline-detached-1440.png`.
- qa:ui: baseline `test/ui/baselines/combined-mirage-1366x768@100.png` against current `planning/app/shots/qa-ui/combined-{mirage,light,hc}-1366x768@100.png`. For the Music swing I also compared baseline and current `music-mirage-1366x768@100.png`.
- `git diff 2c8f7400 026e5d1e -- planning/reports/qa-ui-1.6.8.md` (B1 report against the B2 report). **No `combined-*` row changed.** Only the music-mirage-1366, music-hc-1366, music-mirage-1920 and video-light-1366 rows moved.
- New shots I took with existing scripts:
  - `hw.ps1 check planning/app/checks/ux-combined-playhead.mjs`: `PASS one .ph in combined-timeline 1`, `PASS music .arr-head width 200`, `PASS ruler scrub moves the one playhead 200 -> 499.75 (click 501)`. Shot: `planning/reports/fidelity/combined-playhead.png` (1440x900, Demo Combined with song).
  - `hw.ps1 check planning/app/checks/ux-combined-bar-fit.mjs`: `ALL PASS` (combined/video/music at 1366). Its fixture has **no music** (shot `planning/app/shots/ux-combined-bar-fit-musicvideo-mirage-1366.png` shows "No music yet"), so it does not cover the failing case.
- Owner rules checked:
  - menu row is File Edit View Media AI Tools Window Help;
  - the studio is named "Music Video" (pill "Music Video studio", tab "Music Video", status bar "Music Video Studio");
  - the estimate chip sits before Export;
  - the AI gradient button is present (except below);
  - there is one page selector on the left.

## Difference table (parity: pre-B2 / 1.6.9 signed-off against B2)
| # | Element | Target (baseline / signed-off / board intent) | App (B2) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Studio bar with a song loaded, 1440x900 | SIGNOFF 2026-11-08 16:03/17:28: "Est. export" chip, then pink **Export video**, then AI, all inside the bar | `combined-playhead.png`: pill, tabs, "Demo Combined", transport « 1x », TIMECODE, BAR\|BEAT\|TICK, "Est. export: 4–17 s", then **"Expo" cut at the right edge**. No More, no AI. | Primary action clipped; AI/More off-screen. The fit logic does not budget for the BBT block and rate buttons that appear only with music. **Not yet proven to come from B2** (the unit test shows `studioBarLayout` matches the pre-B2 algorithm), but it is visible on this screen and the B2 parity evidence did not cover it. | **high** |
| 2 | Preview toolbar at 1024x768 | Toolbar buttons on one line (ux-guidelines: no wrapped button labels) | `arch-b2-musicvideo-1024x768.png`: "+ Add panel" wraps onto 3 lines, "Draw panel" onto 2, and the toolbar is ~60 px tall. A horizontal scrollbar sits under the preview. | Wrapped labels and a taller toolbar. B2 does not touch the preview, so this is likely older, but it is visible at a supported width. | **medium** |
| 3 | Bar 1024/1366/1440/1920 (no song) | qa:ui combined rows / SIGNOFF chrome | Pill, 3 tabs, name, Saved, transport (play/stop at 1024; full at ≥1366; timecode at ≥1440), estimate, Export video, More/AI | Same as before B2: `combined-*` qa:ui rows are identical between the B1 and B2 reports. | none |
| 4 | Regions: Library / Preview / Properties / Timeline, fold rails, pop-out | 1.6.9 layout | Same titles ("LIBRARY · …", "PREVIEW", "PROPERTIES", "TIMELINE"), pop-out and fold buttons in each head, the Timeline detached rail "Timeline (window)" | no change | none |
| 5 | One playhead over video and song lanes | SIGNOFF 2026-11-08 03:17 (one ruler stack, one playhead) | `combined-playhead.png`: Overview, Sections, bars ruler and one pink flag playhead from the ruler through Main, Captions, Drum Bus, Kick and Snare; scrub moves it (PASS) | no change | none |
| 6 | qa:ui baselines `combined-*` | `test/ui/baselines` | Baseline bar has no Video/Music/Music Video tabs and says "Export"; current shows tabs and "Export video" (region y35-65) | Pre-existing stale B0c baselines (same % in B1 and B2); waiting on manager sign-off, not a B2 change | low (baseline debt) |
| 7 | Music qa:ui rows swing between runs | baseline | Current shot "Audio: ready, 48 kHz" with meter; baseline "Audio: starting…" | Audio-service timing at capture. Not B2 (Music is untouched). Harness flake source. | low |
| 8 | Board VideoEditorV3 intent (Edit/Color/Export tabs, inspector Video/Audio/Colour/Speed, smart assists, track-header Lock/M/S/FX) | board | Music Video uses the signed-off CombinedV5 layout (owner chrome decisions supersede the board) | Unchanged since the 1.6.9 sign-off; out of parity scope | none (pre-existing) |

## MISSING (stated reasons, not failures)
- From the 2026-11-08 SIGNOFF, still missing: Snap cuts to music, the suggested-cut popover, hint chips, Share, and the Lyrics/Multicam/Pulse/Beat-marker lanes. No backing feature exists yet. B2 neither adds nor removes any of them.

## UX check (philosophy addendum)
| Finding | Where | Severity |
|---|---|---|
| Primary action (Export video) clipped and AI/More unreachable when a song is loaded (same as #1): the next step is not obvious, and the More overflow, which is the only route to some bar items, is gone | bar, 1440x900 with song | high (in fix task) |
| Wrapped preview toolbar labels at 1024 (same as #2): clutter at small widths | preview toolbar, 1024x768 | medium (in fix task) |
| Quick/Advanced sits in the bar at 1920 but moves into More at ≤1440. This is the designed give-way order (`hideOrder` mode first); it is Flexible-tier and recorded in the descriptor. | bar | low |
| At 1366 the estimate chip drops its "Est. export:" prefix ("~up to 3 s"), so its meaning relies on the tooltip | bar, 1366 | low |
| At 1024 the AI button moves into More (give-way). The owner rule says AI shows where available, and it is still reachable through More and the AI menu. | bar, 1024 | low |
| No duplicate on-screen export: exactly one "Export video" at every width (harness + shots) | bar | ok |
| Timeline splitter keyboard (Arrow ±16, aria min/max) works, and the tooltip "Library size: drag to resize, double-click to reset" is clear | splitter | ok |

## Notes on the builder's evidence
- Report line 47 says the 1440 shot shows "the shared playhead over the video and song lanes". That shot has no song (Audio 1–3 are empty). I closed this gap with the `ux-combined-playhead.mjs` run above (PASS).
- The qa:ui "0 new diffs" claim is confirmed for every `combined-*` row by the report diff.

## Commits
- This review commit: report, fix task, review image (`planning/reports/fidelity/combined-playhead.png`), and STATE/log.

## Manager: notes
- Working-tree changes that were dirty on entry (many `planning/app/shots/*`, `planning/*.md`) were left untouched and not committed.
