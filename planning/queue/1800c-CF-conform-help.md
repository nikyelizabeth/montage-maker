# Task

Status: queued
Id: CF-conform-help
Release: 1.8.2
Lane: A
Model: haiku
Agents: claude
Size: small
Depends: CF-conform
Owns: docs/help/ (new conform page + index entry); src/shared/helpTopics.ts (one topic entry); planning/reports/CF-conform-help.md; planning/app/shots/cf-conform-help-*
Must-not-touch: src/shared/ingest/conform.ts; src/main/ingest/conform.ts; slow-mo docs/help/video/slow-motion-conform.md; stable data
Tests: npm run typecheck; helpTopics/help tests that cover the new topic
Patent: none

# Goal
Truthful help page and short tutorial for "Conform to originals" (Library bar button, Ctrl K `library.conform`): choose a folder of originals, read the preview (matched / ambiguous / mismatched / missing, with reasons), Conform N items, Undo conform. State honestly: matches by content, reel + timecode, then clip name; a same-name file is accepted by name when no hash/length is known; nothing is moved, copied or deleted; project-timeline conform and interchange round trip are not part of this feature.

# Checkpoints
1. Page + topic entry + screenshots copied with `npm run help:shot` from `planning/app/shots/cf-conform-preview-quick.png` and `cf-conform-applied-quick.png`. Done when the help tests pass.
2. Report + commit.

# Manager decisions
- Do not describe it as slow-motion conform. Use "Conform to originals" everywhere.
