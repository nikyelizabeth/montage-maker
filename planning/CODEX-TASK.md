## STATE (updated 2026-11-10T15:46:16Z by Cursor)
Last commit: (pending this commit) FC3-sync-time-music-video
Done: cp1 matrix+TIME-ANCHORING; cp2 property+guard; cp3 beat video anchors; cp4 cross-studio undo; cp5 waiting 3500c
Next action: none — Status done after commit
Failing: none
Files in progress (uncommitted): FC3 owns only (entry dirty tree left untouched)
Output: (filled after commit)

# Task (PROPOSED — not queued; PLAN-foundations-core-pre-1.0 / manager promote)

Status: done
Model: opus
Agents: claude-opus, cursor
Id: FC3-sync-time-music-video
Release: 1.6.10 (Foundations Stage 1)
Lane: A
Size: medium
Depends: FOUNDATIONS-PLAN.md; music/timebase SyncModel seed; Combined/3462i evidence known
Owns: src/shared (timebase, sync model), src/renderer (beat anchors), test
Must-not-touch: CIR production cutover; new transaction engine; Tracktion; RT callback body
Tests: property tests for conversions; Music Video export A/V ≤ 1 frame; typecheck; targeted tests only

# Goal
Essential synchronization contracts for Music Video: one time-conversion contract with anchoring (musical vs absolute), property tests on existing seeds, beat-anchored video behaviour, and coordination so the song mixes into Music Video export. **Contract tests yes; big refactor no.** Complements `M1-music-video-gaps-from-3462i.md` (does not replace mix-engine work).

## 3514q evidence
Time #2 PARTIAL (seed PASS); Combined axis UI-not-persisted; R2 cross-studio undo PARTIAL.

## Checkpoints
1. Document authoritative conversion matrix (samples, ticks/beats, frames, absolute) citing `timebase.ts` / montage / combinedAxis. Done when matrix in report.
2. Property tests: round-trip within documented ε; refuse new conversion helpers outside the contract module (lint or test). Done when PASS quoted.
3. AnchorMode persisted for video items that need beat anchoring; tempo change moves beat-anchored only. Done when unit tests PASS.
4. Cross-studio edit undo as one immer atomic group (not a new TX DB). Done when test PASS.
5. Export coordination: Music Video includes music mix; A/V offset ≤ 1 frame on fixture (or blocked with explicit Depends on M1 mix task). Done when evidence quoted or waiting named.

## Manager decisions already made (plan)
- No CIR in Stage 1.
- Use existing immer stack with atomic groups (10-foundational-priorities).
- Default anchor absolute for legacy projects; beat anchors opt-in.
- Critical-path: slight expansion (tests + anchors) to unlock Music Video claims — cheaper than platform rewrite.

## Manager 2026-11-09 23:35
Promoted from proposed-tasks (FOUNDATIONS-PLAN.md approved as Stage 1). Release: 1.6.10 (lane A, after the 1.6.9 cut and after 3500a). Coordinate with 3500c (Music Video gaps).

## Owner requirement 2026-11-09 23:37
Write explicit anchoring rules (docs/spec/TIME-ANCHORING.md) for the four kinds of anchors — beat (bar/beat/tick, follows tempo changes), frame (video frame index at project fps), sample (audio sample index at project rate), absolute (seconds, ignores tempo) — covering: which item types default to which anchor; conversion + rounding rules (round-trip error bounds); what happens on tempo change, fps change, sample-rate change, and when items are moved between studios; how anchors are saved/undone/exported. Property tests enforce every rule. No rewrite of the time system: wire the rules onto the existing timebase.
