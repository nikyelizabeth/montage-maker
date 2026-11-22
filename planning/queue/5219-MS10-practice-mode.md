# Task

Status: queued
Id: MS10-practice-mode
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/shared/music/ (practice data and loop model), src/renderer/src/components/music/ (practice panel), test/practice*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, the RT audio thread (time-stretch runs off-thread or in the existing stretch path)
Tests: npm run typecheck; test/practice*.test.ts (new); test/stretch*.test.ts; full npm test and npm run build before the release's last commit
Depends: AE11-voice-isolation-stems-dereverb
Output: validated commit SHA(s), test output, practice panel screenshot

## Goal
Practice and transcribe mode (MS-10, owner 2026-11-12 19:01 PT): slow down without pitch change, loop sections, isolate or mute and solo parts via the stem pack, pitch and chord display, count-off before each loop.

## Numbered checkpoints
1. Audit the existing time-stretch (stretchDsp.ts) and loop code. Done when the reused path is named.
2. Slow-down without pitch change and A-B loop with a count-off, using the existing stretch path; no change to the RT thread. Done when a test checks the loop boundaries sample-accurately and the pitch of a 440 Hz test tone stays within a stated cent tolerance at 0.5x.
3. Stem mute and solo from AE11, pitch and chord display, help page, screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 7, 8, 9.

## Manager decisions
- Stems come from the AE11 pack; no separate separation model here.
