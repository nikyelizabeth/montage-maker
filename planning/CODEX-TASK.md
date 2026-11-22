## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-retime-render)
Done: cp1 audit, cp2 export ramp setpts + cache key + parity test
Next action: none (optional: real ffmpeg ramp render compare)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: TL-retime-render
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-retime-map, TL-retime-ui
Owns: src/main/segmentGraph.ts remap path; src/renderer/src/preview/engine.ts remapTime consumers; src/shared/montage/audio.ts rate/mute policy for remapped clips; src/main/mix.ts only if audioEvents need ramp-aware rate; tests for preview/export agreement; planning/reports/TL-retime-render.md
Must-not-touch: native RT audio thread waits; optical-flow paid SDK; multicam; docs/automation/exposed-commands.json; stable data; runner scripts; lane B help
Tests: npm run typecheck; targeted segmentGraph/preview/speed/audio tests; preview vs export compare for ramp fixtures; full npm test + build before final if last A of stage
Patent: none

# Goal
**Preview/export parity** for variable speed maps + **audio policy** (pitch-preserve via existing atempo chain where safe, or mute â€” explicit; reverse/freeze remain silent per current Remap rules). Fold old TL-retime-audio into this Id. RT audio thread never waits on IPC/disk.

# Acceptance
- Same curve â†’ same source times in preview engine and export graph (tests quote diffs â‰¤ control).
- Audio policy documented in help-bound report; video-only projects still never start audio service.
- Cache invalidation for remapped clips; protected caches encrypted.

# Done when
Quoted test + compare output; typecheck green; no RT-safety test weakened.

# Checkpoints
1. Audit remapTime / timeRemap / audioEvents for constant speed; extend for curves. Done when plan written.
2. Implement graph + preview + audio policy. Done when parity tests pass quoted.
3. Full suite if final A commit of stage; commit.

# Manager rules (1.8.0 Advanced timeline part 1)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.0.

# Manager decisions
- Old 4819 + 4820 merge here.
- Frame blending optional licence-clean only; optical flow deferred.
