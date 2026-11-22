# Task

Status: queued
Id: 4896-IN-metadata-organise
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/main/ingest/metadata.ts, src/shared/ingest/metadata.ts, test/ingest-metadata.test.ts, docs/help/video/ingest.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-metadata.test.ts; final full npm test and build
Depends: 4895-IN-offload-eject-report
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 ingest. Covers: PW-4, SP-1 retention.

## Goal
Extract camera, lens, timecode, reel, scene/take, date metadata (FFprobe, EXIF/XMP/IPTC, BWF/iXML) and organise offloads into folders by date/camera/scene with a user template. Retain metadata through copy, proxy, project save/reopen and export (SP-1); privacy stripping on export never erases source/project metadata.

## Numbered checkpoints
1. Audit (generic checkpoint 1) incl. SP-1 metadata retention already built.
2. Implement. Done when generated metadata fixtures survive copy/proxy/project save-reopen/export; malicious tags/path names and ambiguous dates refuse or report safely; chosen privacy stripping does not erase source/project metadata.
3. Validate, document, commit (generic checkpoint 3).
