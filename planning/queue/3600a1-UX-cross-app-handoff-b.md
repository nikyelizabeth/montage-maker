Status: queued
Model: sonnet
Id: UX-cross-app-handoff-b
Release: 1.6.10 (manager 2026-11-12 00:15: moved out of the 1.6.9 cut)
Lane: A
Size: small
Depends: UX-cross-app-handoff
Owns: docs/help/video/edit-audio-in-music-studio.md, docs/help/video/images, test/
Must-not-touch: native/

## Goal
Finish the audio hand-off evidence left over from UX-cross-app-handoff (cp1/3/4 are done and committed).

## Checkpoints
1. One real-app harness screenshot of the soundtrack-piece context menu (Edit audio in Music Studio / Use edited audio / Back to original / Unlink). Copy it to docs/help/video/images with `npm run help:shot -- <planning/app/shots/x.png> <docs/help/video/images/x.png>` and reference it in the help page. Done when the page shows the image and `npm test` help-link tests pass.
2. Checkpoint 2 of the original task (Edit in Image Studio) is NOT queued: no Image Studio exists in src/. It is recorded in planning/roadmap/DEFERRED-FEATURES.md and returns when an image studio exists.

## Manager decisions
- cp2 deferred, not faked (nothing to link to).
- The hand-off keeps its single model (src/shared/handoff.ts); an image round-trip must reuse it, not add a parallel one.
