# UX-fidelity-video
Agent: claude
Result: partial (CP1-CP4 done; CP5 evidence moved to queue/3444f9e-UX-fidelity-video-evidence.md)

## What
- CP1: edit tools row (Split/Blade/Remove/Focus/Ripple via registered commands; new `timeline.rippleDelete`), read-only output-format chip, Mirage counter restyle, overview strip.
- CP2: Advanced timeline opens with filmstrips and waveforms (`visual` defaults to 'small' when editable).
- CP3: Mixer toggle in the Advanced timeline header runs `view.mixer` (existing drawer).
- CP4: audit of AdvancedView: no placeholder or unbuilt smart-assist rows exist; nothing to hide.
- Final fix: toolbar and Mixer buttons use the shared `Button` (raw-control allowlist); `ui:inventory` fixture refreshed for the new command.

## Tests (real output)
- `npm run typecheck`: clean.
- Full `npm test` before the fixes: 2850 tests, 2847 pass, 2 fail (uiReachability inventory fixture; qaUi raw controls 5 vs 3 allowed). Both fixed; re-run of test/uiReachability.test.ts + test/ui/qaUi.test.ts: 10/10 pass. I did not re-run the full suite after the fix.
- `npm run build`: succeeded.

## Not done
- Side-by-side harness screenshots, Light/HC/scale shots, FIDELITY-GATE checklist: owed, see follow-up queue file.

Follow-up: planning/queue/3444f9e-UX-fidelity-video-evidence.md

## Evidence (UX-fidelity-video-evidence, Agent: claude)
Fixture: `npm run fixture:demo -- --kind video` (8 generated gradient clips), Demo Video, Advanced mode. Scripts: planning/app/checks/ux-video-fidelity-shot.mjs, ux-video-sidebyside.mjs.
- Side-by-side (app left, VideoEditor.png right): planning/reports/fidelity/video-advanced.png; app alone: video-advanced-app.png (1440x900 Mirage).
- Light: video-advanced-light.png; High contrast: video-advanced-hc.png; 1366x768: video-advanced-1366x768.png; 150% (emulated with CSS zoom 1.5 on 1366x768): video-advanced-150.png. No horizontal overflow at either size (scrollWidth == innerWidth).
- Light (resolved, UX-fidelity-video-gaps): the dark canvas was a harness artifact. The harness set data-theme directly; the app's appearance.ts also dispatches `mm-appearance`, which TimelineView listens to for repaint. The check now dispatches it; video-advanced-light.png shows a light timeline. No app change needed.
- Timeline height (resolved): at 1440x900 the new shots show the Panel 1 filmstrip and Music waveform rows, not only Music/Overlays.

## FIDELITY-GATE checklist: Video studio (VideoEditor.png)
- Edit toolbar Split/Blade/Remove/Ripple/Focus: PASS (Trim: no standalone command, manager decision; Select and height S/M/L: MISSING - backing feature not built yet - task needs a queue entry).
- Library panel as thumbnail grid with type badges: PASS (VIDEO badge, index, duration) but panel is the full media manager (Import/Manage/Find controls) not the board's slim grid: MISSING - layout rework not scheduled.
- Viewer timecode in Mirage counter style: PASS; bar counter, aspect toggle (16:9/9:16/1:1), safe areas, scopes: MISSING - backing feature not built yet.
- Inspector tabs Video/Audio/Colour/Speed + Smart assists: MISSING - Advanced uses the existing Properties panel (General/Layout/Media & Timing/...); no smart assists are built.
- Overview strip: PASS (Follow/Zoom present). Section ruler with coloured sections: MISSING - no section data in video projects.
- Tracks CC/V2/V1/TX/A1-A3 with colour-banded headers (Lock/M/S/FX): MISSING - timeline uses grouped rows (Music/Overlays/Text); not built.
- Filmstrips on video clips / waveforms on audio clips: PASS (filmstrip rows now visible in video-advanced-light.png at 1440x900).
- Playhead: PASS. Bottom mixer strip with per-track faders: MISSING - Mixer is a toggled drawer (CP3), not an always-on strip.
- Menu row and shell top bar: PASS.
Result: Video studio does NOT yet match the board; manager sign-off should not be expected.
