# Task (PROPOSED — not queued; only if FIL-EVAL-1 proves need)

Status: proposed
Model: sonnet
Agents: claude
Id: FIL-SAMPLER-2-loop-release-opcodes
Release: music / factory library (proposal)
Lane: A (native + shared SFZ parse)
Size: medium
Depends: FIL-SAMPLER-1; FIL-EVAL-1 (evidence of loop clicks / missing release tails)
Owns: src/shared/music/samplerPatch.ts, native sampler voice params / SourceHost as needed, tests
Must-not-touch: full SFZ v2 ARIA implementation; new architecture; content downloads into repo without manifest
Tests: typecheck; sampler SFZ unit tests; native voice tests for loop/release if added

# Goal
Add **scoped** SFZ support for sustain loop points and/or release-trigger samples **only** when FIL-EVAL-1 shows audible defects that sparse envelopes cannot fix. Prefer smallest opcode set (`loop_start`/`loop_end`/`loop_mode`, `trigger=release`) wired into existing voices.

## Checkpoints
1. Cite FIL-EVAL-1 failures (which instruments, metrics). Done when: report links evidence; if none, **cancel** this task.
2. Implement minimal opcodes + unsupported list update; tests for parse + playback. Done when: quoted pass.
3. Re-run FIL-EVAL-1 subset on affected instruments. Done when: defect closed or deferred with reason.

## Manager decisions already made
- No new sampler architecture.
- Skip if synthesis/envelope tweaks suffice.
