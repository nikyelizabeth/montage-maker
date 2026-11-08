# UX-video-timeline-finish (1.6.8)

Agent: claude
Result: done

## What changed
- CP1 Preview size: `AdvancedView.tsx` no longer adds `DRAWER_EXTRA` to the bottom region, so opening the mixer drawer leaves the preview as it is (Fit 18 % open and closed in the 1440x900 shot, was 7 %). The drawer lives inside the timeline area and its rows scroll. Mixer drawer made slightly smaller (`max-height: clamp(88px, 11vh, 108px)`, padding 6/8) to leave the timeline more room. I tried capping the growth at 55 % of the window (preview >= 45 %) first; the preview still dropped to Fit 10 %, which contradicts "must NOT shrink", so I took the literal version.
- CP2 Group rows (`TimelineView.tsx`, `shared/timelineLayout.ts`): Backgrounds, Music, Overlays and Text with no items are no longer drawn or hit-tested. One 16 px "+ Add track" row (new `ADD_ROW_H`, `bottomLayout(h, bodies, hidden, addRowH)`) sits under the stack and opens a menu that offers only the hidden groups (background layer, music, overlay, title). Non-empty group labels are 14 px dividers (`GROUP_HEADER_H` 16 -> 14) drawn only inside the 150 px header column; their "+" / "⋯" buttons moved to the right end of that column (`inHdrBtn`).
- CP3 Section ruler: the strip already existed (`sectionBands`, drawn only when markers exist); its height is now 16 px (`SECTION_H` 12 -> 16).
- CP4 Counter: `PreviewPlayer.tsx` adds a BAR | BEAT | TICK block next to TIMECODE (Advanced only, via `.bar-counter`), computed with `counterBars` and the music section's `TempoMap`; only when the project has music-section clips.
- CP5 Evidence: `planning/app/checks/ux-video-fidelity-shot.mjs` now selects a video clip with real pointer events before opening the drawer. Shot: `planning/reports/fidelity/video-advanced-app.png` (drawer open, clip selected, inspector tabs Video/Audio/Speed/More), side-by-side `video-advanced.png`, plus light / high-contrast shots. FIDELITY-GATE Video checklist updated.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/timelineLayout.test.ts`: 20 tests, 20 pass, 0 fail (new test: hidden empty groups + add row).
- `npm run build`: ok.
- Full suite (`--test-reporter=dot`, same file list as `npm test`): one failure, not caused by this task: `test/ui/qaUi.test.ts` "controls: the scan counts raw controls..." -> `src/renderer/src/components/music/PianoRoll.tsx: 12 raw controls, allowed 11`. That file is untouched here; it comes from commit b08bb5a6 (piano roll velocity lane, UX-fidelity-music-b). Fix: use the shared control in PianoRoll or raise the allowlist in scripts/qa-ui/control-allowlist.json with a reason. I did not edit it (outside Owns). Everything else passed.

## MISSING / follow-ups
- Select, Lock, FX tools/buttons: not built, no task yet (manager to add). Trim: task 3444f9f-UX-fidelity-video-gaps.
- BAR | BEAT | TICK is not visible in the demo shot: the demo fixture's music is legacy (no music section, no tempo map). Not faked.
- With the drawer open and a clip selected at 1440x900 the timeline toolbar wraps to three rows and about 60 px of rows remain (they scroll). A denser toolbar is a separate polish task.
- Empty Backgrounds is hidden from the clip area; its menu (layers, splits) is reached through "+ Add track".

## Deviations
- Header "+" / "⋯" hit areas moved from the far right of the canvas to the right end of the header column (needed for the divider look).
