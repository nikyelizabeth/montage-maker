# Task

Status: queued
Id: FIX-REVIEW-1.7.2-ml
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: REVIEW-1.7.2
Owns: src/main/imageStudio.ts; test/image-metadata-privacy.test.ts; test/image-large-budget.test.ts (comment only); docs/help (Image Studio export metadata line if it needs wording)
Must-not-touch: stable checkout/data; src/shared/imageStudio.ts export options shape; exposed-commands.json
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/image-metadata-privacy.test.ts test/image-studio-export.test.ts test/image-quick-edit.test.ts

# Goal
Close the one medium finding from REVIEW-1.7.2: an EDITED export silently drops metadata although the UI promises "keeps ... EXIF/IPTC/XMP by default".

# Checkpoints
1. In `exportStill` (src/main/imageStudio.ts ~line 98-100) the edit path (`applyQuickEdit` rebuilds from raw RGBA, which has no EXIF/ICC) never carries source metadata. When `!o.stripMetadata`, carry the source EXIF/ICC/XMP onto the edited result (read from `img.metadata()` before the raw rebuild; reset the EXIF Orientation to 1 because `openImage` already applied the turn, so it must not rotate twice). Done when: new test exports a source with camera Make/Model + GPS through a crop+adjust stack with stripMetadata=false and the output EXIF still contains them with Orientation 1; with stripMetadata=true it contains none; original bytes unchanged.
2. Fix the stale comment at src/shared/imageBudget.ts line 18 (says ~4,800 ms/MP and 6,000; the constant is 250 ms/MP). Done when: comment matches the constant.
3. Extend the decoy test in test/image-studio.test.ts to all five IMAGE_STUDIO_CHANNELS (pick-many and sync are not asserted today). Done when: the loop iterates IMAGE_STUDIO_CHANNELS.

# Manager decisions
- Preserve metadata on the edit path (the manager rule is opt-in-clear strip, never silent strip); do not change the default.
- Orientation is normalised to 1 on carried EXIF.
