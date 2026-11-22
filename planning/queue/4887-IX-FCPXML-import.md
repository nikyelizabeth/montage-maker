# Task

Status: queued
Id: 4887-IX-FCPXML-import
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/interchange/fcpxml.ts, test/interchange-fcpxml.test.ts, docs/help/video/interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-fcpxml.test.ts; final full npm test and build
Depends: 4884-IX-exchange-model
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1.

## Goal
FCPXML import (rational rates, assets, clips, multicam/nested where mappable, markers, speed, levels, basic effects) with a parser that never resolves external entities or remote URLs and reports every loss. Patent note: import only of the open file format; do not build FCP trackless-spine editing (planning/legal/PATENT-CHECKLIST.md).

## Numbered checkpoints
1. Audit (generic checkpoint 1); choose the XML parser (licence evidence, entity expansion disabled).
2. Implement. Done when FCPXML fixtures assert rational rates, nested/multicam handling and explicit losses; XML entity, traversal, excessive-nesting and malformed inputs refuse safely without project changes.
3. Validate, document, commit (generic checkpoint 3).
