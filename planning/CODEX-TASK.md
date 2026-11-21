## STATE (updated 2026-11-21 by claude)
Last commit: see git log (LIVE-blur-frame-model-pack-followup cp1)
Done: cp1 (models.ts role live-track + yunet-2023mar pinned entry, src/shared/live/yunet.ts decoder + pickSubject, test/live-yunet.test.ts 4/4, models.test 26/26, typecheck clean, DEPENDENCIES row)
Next action: cp1b wire a YuNet LiveTracker (ONNX session adapter returning SubjectBox via decodeYunet/pickSubject) behind the model manager; then cp2 segmentation pack decision (defer in 90-DEFERRED if no licence-clean pin), cp3 LiveWorkspace wiring + docs/help/live + report.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: LIVE-blur-frame-model-pack-followup
Release: 1.7.0
Lane: A
Size: medium
Depends: none
Owns: src/shared/models.ts, src/shared/live/background.ts, src/shared/live/framing.ts, src/shared/live/effects.ts (extend only); local segmentation/tracking pack entries via src/main/models/manager.ts; src/renderer/src/components/live/LiveWorkspace.tsx (swap the null backends for the installed pack); docs/DEPENDENCIES.md; docs/help/live/*; test/live-blur*.test.ts, test/live-framing*.test.ts, test/models.test.ts

## Goal
Finish everything the report planning/reports/LIVE-blur-frame-model-pack.md lists as deferred, not started, follow-up, needs owner or untested (report Result: blocked). Created automatically by the runner after the original task stopped making progress.

## Standing decision rule (owner 2026-11-07, final)
Do NOT stop with needs owner for design choices: pick the safest in-scope option (CURRENT-RULES Decisions), record it as a Codex decision and continue. Replace manual/hardware checks with automated checks where possible; label the rest hardware unverified (not a blocker). Only a purchase, licence, legal or credential item may be skipped: add a planning/roadmap/DEFERRED-FEATURES.md row for it. If more remains when you finish, write the next follow-up queue file yourself (see CURRENT-RULES) and set Status: done.

## Source report
# LIVE-blur-frame-model-pack
Agent: claude
Result: blocked (partial: nothing committed)

## What happened
- Read CURRENT-RULES, CODEX-TASK, src/shared/models.ts (manifest, `isPinnableUrl` requires a 40-hex HF commit or a GitHub release tag).
- Checkpoint 1 needs the commit of opencv/opencv_zoo that holds the YuNet ONNX. The rules forbid inventing a hash or commit, and the only way to resolve it is a network lookup (`gh api` / git log / pin run). The unattended session refused `git log --format` once and `gh api` (don't-ask mode), so no lookup was possible.
- A decoder written without the real model's output layout could not be verified, so no LiveTracker code was written either.
- No code, test, or doc changed. Tests were not run.

## Needed to continue
1. Resolve the opencv_zoo commit for models/face_detection_yunet/face_detection_yunet_2023mar.onnx (GitHub-hosted LFS object; the manifest allows github.com URLs only as `releases/download/<tag>/...` or HF `resolve/<40-hex>/...`, so a Hugging Face mirror of the file may be needed; if none is pinnable, a manager decision on the URL rule is required).
2. Then cp1 (ModelEntry role 'live-track' + LiveTracker), cp2 (segmentation pack research), cp3 (wiring, help, shots).

## Follow-ups
Task stays `Status: ready`; STATE updated in CODEX-TASK.md.

## Manager decision (2026-11-21 21:58 UTC) â€” model pin resolved by manager (do not do network lookups)
- YuNet face detector, pinnable Hugging Face mirror: https://huggingface.co/opencv/face_detection_yunet/resolve/3cc26e7f1014a5ee5d74a42acee58bafc9d0a310/face_detection_yunet_2023mar.onnx
  - HF repo commit: 3cc26e7f1014a5ee5d74a42acee58bafc9d0a310 (40-hex, passes isPinnableUrl)
  - Size 232589 bytes; LFS sha256 8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4 (manager read from HF API; the model manager must verify sha256 at download and refuse on mismatch)
  - Upstream: opencv/opencv_zoo commit f12e12798e8314f7c074a6656816c048dcc95b7a ("update yunet to v2 (#151)"), models/face_detection_yunet/
  - Licence: MIT, Copyright (c) 2020 Shiqi Yu â€” add DEPENDENCIES.md / notices row.
- Output layout: use the published YuNet 2023mar decoder (opencv_zoo yunet.py / OpenCV FaceDetectorYN: multi-scale strides 8/16/32, cls/obj/bbox/kps heads) and unit-test the decoder on synthetic tensors; label real-camera accuracy "hardware unverified".
- Download happens only on explicit user opt-in through the existing model manager; agents never download it. Segmentation pack (cp2): if no licence-clean (MIT/Apache/BSD) pinnable model is found from local docs, ship blur with the existing null/simple backend, record the choice, and defer the pack in 90-DEFERRED â€” do not block.
