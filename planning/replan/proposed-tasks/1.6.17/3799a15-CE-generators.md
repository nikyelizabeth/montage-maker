# Task

Status: proposed
Model: sonnet
Id: CE-generators
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-audit-design
Owns: src/shared/montage (generators.ts new), src/main/render.ts (generator source only), src/renderer/src/components (library Generators menu), test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; test/generators.test.ts (new); preview vs export compare; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Built-in generators placed on the timeline like clips (no files): countdown leader (numbers + beep per second, 2-pop), colour bars + 1 kHz tone (level -18 dBFS, labelled), solid colour and gradient mattes. Own code, deterministic output.

## Checkpoints
1. Audit how black filler / `sourceId: null` clips render; reuse that path with a `generator` descriptor (optional field). Done when design avoids a second render path.
2. Implement the four generators with parameters in the inspector; audio part via the existing clip audio path (no audio service for video-only unless audio generated - tone is rendered by ffmpeg/anullsrc path, never the RT engine). Done when tests prove frame/sample determinism and preview == export.
3. Help + screenshots; old projects/older builds show a clear missing-generator filler.
