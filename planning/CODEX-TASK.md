## STATE (updated 2026-11-10T12:00 by claude-opus)
Last commit: de7839f1 UIREVIEW-ARCH-B2: FAIL ... (cp1-3 commit pending)
Done: cp1 (song-aware bar fit + unit test), cp2 (arch-b2-song-bar.mjs ALL PASS 12/12), cp3 (1024 preview toolbar one line, Music Video scoped)
Next action: commit cp1-3, then report + queue 3503c review + log + Status done.
Failing: none (npm test 3250: 3249 pass, 0 fail, 1 skipped)
Files in progress (uncommitted): src/shared/headerLayout.ts, src/shared/studioRegistry.ts, Header.tsx, HeaderStudioBars.tsx, AdvancedView.tsx, styles.css, test/studioRegistry.test.ts, planning/app/checks/arch-b2-song-bar.mjs, docs/MAP.md

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review
Release: 1.6.11
Lane: A
Size: medium
Depends: UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking
Owns: Music Video studio bar + panel docking code paths, adapters in src/shared/studioFramework/, tests, planning/app/checks shot script
Must-not-touch: Video and Music studios (G2), saved formats (adapters only), shortcuts, native/, test/ui/baselines (no baseline refresh in this task)

# Goal
Fix the high and medium differences from planning/reports/UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking.md, then queue the follow-up review. Review-loop cap (CURRENT-RULES 2026-11-10 04:20): this is the ONLY fix round. Anything still open after it goes to queue-hold for visual polish v5.

## Platform fit
- Reuses: Music Video StudioDescriptor (`src/shared/studioRegistry.ts`), `headerLayout.studioBarLayout` give-way table (`hideOrder`), `HeaderMontageStudioBar`
- Registers: nothing new
- Specialised: the Music Video centre transport slot (BAR|BEAT|TICK, rate buttons) is measured by the fit
- Tests: a studioBarLayout unit case with the song-loaded transport widths; harness check with a song loaded at 1366/1440/1920
- New shared pattern?: no

## Differences to fix (board region to match)
1. **HIGH: Export video clipped when a song is loaded.**
   - Seen in `planning/reports/fidelity/combined-playhead.png` (1440x900, `fixture:demo --kind combined`). The bar shows transport Â« 1x Â», TIMECODE, BAR|BEAT|TICK and "Est. export: 4â€“17 s", then "Expo" cut off at the right edge, with no More and no AI.
   - Target: SIGNOFF 2026-11-08 16:03/17:28 chrome. Everything sits inside the bar: estimate chip, pink "Export video", More (when items overflow), and the AI gradient button. Nothing may be clipped or pushed off-screen at any width (taskbar-safe and honest-UI rules).
   - First, A/B with the pre-B2 build (`git stash`-free: build `00b686e3^` in a temp worktree or compare via a WIP commit) to record whether this predates B2. Then fix the fit either way. The fit must budget for the song-only centre items (BBT block, rate Â«/Â» buttons) and let them give way through `hideOrder` before Export, AI or More ever overflow.
2. **MEDIUM: Preview toolbar wraps at 1024x768.**
   - Seen in `planning/app/shots/arch-b2-musicvideo-1024x768.png`: "+ Add panel" wraps onto 3 lines, "Draw panel" onto 2, and a horizontal scrollbar shows under the preview.
   - Target: a one-line toolbar (labels never wrap). Lower-priority buttons fold into the existing More/overflow pattern, or become icon + tooltip using shared IconButtons.
   - If this toolbar is shared with the Video studio (G2: must not touch), fix it only through a Music Video-scoped prop/descriptor slot. If that is impossible without touching Video, record it as deferred in the report with the reason. Do not change Video.

## Checkpoints
1. Bar fit with a song loaded: unit test (studioBarLayout with song-loaded centre widths at 1024/1280/1366/1440/1920, AI on/off) and the code fix. **Done when** the new test passes, the existing `test/studioRegistry.test.ts` parity cases still pass for no-song layouts, and `npm run typecheck` is clean.
2. Harness: extend `planning/app/checks/arch-b2-slice.mjs`, or add a song-loaded variant using `fixture:demo --kind combined`, so it asserts Export video full text, AI or More visible, no clipped bar item, and no overflowX, at 1024/1366/1440/1920 in mirage/light/hc. **Done when** it prints ALL PASS with shots under planning/app/shots/.
3. Preview toolbar at 1024 (or a recorded deferral). **Done when** a re-shot at 1024x768 shows no wrapped label.
4. Re-shoot, Read both images (the board/signed-off shot and the new app shot) and compare. List every difference in the report table. Run full `npm test` before the last commit (CSS rule 2026-11-10 00:50). Commit, then write the report, the log line, and set Status done.
5. Queue the review `planning/queue/3503c-UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md`, copying the structure of the UIREVIEW task (CODEX-TASK.md of UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking). It is the LAST review round per the loop cap.

## Manager decisions (already made by the reviewer)
- Origin unknown (B2 or older) does not change the severity: a clipped primary action is high on this screen.
- No baseline refresh here. The stale combined-* baselines are B0c debt that awaits manager sign-off.
- The give-way order may gain items for the song-only centre controls. Export video, More and AI never give way off-screen.
- Low items (Quick/Advanced location by width, the estimate prefix dropped at 1366, AI folded into More at 1024, the Music qa:ui audio-ready timing flake) are not part of this fix.
