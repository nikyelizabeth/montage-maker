# Task

Status: queued
Id: AI-broll-suggestions
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: src/shared/assistant/, src/main/ai/, src/shared/timeline/ (B-roll track insert only), src/renderer/src/components/ (suggestion panel), test/broll*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, library media (read only)
Tests: npm run typecheck; test/broll*.test.ts (new); full npm test and npm run build before the release's last commit
Depends: AI-A-project-operations, AI-P-provider-registry
Output: validated commit SHA(s), test output, B-roll suggestion screenshot

## Goal
AI B-roll suggestions (owner 2026-11-12 19:22 PT, licence-free only): suggest library clips matching the current narration (Whisper transcript plus CLAP or SigLIP recognition packs), and insert on a B-roll track.

## Numbered checkpoints
1. Audit the media index and the transcript data. Done when the recognition pack licences are checked and recorded in docs/DEPENDENCIES.md, or the item is DEFERRED.
2. Matching of transcript segments to library clip tags or embeddings; suggestions ranked with a score. Done when a test ranks a fixture clip about "rain" first for a rain sentence.
3. Insert accepted suggestions on a B-roll track through AI-A operations with one undo. Help page and screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 4, 7.

## Manager decisions
- Licence-free packs only; a paid or restricted pack goes to DEFERRED-FEATURES.md.
