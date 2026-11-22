# Task

Status: queued
Id: AE11-voice-isolation-stems-dereverb
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/main/enhance/, src/shared/music/ (stem data types only), src/main/audio/ (non-RT file processing only), test/stems*.test.ts (new), docs/DEPENDENCIES.md, docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, the real-time audio thread (no change there), native audio service protocol
Tests: npm run typecheck; test/stems*.test.ts (new); test/audio*.test.ts; npm run test:native if the native service is touched; full npm test and npm run build before the release's last commit
Depends: PQ8-dependency-refresh, AI-SR-super-resolution-foundation
Output: validated commit SHA(s), test output, stem-separation sample report

## Goal
Audio enhancement (AE-11): voice isolation, stem separation, de-reverb and denoise as derived audio. The original track is preserved. Output labelled AI-processed.

## Numbered checkpoints
1. Audit the existing noise tools, beat detection and stretch code (src/shared/music/stretchDsp.ts). Done when reused code is listed.
2. Offline stem separation (model from the manifest with a licence check) and a classic de-reverb/denoise fallback, run off the audio thread as a job. Done when a test on a synthetic mix checks that the separated voice stem has the expected energy within a stated tolerance and the source file is unchanged.
3. Derived audio clip with stems as separate tracks, preview and export parity, DEPENDENCIES entries, help page, screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 5, 7, 8. Audio thread never waits on this job.

## Manager decisions
- Offline job only; no real-time separation in this release.
- Stems here feed MS-10 (5219) and SF-17 (5217).
