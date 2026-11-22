# Task

Status: queued
Id: PF2-1-continuity-assistant
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/shared/assistant/ (continuity suggestions), src/main/enhance/, src/shared/montage/, src/renderer/src/components/ (continuity panel), test/continuity*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, originals (suggestions only)
Tests: npm run typecheck; test/continuity*.test.ts (new); full npm test and npm run build before the release's last commit
Depends: FaceTracking-yunet, AI-A-project-operations
Output: validated commit SHA(s), test output, continuity panel screenshot

## Goal
Intelligent scene and continuity assistant (PF2-1, [Advanced AI]): track people (only user-named groups), locations, wardrobe, props, camera angles and screen direction; continuity warnings (prop, wardrobe, position changes; 180-degree line); find matching reverse angles and coverage; group footage into usable sequences. Suggestions only.

## Numbered checkpoints
1. Audit the existing scene, bin and tag data, and the face tracks from 5209b. Done when reused data is listed.
2. People are user-named groups only (no automatic identity). Locations, wardrobe and prop tags as user metadata. Warnings for a 180-degree line break from the screen-direction tags. Done when a test produces a warning for a fixture with a flipped direction and none for a consistent one.
3. Reverse-angle and coverage suggestions and sequence grouping; each suggestion is accepted through AI-A operations; help page and screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 3, 4, 5. Encryption and profile isolation for the tags. No unsupported security or legal claims.

## Manager decisions
- No facial identity matching; groups are named by the user.
- Suggestions only; nothing changes without acceptance.
