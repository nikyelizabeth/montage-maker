# Task (PROPOSED — not queued; contracts first — no cloud platform)

Status: proposed
Model: sonnet
Agents: claude
Id: FIL-PACKS-1-sound-library-manager-contracts
Release: music / factory library (proposal)
Lane: A (docs + shared types); UI later
Size: medium
Depends: 3489e / DAW-GAP-SL1 manifest schema
Owns: docs contract + shared types for packs (id, version, licence, sha256, install root, attribution), IPC surface sketch, planning/reports
Must-not-touch: building a CDN/cloud marketplace; downloading packs into git; purchases
Tests: schema unit tests; typecheck

# Goal
Define Sound Library Manager **contracts** for install/update/verify/remove of optional packs: user-chosen library folder, interrupted-download recovery, independent pack versioning, sha256 verification, hosting via private release assets **or** pinned upstream URLs. Factory remains usable without packs. No cloud platform.

## Checkpoints
1. Write contract doc (fields, states, failure modes, security: path confinement). Done when: reviewed against SECURITY.md boundaries.
2. Shared TypeScript types + empty/fixture manifest. Done when: tests parse fixture.
3. IPC/command registry names stubbed (implementation can follow). Done when: commands listed; dark behind flag if UI absent.

## Pack roadmap (from research)
PIANO → ORCHESTRA → BASS-GUITAR → DRUMS → FX (CC BY) → WORLD
