# Task

Status: queued
Id: 4859-CC8-frame-crop
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/renderer/src/components/ timeline capture actions, src/main/ existing frame extraction integration, src/shared/ crop and derived recipe ops, test/ frame crop fixtures, docs/help/video/frame-capture.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4850-TL-compound-render; 4858-MC-preview-export; CC-2-and-CC-3-shipped
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Extract frame at timeline playhead (including resolved compound/angle), open shared crop editor, save captured frame as project thumbnail or to bins/collections; reuse CC-2 crop and CC-3 decoder-accurate extraction. Do not overwrite original.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Known timecode export reference equals extracted frame under documented VFR timestamp rule; crop dimensions/orientation/colour and thumbnail/bin/collection save-close-reopen match; cancel/permission/lock scan passes with no protected plaintext/clipboard leak; harness screenshots.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
