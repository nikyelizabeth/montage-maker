# Task

Status: proposed
Model: sonnet
Id: CE-credits-roll
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-generators
Owns: src/shared/montage (credits.ts new), src/main/render.ts (generator source only), src/renderer/src/components (credits editor), test/, docs/help
Must-not-touch: native/, G-TEXT gated text layout engine replacement
Tests: npm run typecheck; test/credits.test.ts (new); preview vs export compare; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Rolling (vertical) and crawling (horizontal) credits generator: title/role/name rows, columns, speed or fit-to-duration, fade edges, background; built on the existing text rendering (G-TEXT: no new text layout engine).

## Checkpoints
1. Audit text rendering used by titles; reuse it. Done when the scroll is a deterministic function of time (frame-exact at the project fps).
2. Editor (list of rows, paste from text), preview == export compare, sub-pixel smoothness check. Done when screenshots in 3 themes inspected and help written.
