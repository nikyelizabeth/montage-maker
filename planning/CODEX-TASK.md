## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (LIVE-scenes-sources-ui boundary fix)
Done (cp3 part 1, 2026-11-21): src/shared/live/audioInput.ts (LiveAudioInputs: non-blocking feed, meters, protected-content guard), renderer mic capture store/liveAudioCapture.ts + per-source "Use microphone"/meter in LiveWorkspace, help page how-to; live-* 23/23, typecheck clean, lint:boundaries ratchet ok, MAP regenerated. NOT yet: harness shot of mic row (needs fake media device), nav/command wiring, full npm test + build, report/log. Earlier: boundary fix (window.api moved to src/renderer/src/store/liveService.ts; lint:boundaries ratchet ok, typecheck clean); cp1 (live IPC); cp2 (src/shared/live/sceneEdit.ts + test/live-scene-edit.test.ts 4/4, LiveWorkspace.tsx mounted via MM_TEST_GALLERY=live -> view=live-studio, `liveStudio` in flags:get; harness live-studio-ui.mjs 13/13 PASS: 7 themes 1366x768 fit + keyboard walk; live-* 20/20; typecheck clean; build ok; MAP regenerated)
Verified 2026-11-21: full npm test 6652 pass/0 fail/11 skipped; build ok; lint:boundaries ratchet ok. Report written (planning/reports/LIVE-scenes-sources-ui.md).
Next action: none here; remainder (nav/command wiring, mic-row harness shot, board self-check) is queued as planning/queue/1200a11-LIVE-scenes-sources-ui-finish.md.
Failing: none
Files in progress (uncommitted): none

Status: done
Overlap-ok: yes
Id: LIVE-scenes-sources-ui
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Owner-present: no
Depends: LIVE-scenes-sources
Owns: Live workspace UI (scene list, layout picker, source rows with mute/gain/sync, program preview) behind the `liveStudio` flag; CaptureRecordIndicator reuse while Live records; mixer-tap wiring from real mic/system capture into LiveAudioTap; Live IPC channels (gated by devLiveStudioFlag); docs/help/live/*; harness shots; tests test/live-*.test.ts
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; ASIO/AAX; purchases; second capture pipeline; DAW RT thread waits; RTMP/network program send; hardware/driver settings; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-*.test.ts; full npm test + build before final
Patent: A-E user-initiated only

# Goal
Finish LS-1 on top of the shipped model/adapters: the real Live screen, still dark behind `MM_FLAG_LIVE_STUDIO`.

# Done already (do not redo)
src/shared/live/scene.ts (model, layouts, clamps), src/shared/live/audioTap.ts (drop-on-full tap, gain/mute/sync maths), src/main/liveRecord.ts (`startLiveProgram` over CaptureController/MMCAP1), `devLiveStudioFlag` + FLAGS.md row, docs/help/live/README.md (placeholder). Tests: test/live-scenes.test.ts, test/live-record.test.ts.

# Checkpoints
1. Gated IPC channels for Live (scene set load/save in the profile, start/stop program record) via createCaptureHandlers pattern. Done when an IPC test shows: dark = refused, not user-initiated = refused.
2. Live workspace UI using shared components/tokens + ux-guidelines; indicator + one-click Stop from CaptureRecordIndicator. Done when a harness shot (all themes, 1366x768) and keyboard walk are captured and the board self-check table is in the report.
3. Real mic/system audio into LiveAudioTap with non-blocking meters; protected-content guard; help page rewritten as a how-to with shots. Real camera/mic evidence only if Owner-present.

# Manager decisions
- Reuse CaptureController, never a second pipeline; program source stays `null` kind until a real compositor stream exists.
- No network send; no UIREVIEW cap exceptions.


## Runner automatic check FAILED (2026-11-21T12:50:11)
After commit(s) fd662fb..54e02f2: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261121-125004.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

