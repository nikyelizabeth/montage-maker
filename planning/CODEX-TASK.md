## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (LIVE-blur-frame-model-pack-wiring cp1+cp2)
Done: cp1 provider, cp2 download button, cp3 docs text
Next action: none; frame path queued as 1200cc-LIVE-blur-frame-model-pack-frame-path (lint:boundaries verified passing at 5f723488d)
Failing: none
Files in progress (uncommitted): none

Status: done
Overlap-ok: yes
Model: sonnet
Id: LIVE-blur-frame-model-pack-wiring
Release: 1.7.0
Lane: A
Size: medium
Depends: LIVE-blur-frame-model-pack-followup
Owns: src/renderer/src/components/live/LiveWorkspace.tsx, src/shared/live/yunetTracker.ts (extend only), src/main/models/manager.ts (live-track role only), docs/help/live/*, test/live-yunet-tracker.test.ts, test/live-blur-effects.test.ts
Must-not-touch: encryption, key vault, RT audio, export defaults

## Goal
Finish cp3 of LIVE-blur-frame-model-pack: use the installed pinned YuNet model in the Live workspace.

## Manager decisions (already made)
- Model pin, sha256 and licence (MIT) are in src/shared/models.ts `yunet-2023mar`; never download in an agent session, only on explicit user opt-in through the model manager (sha256 verified).
- Tracker adapter `createYunetTracker(session, makeTensor)` exists and is unit-tested on synthetic tensors. Load the session with the existing verified ort runtime (src/main/index/ortRuntime.ts, `loadOrtRuntime`), in the index utilityProcess or a worker, never on the frame path.
- Segmentation pack is deferred (DEFERRED-FEATURES 2026-11-21); blur/remove keep the simple backend.

## Checkpoints
1. Session provider: when `yunet-2023mar` is installed and verified, build an OrtSession via `loadOrtRuntime` + `InferenceSession.create`, expose it to LiveWorkspace as a LiveTracker (null when not installed). Done when a test with a fake importer/session returns a SubjectBox and a missing/unverified model returns null.
2. LiveWorkspace: replace the null tracker with the provider; Inspector "Auto-frame" shows "Download face model" when not installed. Done when live-blur-effects + live-framing tests pass and typecheck is clean.
3. docs/help/live page section for auto-framing + one real harness screenshot (label real-camera accuracy "hardware unverified"); report, STATE, log.


## Runner automatic check FAILED (2026-11-21T14:16:51)
After commit(s) 45106bb..4ed10ec: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261121-141644.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

