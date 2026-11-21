## STATE (updated 2026-11-21 by Claude)
Last commit: (this commit) LIVE-blur-frame-model-and-ui cp2+cp3
Done: cp2 (effects host in shared compositor path, parity test), cp3 (Inspector controls, undo, notices, help)
Next action: none here; cp1 model pack + harness shots + Ctrl K commands continue in planning/queue/1200c-LIVE-blur-frame-model-pack.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: LIVE-blur-frame-model-and-ui
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: LIVE-blur-frame (pure adapters landed)
Owns: src/shared/live/background.ts, src/shared/live/framing.ts (extend only); Live Inspector controls for background + framing (src/renderer Live workspace); local segmentation/tracking model pack entry via the AI foundation model manager; docs/DEPENDENCIES.md; docs/help/live/*; test/live-blur*.test.ts, test/live-framing*.test.ts
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; cloud inference; RTMP/network; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-blur.test.ts test/live-framing.test.ts; full npm test + build before final commit

# Goal
Finish LV-4/LV-10: connect the already-tested `LiveBackgroundRunner` / `LiveFramingRunner` to a real, licence-verified local model and to Inspector controls, dark behind `liveStudio`.

# Checkpoints
1. Model pack: add an optional, on-demand, size/hash-checked segmentation + subject-tracking pack to the AI model manager (`src/shared/ai.ts` ModelInfo; today it only has LLM/embedding models). Implement `LiveSegmenter` / `LiveTracker` over it. Record licence + source in docs/DEPENDENCIES.md (no GPL; no brand names). Done when: absent/corrupt/cancelled model is rejected, a licensed fixture meets recorded mask-quality thresholds.
2. Wire into the Live compositor: call `LiveBackgroundRunner.process` then the framing window (`applyFramingRgba`) in the same shared path for preview and program. Done when a parity test shows program == preview parameters.
3. Inspector controls (explicit enable, mode, quality, strength, feather; zoom/smoothness/speed), shared components/tokens, registry commands, undo via `pushLiveUndo`; notice shown when the effect trips off. Help page update + real harness shots in all themes. Full npm test + build.

# Manager decisions already made
- No model is bundled or downloaded without explicit user opt-in; local inference only.
- Timeout/failure turns the effect off with a notice and never drops program frames (already implemented and tested).
- Protected media: masks/analysis never touch disk unencrypted; refuse the effect for protected sources unless in-memory only.
- Real webcam evidence only when planning/OWNER-PRESENT exists and is dated today.
