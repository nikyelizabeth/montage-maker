# Task

Status: queued
Id: LIVE-blur-frame-model-pack
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: LIVE-blur-frame-model-and-ui (cp2/cp3 landed: LiveEffectsHost, Inspector, parity test)
Owns: src/shared/models.ts, src/shared/live/background.ts, src/shared/live/framing.ts, src/shared/live/effects.ts (extend only); local segmentation/tracking pack entries via src/main/models/manager.ts; src/renderer/src/components/live/LiveWorkspace.tsx (swap the null backends for the installed pack); docs/DEPENDENCIES.md; docs/help/live/*; test/live-blur*.test.ts, test/live-framing*.test.ts, test/models.test.ts
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; cloud inference; RTMP/network; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-blur.test.ts test/live-blur-effects.test.ts test/live-framing.test.ts test/models.test.ts; full npm test + build before the final commit

# Goal
Give the already-wired Live background and auto-framing controls a real, licence-verified, optional local model, so enabling them stops showing "no local model is installed".

# Checkpoints
1. Pin the tracker pack: YuNet face DETECTION (MIT, no identity; planning/research/recognition/models/yunet.md: face_detection_yunet_2023mar.onnx, 232589 bytes, sha256 8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4). The research gives only the repo path: resolve the 40-hex commit of opencv/opencv_zoo that holds that LFS object (a pin run, MM_MODEL_PIN=1 / planning/app/pins), build the `https://huggingface.co|github.com` URL the manifest rules require, add a ModelEntry with a new role (e.g. 'live-track'), then implement `LiveTracker` over it (decode, NMS, largest-face SubjectBox). Done when: absent/corrupt/cancelled download is rejected, a licensed fixture frame yields the expected SubjectBox, DEPENDENCIES.md records licence and source.
2. Segmentation pack: pick a CPU-real-time, permissively licensed person-segmentation ONNX (BiRefNet in the research is 444 MB safetensors and not real-time: not a fit). Research and pin it the same way (size + sha256 + licence, no brand names in UI). Implement `LiveSegmenter` over it. Done when a licensed fixture meets a recorded mask-quality threshold (IoU) and a 640x360 inference stays under the runner timeout on CPU.
3. Wire both into LiveWorkspace (replace the `null` backends in `new LiveEffectsHost(...)`), show pack install state in the Inspector section, register the effect toggles as commands (Ctrl K), help page + real harness shots in all themes. Full npm test + build.

# Manager decisions already made
- No model is bundled or downloaded without explicit user opt-in; local inference only.
- Timeout/failure turns the effect off with a notice and never drops program frames (already implemented and tested).
- Protected media: masks/analysis stay in memory only; refuse the effect for protected sources unless that holds.
- Never invent a hash or commit: an entry stays unpinned (refused by the downloader) until a pin run verifies it.
- Real webcam evidence only when planning/OWNER-PRESENT exists and is dated today.
