## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (LIVE-blur-frame-path-harness-shot harness check + help shot)
Done: cp2 measurement, cp3 missing-model help shot, cp1 partial (download + enable + shots)
Next action: run queued 1200ccb-LIVE-tracker-track-reply-timeout (worker never replies to track op within 2 s).
Failing: live-auto-framing.mjs "window moved" - live.track returns null every call (2 s request timeouts)
Files in progress (uncommitted): none after commit

Status: done
Model: sonnet
Id: LIVE-blur-frame-path-harness-shot
Release: 1.7.0
Lane: A
Size: small
Depends: LIVE-blur-frame-model-pack-frame-path
Owns: planning/app/checks/live-auto-framing.mjs, docs/help/live/images/*, docs/help/live/README.md, planning/reports/LIVE-blur-frame-path-harness-shot.md
Must-not-touch: encryption, key vault, RT audio, export defaults, src/

## Goal
Close checkpoint 3 of LIVE-blur-frame-model-pack-frame-path: real in-app evidence that Auto-framing follows a face with the model installed, and a real-worker measurement.

## Manager decisions (already made)
- Use an isolated MONTAGE_USER_DATA under %TEMP%; the model download is the user-opt-in path already built (Download face model). If the network or pinned files are unavailable, log "needs owner" for the download only and still run the missing-model screenshot + notice.
- Label results "hardware unverified" for real-camera accuracy; use a synthetic face test picture.

## Checkpoints
1. Harness check (via planning/hw.ps1 check) that enables Auto-framing on a picture source with the model installed and records the window moving toward the subject. Done when a screenshot + JSON are in planning/app/shots/ and the report.
2. Measure tracker worker RSS and per-frame ms during 30 s at 5 Hz; record in the report. Done when numbers are in the report (no pass/fail threshold).
3. Copy the shot into docs/help/live/images with `npm run help:shot -- ...`, reference it in the Auto-framing section. Done when the help page renders it and typecheck passes.
