# Task

Status: queued
Id: 4891-IX-exchange-UI
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: medium
Owns: src/renderer/src/components/interchange/, src/main/interchange.ts, src/preload/index.ts, test/interchange-access.test.ts, docs/help/video/interchange.md, docs/help/COVERAGE.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-access.test.ts; harness check via planning/hw.ps1; final full npm test and build
Depends: 4886-IX-OTIO-export; 4888-IX-FCPXML-export; 4889-IX-EDL-adapter; 4890-IX-AAF-licence-adapter
Output: validated commit SHA(s), screenshots, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 edit/deliver/archive. Covers: PW-1 (interchange report on every import/export). Platform fit: Reuses command registry, shared dialog/list components, jobs; Registers File > Import/Export interchange commands (Ctrl K); Specialised: loss-report view; Tests: access/redaction + harness; New shared pattern: no.

## Goal
Import/Export interchange UI: pick format (OTIO, FCPXML, EDL; AAF only if 4890 adopted it), staged import preview, and an interchange report (supported/approximate/unsupported per item) shown and saved on every import and export. Main-process IPC with path-grant access checks; undoable import.

## Numbered checkpoints
1. Audit (generic checkpoint 1) incl. existing import/export menu structure.
2. Implement. Done when access/redaction tests pass plus a real hardware-locked harness import and export in an ordinary and a protected profile; screenshots of loss report and successful import inspected in all themes; keyboard/undo, pseudo-locale and Quick/Standard/Pro preserve content.
3. Validate, document, commit (generic checkpoint 3); update docs/help COVERAGE and the UI feature inventory.
